import type { useSignIn } from '@clerk/expo/legacy';
import { clearChallenge } from './phoneAuth';
import { checkReviewLogin, reviewLogin } from '@workspace/api-client-react';

type SignIn = NonNullable<ReturnType<typeof useSignIn>['signIn']>;
class EmailError extends Error {}

export function emailError(error: unknown) {
  if (error instanceof EmailError) return error.message;
  const response = error as { status?: number; errors?: { code?: string }[] } | null;
  const code = response?.errors?.[0]?.code ?? '';
  if (code === 'form_identifier_not_found') return 'No account found for that email. Sign up with your phone number.';
  if (response?.status === 429 || /too_many|rate_limit|locked|attempts_exceeded/.test(code)) return 'Too many attempts. Wait a few minutes and try again.';
  if (/expired/.test(code)) return 'That code expired. Request a new code.';
  if (/incorrect_code|code_incorrect|verification_failed/.test(code)) return 'Incorrect code. Check the six digits and try again.';
  if (/invalid|format/.test(code)) return 'Enter a valid email address.';
  return 'Email sign-in failed. Try again or use your phone number.';
}

export async function sendEmailCode(signIn: SignIn, email: string) {
  const identifier = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) throw new EmailError('Enter a valid email address.');
  // A new Clerk sign-in supersedes the previous phone attempt.
  clearChallenge();
  const attempt = await signIn.create({ identifier });
  const factor = attempt.supportedFirstFactors?.find(f => f.strategy === 'email_code');
  if (!factor) throw new EmailError('Email codes aren’t available for this account. Use your phone number instead.');
  await attempt.prepareFirstFactor({ strategy: 'email_code', emailAddressId: factor.emailAddressId });
}

export async function verifyEmailCode(signIn: SignIn, code: string) {
  const result = await signIn.attemptFirstFactor({ strategy: 'email_code', code });
  if (result.status !== 'complete' || !result.createdSessionId)
    throw new EmailError('Additional verification is required. Try signing in with your phone number.');
  return result.createdSessionId;
}

/** True only for the App Review demo email configured on the server. */
export async function isReviewerEmail(email: string) {
  try { return (await checkReviewLogin({ email: email.trim() })).reviewer; }
  catch { return false; }
}

export async function reviewerSignIn(signIn: SignIn, email: string, code: string) {
  let ticket: string;
  try { ticket = (await reviewLogin({ email: email.trim(), code })).ticket; }
  catch (e) {
    const err = e as { status?: number; data?: { error?: string } } | null;
    throw new EmailError(err?.data?.error ?? 'Demo sign-in failed. Try again.');
  }
  clearChallenge();
  const result = await signIn.create({ strategy: 'ticket', ticket });
  if (result.status !== 'complete' || !result.createdSessionId) throw new EmailError('Demo sign-in failed. Try again.');
  return result.createdSessionId;
}
