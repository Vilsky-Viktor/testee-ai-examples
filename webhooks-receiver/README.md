# Webhooks receiver

A small Node.js server, with no framework and no npm packages, that receives testee webhooks:

- reads the raw body and checks the `X-Testee-Signature` header (`verify-signature.mjs`), refusing a missing, wrong or
  older than 5 minutes signature with `401`;
- answers `200` at once (testee counts anything slower than 10 seconds as a failure and retries), then handles the event;
- skips an event `id` it has already handled, since a retry can repeat one;
- on `results.ready`, fetches the session's results from the API when `TESTEE_API_KEY` is set.

## How the signature works

```text
X-Testee-Signature: t=1763130000,v1=5257a869e7ecebeda32affa62cdca3fa51cad7e77a0e56ff536d0ce8e108d8bd
```

`v1` is the hex HMAC-SHA256, keyed with your endpoint's signing secret (`whsec_...`), of `t`, a full stop and the raw
request body. Compute it over the body exactly as received, before any JSON parsing, and compare in constant time.
For 24 hours after you rotate the secret, the header carries one `v1` per secret: accept the request when any matches.

Using Express? Read the webhook route's body raw, `express.raw({ type: "application/json" })`, and pass `req.body` to
`verifySignature`; `express.json()` would re-serialize it and the signature would no longer match.

## Events

| Type | When |
| --- | --- |
| `invitation.created`, `.opened`, `.resent`, `.revoked`, `.expired` | An invitation's steps |
| `session.started`, `session.completed` | The candidate started or ended the interview |
| `results.ready` | The analysis finished: fetch the results (`data.partial` when some blocks couldn't be analyzed) |
| `results.failed` | The analysis failed; your team can retry it from the results page |
| `review.decision_changed` | Your team's decision changed: `data.decision` |
| `candidate.erased` | The candidate's data was erased: delete your copy |
| `test.ping` | The test event sent from the dashboard |

Payloads carry ids only (`invitationId`, `candidateId`, `interviewId`, `sessionId`, your `externalId`), never names or
scores. Events can arrive out of order: order them by `timestamp`, or read the current state from the API.

## Prerequisites

- Node.js 20.6 or newer.
- A webhook endpoint in the dashboard (Integrations → Webhooks → Add endpoint) and its signing secret.
- testee only delivers to a public `https` URL. To receive real events on your laptop, expose the server with a tunnel
  such as `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`, and use
  `https://<tunnel-host>/webhooks/testee` as the endpoint's URL.
- Optional: an API key with `results:read`, to fetch the results when they're ready.

## Run it

1. `cp .env.example .env` and paste the endpoint's signing secret into `TESTEE_WEBHOOK_SECRET` (and an API key into
   `TESTEE_API_KEY` if you want the results fetched).
2. `npm run self-check` checks the signature code against locally signed samples (no network).
3. `npm start` starts the receiver on `http://localhost:3000/webhooks/testee`.
4. In a second terminal, `npm run send-test-event` posts a locally signed `results.ready` (expect `200`) and a wrongly
   signed one (expect `401`).
5. With a tunnel running, press Send test event on the endpoint in the dashboard: the server logs the `test.ping`.

In production, put the work into your own job queue or database before answering `200`, so an event survives a crash.

Docs: [Webhooks](https://testee.ai/docs/api/webhooks).
