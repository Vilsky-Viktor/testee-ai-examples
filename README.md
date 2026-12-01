# testee API and Embed SDK examples

[testee](https://testee.ai) runs AI interviews for hiring: you build an interview, invite candidates, and your team
reviews how well each answer covered your expectations. These examples connect it to your own systems with the
public REST API, webhooks and the Embed SDK. Copy one, add your API key, run it.

| Example | What it does | Language |
| --- | --- | --- |
| [api-quickstart](api-quickstart) | Creates (or finds) a candidate, invites them to a published interview and prints the invitation link; `--skip-sign-in` makes a link for the embed | Node.js, Python, curl |
| [get-results](get-results) | Lists finished interviews and prints one session's score, per-block coverage and follow-up questions | Node.js, curl |
| [webhooks-receiver](webhooks-receiver) | A no-framework HTTP server that verifies webhook signatures and handles each event | Node.js |
| [embed-react](embed-react) | A Vite + React app that runs the interview inside your page, with no sign-in (your site has already signed the candidate in), and follows the Embed SDK's events | React |

The Node.js examples use only what Node.js has built in (`fetch`, `node:crypto`, `node:http`, `--env-file`): no npm
packages. The React example needs Vite and React; the Python one needs `requests`.

## Get an API key

1. In the testee dashboard, open **Integrations → API keys** and press **New key** (company admins, and organization
   owners and admins). Keys work on the free trial too, within its interview minutes.
2. Give it only the permissions your example needs:

   | Example | Permissions |
   | --- | --- |
   | api-quickstart | `interviews:read`, `candidates:write`, `invitations:write` (+ `invitations:read` to resend an open invitation) |
   | get-results | `invitations:read`, `results:read` |
   | webhooks-receiver | none for the signature (it uses the endpoint's signing secret); `results:read` to fetch results |
   | embed-react | none in the page: the link comes from `api-quickstart --skip-sign-in` (`skipSignIn: true`), and the site is allowed under Integrations → Embed |

3. Copy the key. It starts with `aik_live_` and is shown only once. Put it in the example's `.env` (copied from
   `.env.example`), which git ignores. Never commit a key or put one in front-end code.

## Base URL per data region

A key works only on its own company's region; anywhere else it gets `401 Invalid or revoked API key.`

| Region | API base URL | Embed SDK script |
| --- | --- | --- |
| EU | `https://api.testee.ai/v1` | `https://interview.testee.ai/embed/v1.js` |
| US | `https://api.us.testee.ai/v1` | `https://interview.us.testee.ai/embed/v1.js` |

Each example's `.env.example` has the EU address; change it if your company is in the US region.

## Good to know

- **Lists** come in pages, newest first: follow `nextCursor` until it's `null` (`limit` 1 to 100, default 25).
- **Retries:** send POSTs with an `Idempotency-Key`, and a retry never creates twice. Retry `429` after its
  `Retry-After`, and `5xx` with backoff; fix other `4xx` first.
- **Rate limit:** 120 requests a minute per API key.
- **Errors** have a JSON body with `message` and, where it matters, a stable `code`: branch on `code`.
- **Results are for review:** scores are AI coverage of your own expectations, never a hiring decision.

## Docs

- [API](https://testee.ai/docs/api): authentication, candidates, invitations, sessions and results, exports,
  [webhooks](https://testee.ai/docs/api/webhooks), [errors](https://testee.ai/docs/api/errors)
- [Embed SDK](https://testee.ai/docs/sdk): mount options, events, allowed sites and security
- [ATS integrations](https://testee.ai/docs/ats): Workable, Greenhouse, Teamtailor, Recruitee, Breezy HR and Ashby,
  with no code
- The API's OpenAPI 3.1 document is at `https://api.testee.ai/v1/openapi.json` (no key needed), to generate a client
  or import into Postman.

## License

[MIT](LICENSE)
