# Embed SDK in React

A minimal Vite + React app that runs a candidate's interview inside your own page with the testee Embed SDK, and
follows it with the SDK's events.

- `src/InterviewEmbed.jsx` loads the SDK script once, calls `TesteeEmbed.mount({ container, link, onEvent, height, title })`
  and calls `destroy()` when the component unmounts (React's Strict Mode mounts it twice in development: that's fine).
- `src/App.jsx` takes an invitation link, shows the interview, logs every event, shows your own message for each error
  `code`, and says so when no `ready` arrives within 15 seconds.

The SDK isn't an npm package: load it from testee (`https://interview.testee.ai/embed/v1.js`, or
`https://interview.us.testee.ai/embed/v1.js` for the US region), so fixes reach you without a deploy. It defines the
global `TesteeEmbed`.

## Events

| `type` | When | Carries |
| --- | --- | --- |
| `ready` | The invitation opened in the frame | `invitationId` |
| `login_required` | The link asks for the sign-in code: it was made without `skipSignIn`, which an embed always needs (the example shows it as an error) | `invitationId` |
| `started` | The interview started | `invitationId`, `sessionId` |
| `completed` | The finished screen is shown (or the invitation was already completed) | `invitationId`, `sessionId` when they just finished |
| `feedback_submitted` | The candidate sent the feedback form | `sessionId` |
| `error` | The interview can't run | `code`, `message` |

Error codes: `link_expired`, `interview_not_open`, `company_unavailable`, `maintenance`, `rate_limited`, `load_failed`.
An invalid, revoked or replaced link (`link_invalid`) never reaches your page, because the browser doesn't load the
frame at all; neither does a site that isn't allowed. Treat no `ready` within about 15 seconds as one of those.

`completed` means the candidate finished, not that the results are ready: wait for the `results.ready` webhook
([webhooks-receiver](../webhooks-receiver)) and then fetch them ([get-results](../get-results)).

## Prerequisites

- Node.js 20.19 or newer (Vite 8).
- A paid plan (the embed needs one) and a company admin to allow your site.
- An invitation link created without the sign-in code: run [api-quickstart](../api-quickstart) with `--skip-sign-in`
  (`skipSignIn: true`). Your site has already signed the candidate in, so the link alone opens the interview inside the
  frame, with no code to type:

  ```sh
  node --env-file=.env invite.mjs jane@example.com "Jane Doe" --skip-sign-in
  ```

## Run it

1. **Allow your site.** In the dashboard, open Integrations → Embed → Add a site and enter the exact origin, port
   included: `http://localhost:5173`. Plain `http` is accepted only for `localhost` and `127.0.0.1`; real sites need
   `https` and no path (`https://careers.example.com`). The interview refuses to load in a frame on any other origin.
2. `cp .env.example .env`. For the US region, set `VITE_TESTEE_EMBED_SCRIPT=https://interview.us.testee.ai/embed/v1.js`.
3. `npm install`
4. `npm run dev`, open http://localhost:5173 (the port is fixed, so the origin stays the allowed one) and paste the
   invitation link.

## In your own app

- Create the invitation on your server, after your own sign-in, with `skipSignIn: true`, and pass only its `link` to
  the page. Never put an API key in front-end code
  (and never in a `VITE_` variable, which ends up in the browser).
- Give the frame at least 1024 × 720 px for the desktop layout; narrower, the interview switches to its phone layout.
  On phones, let the container fill the screen and pass `height="100%"`.
- If your page sends a `Permissions-Policy` or a `Content-Security-Policy`, it must allow the interview's host:
  [Allowed sites and security](https://testee.ai/docs/sdk/security).

Docs: [Embed quickstart](https://testee.ai/docs/sdk), [Mount options](https://testee.ai/docs/sdk/options),
[Events](https://testee.ai/docs/sdk/events).
