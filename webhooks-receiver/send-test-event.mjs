// Sends a signed results.ready event to your local receiver, the way testee signs it: node --env-file=.env send-test-event.mjs
// Then the same event with a wrong signature, which the receiver must refuse with 401.
import { randomUUID } from "node:crypto";
import { signForTest } from "./verify-signature.mjs";

const url = `http://localhost:${process.env.PORT || 3000}/webhooks/testee`;
const body = JSON.stringify({
  id: `local-${randomUUID()}`,
  type: "results.ready",
  timestamp: new Date().toISOString(),
  data: { invitationId: "inv_example", candidateId: "cand_example", interviewId: "iv_example", sessionId: "session_example", externalId: "req-2291", partial: false },
});

async function send(signature) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-Testee-Event": "results.ready", "X-Testee-Signature": signature }, body });

  return res.status;
}

console.log(`Signed with your secret: ${await send(signForTest(process.env.TESTEE_WEBHOOK_SECRET, body))} (expect 200)`);
console.log(`Signed with another secret: ${await send(signForTest("whsec_wrong", body))} (expect 401)`);
