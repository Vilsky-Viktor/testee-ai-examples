// Verifies the X-Testee-Signature header of a webhook delivery, exactly as https://testee.ai/docs/api/webhooks describes:
// v1 is the HMAC-SHA256 (keyed with your signing secret, whsec_...) of the timestamp t, a full stop and the raw body.
import { createHmac, timingSafeEqual } from "node:crypto";

/** header: the X-Testee-Signature value; rawBody: the request body exactly as received. True when any v1 matches. */
export function verifySignature(secret, rawBody, header, toleranceSec = 300) {
  const pairs = (header ?? "").split(",").map((p) => p.split("="));
  const t = Number(pairs.find(([k]) => k === "t")?.[1]);

  // Reject timestamps more than 5 minutes off, so a captured request can't be replayed.
  if (!t || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"));

  // Constant-time compare, of bytes, not characters: a value with non-ASCII characters then reads as false instead of throwing.
  // After a secret rotation the header carries one v1 per secret: any match is enough.
  return pairs.some(([k, v]) => k === "v1" && v !== undefined && Buffer.byteLength(v) === expected.length && timingSafeEqual(expected, Buffer.from(v)));
}

/** Signs a body the way testee does, for local tests only (send-test-event.mjs, self-check.mjs). */
export function signForTest(secret, rawBody, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex")}`;
}
