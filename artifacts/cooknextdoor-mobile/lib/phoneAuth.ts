import type { useSignIn, useSignUp } from '@clerk/expo/legacy';

export const INDIAN_MOBILE = /^[6-9][0-9]{9}$/;
export const toE164 = (digits: string) => `+91${digits}`;
export const formatLocal = (d: string) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);

type SignIn = NonNullable<ReturnType<typeof useSignIn>['signIn']>;
type SignUp = NonNullable<ReturnType<typeof useSignUp>['signUp']>;
type Challenge = { phone: string; at: number } & (
  | { kind: 'in'; id: string; phoneNumberId: string }
  | { kind: 'up'; id: string }
);

// Keep the destination out of navigation URLs. Clerk owns all verification state.
let pending: Challenge | null = null;
export const getChallenge = () => pending;
export const clearChallenge = () => { pending = null; };
export const secondsLeft = (challenge: Challenge, now: number) =>
  Math.max(0, Math.ceil((challenge.at + 30000 - now) / 1000));

function clerkCode(error: unknown) {
  return (error as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code ?? '';
}
class PhoneError extends Error {}
export function phoneError(error: unknown) {
  if (error instanceof PhoneError) return error.message;
  const code = clerkCode(error);
  if ((error as {status?: number} | null)?.status === 429 || /too_many|rate_limit|locked|attempts_exceeded/.test(code))
    return 'Too many attempts. Wait a few minutes before trying again.';
  if (/expired/.test(code)) return 'That code expired. Request a new code.';
  if (/incorrect_code|code_incorrect|verification_failed/.test(code)) return 'That code is incorrect. Check the six digits and try again.';
  if (/phone_number_invalid|invalid_phone|identifier_invalid|form_param_format_invalid/.test(code))
    return 'Enter a valid 10-digit Indian mobile number.';
  return 'We couldn’t complete phone verification. Try again or use email instead.';
}

export async function requestCode(phone: string, signIn: SignIn, signUp: SignUp) {
  if (pending?.phone === phone && secondsLeft(pending, Date.now()) &&
      pending.id === (pending.kind === 'in' ? signIn.id : signUp.id)) return;
  clearChallenge();
  let attempt;
  try {
    attempt = await signIn.create({ identifier: phone });
  } catch (error) {
    if (clerkCode(error) !== 'form_identifier_not_found') throw error;
    const registration = await signUp.create({ phoneNumber: phone });
    if (!registration.id) throw new PhoneError('Please start again with your mobile number.');
    await registration.preparePhoneNumberVerification({ strategy: 'phone_code' });
    pending = { kind: 'up', phone, id: registration.id, at: Date.now() };
    return;
  }
  const factor = attempt.supportedFirstFactors?.find(f => f.strategy === 'phone_code');
  if (!attempt.id || !factor) throw new PhoneError('SMS is unavailable for this number. Use email instead.');
  const phoneNumberId = factor.phoneNumberId;
  await attempt.prepareFirstFactor({ strategy: 'phone_code', phoneNumberId });
  pending = { kind: 'in', phone, id: attempt.id, phoneNumberId, at: Date.now() };
}

export async function submitChallenge(challenge: Challenge, signIn: SignIn, signUp: SignUp, code?: string) {
  if (pending !== challenge || challenge.id !== (challenge.kind === 'in' ? signIn.id : signUp.id))
    throw new PhoneError('Start again with your mobile number.');
  if (code === undefined) {
    if (secondsLeft(challenge, Date.now())) return;
    if (challenge.kind === 'in') await signIn.prepareFirstFactor({ strategy: 'phone_code', phoneNumberId: challenge.phoneNumberId });
    else await signUp.preparePhoneNumberVerification({ strategy: 'phone_code' });
    if (pending === challenge) pending = { ...challenge, at: Date.now() };
    return;
  }
  const result = challenge.kind === 'in'
    ? await signIn.attemptFirstFactor({ strategy: 'phone_code', code })
    : await signUp.attemptPhoneNumberVerification({ code });
  if (result.status === 'missing_requirements') {
    clearChallenge();
    throw new PhoneError('We couldn’t create your account because more details are required. Check your phone number and start again. If this continues, contact support.');
  }
  if (result.status !== 'complete' || !result.createdSessionId)
    throw new PhoneError('More information is required. Continue with email instead.');
  if (pending === challenge) return result.createdSessionId;
}
