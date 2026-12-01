// Checks verify-signature.mjs against locally computed signatures, with no network: node self-check.mjs
import assert from "node:assert/strict";
import { signForTest, verifySignature } from "./verify-signature.mjs";

const secret = "whsec_test_only_not_a_real_secret";
const body = JSON.stringify({ id: "test_1", type: "test.ping", timestamp: new Date().toISOString(), data: { webhookId: "wh_example" } });
const now = Math.floor(Date.now() / 1000);
const header = signForTest(secret, body, now);

assert.equal(verifySignature(secret, body, header), true, "a valid signature passes");
assert.equal(verifySignature(secret, Buffer.from(body), header), true, "the raw body as a Buffer passes too");
assert.equal(verifySignature(secret, body.replace("test.ping", "results.ready"), header), false, "a changed body fails");
assert.equal(verifySignature("whsec_another_secret", body, header), false, "another secret fails");
assert.equal(verifySignature(secret, body, signForTest(secret, body, now - 600)), false, "a timestamp 10 minutes old fails");
assert.equal(verifySignature(secret, body, undefined), false, "no header fails");
assert.equal(verifySignature(secret, body, `t=${now},v1=${"é".repeat(64)}`), false, "a non-ASCII v1 fails without throwing");

// After a rotation, a delivery carries one v1 per secret: either secret's v1 is enough.
const rotated = `${signForTest("whsec_new_secret", body, now)},v1=${header.split("v1=")[1]}`;
assert.equal(verifySignature(secret, body, rotated), true, "the old secret's v1 in a rotated header passes");
assert.equal(verifySignature("whsec_new_secret", body, rotated), true, "the new secret's v1 in a rotated header passes");

console.log("All signature checks passed.");
