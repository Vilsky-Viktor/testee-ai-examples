// A webhook receiver for testee events, with no framework: verifies the signature, answers 200 at once, then handles
// the event.
//
//   node --env-file=.env server.mjs
//
// Needs Node.js 20.6+, the endpoint's signing secret (TESTEE_WEBHOOK_SECRET) and, to fetch results when they're
// ready, an API key with results:read (TESTEE_API_KEY, optional).
import { createServer } from "node:http";
import { verifySignature } from "./verify-signature.mjs";

const PORT = Number(process.env.PORT || 3000);
const PATH = "/webhooks/testee";
const SECRET = process.env.TESTEE_WEBHOOK_SECRET;
const API_URL = process.env.TESTEE_API_URL || "https://api.testee.ai/v1";
const API_KEY = process.env.TESTEE_API_KEY;
const MAX_BODY = 1024 * 1024;

// Deliveries are at least once: a retry can repeat an event you already handled. Skip an `id` you've seen.
// (In memory for this example; keep it in your database in production.)
const handled = new Set();

/** Reads the raw body (as bytes, before any JSON parsing: the signature covers it exactly as sent). */
async function readBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > MAX_BODY) throw new Error("body too large");
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

/** Payloads are thin (ids only), so read what you need from the API. */
async function fetchResults(sessionId) {
  const res = await fetch(`${API_URL}/sessions/${sessionId}/results`, { headers: { Authorization: `Bearer ${API_KEY}` } });

  if (!res.ok) throw new Error(`GET results answered ${res.status}`);

  return res.json();
}

/** Your own logic goes here. It runs after the 200 has been sent, so slow work doesn't make testee retry. */
async function handleEvent(event) {
  const d = event.data;

  switch (event.type) {
    case "test.ping":
      console.log(`Test event for endpoint ${d.webhookId}: the signature checks out.`);
      break;
    case "results.ready": {
      // A partial result can be followed by a complete one with a new event id: store it keyed on the session.
      console.log(`Results ready for session ${d.sessionId} (invitation ${d.invitationId}, your id ${d.externalId})${d.partial ? ", partial" : ""}`);

      if (!API_KEY) break;
      const r = await fetchResults(d.sessionId);
      console.log(`  score ${r.overallScore ?? "-"}/100, must-haves met: ${r.mustHavesMet ? "yes" : "no"}. ${r.resultsUrl}`);
      break;
    }
    case "results.failed":
      console.log(`Analysis failed for session ${d.sessionId}: your team can retry it from the results page.`);
      break;
    case "session.started":
    case "session.completed":
      console.log(`${event.type}: session ${d.sessionId} (invitation ${d.invitationId})`);
      break;
    case "review.decision_changed":
      console.log(`Your team's decision on session ${d.sessionId} is now: ${d.decision}`);
      break;
    case "candidate.erased":
      console.log(`Candidate ${d.candidateId} was erased: delete your own copy of their data.`);
      break;
    default:
      // invitation.created, .opened, .resent, .revoked, .expired, and any type added later within v1.
      console.log(`${event.type}: invitation ${d.invitationId ?? "-"}`);
  }
}

const server = createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== PATH) {
    res.writeHead(404).end();

    return;
  }
  let rawBody;

  try {
    rawBody = await readBody(req);
  } catch {
    res.writeHead(413).end();

    return;
  }

  if (!verifySignature(SECRET, rawBody, req.headers["x-testee-signature"])) {
    console.warn("Refused a request with a missing, wrong or expired signature.");
    res.writeHead(401).end();

    return;
  }
  const event = JSON.parse(rawBody.toString("utf8"));

  // Answer 2xx within 10 seconds; anything else counts as a failure and is retried.
  res.writeHead(200).end();

  if (handled.has(event.id)) return;
  handled.add(event.id);
  // Events can arrive out of order: order them by event.timestamp, or read the current state from the API.
  handleEvent(event).catch((err) => console.error(`Handling ${event.type} ${event.id} failed: ${err.message}`));
});

if (!SECRET) {
  console.error("Set TESTEE_WEBHOOK_SECRET in .env (see .env.example).");
  process.exit(1);
}
server.listen(PORT, () => console.log(`Listening on http://localhost:${PORT}${PATH}`));
