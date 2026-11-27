// Mobile SMS OTP preparation helpers. No codes are generated or stored here.
export const INDIAN_MOBILE = /^[6-9][0-9]{9}$/;
export const toE164 = (digits: string) => `+91${digits}`;
export const formatLocal = (d: string) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);

// In-memory record of a phone for which the server CONFIRMED a code was sent.
// A deep link to /verify-phone can never set this, so it cannot unlock verification.
let confirmedRequest: { phone: string; at: number } | null = null;
export const markCodeRequested = (phone: string) => { confirmedRequest = { phone, at: Date.now() }; };
export const getConfirmedRequest = (phone: string) => (confirmedRequest?.phone === phone ? confirmedRequest : null);
export const clearCodeRequest = () => { confirmedRequest = null; };
