import { createHmac } from "crypto";

export function computeOrderToken(orderId: number): string {
  const secret = process.env.ORDER_SIGNING_SECRET;
  if (!secret) {
    throw new Error("ORDER_SIGNING_SECRET is not configured");
  }
  return createHmac("sha256", secret).update(String(orderId)).digest("hex");
}

export function verifyOrderToken(orderId: number, token: string): boolean {
  try {
    const expected = computeOrderToken(orderId);
    if (expected.length !== token.length) return false;
    let mismatch = 0;
    for (let i = 0; i < expected.length; i++) {
      mismatch |= expected.charCodeAt(i) ^ token.charCodeAt(i);
    }
    return mismatch === 0;
  } catch {
    return false;
  }
}
