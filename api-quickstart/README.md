# API quickstart: invite a candidate

Invites a candidate to one of your published interviews and prints their personal interview link.

What `invite.mjs` does:

1. Lists your published interviews (`GET /v1/interviews`) and picks `TESTEE_INTERVIEW_ID`, or the newest one.
2. Creates the candidate (`POST /v1/candidates`). If your company already has a candidate with that email, the
   `409 candidate_exists` answer carries their `candidateId`, and the script uses it.
3. Invites them (`POST /v1/invitations`). We email the candidate the invitation; the response also carries the `link`,
   shown only this once: send it yourself, or open it on your own site with the [Embed SDK](../embed-react).
   If the candidate already has an open invitation to this interview (`409 invitation_active`), the script resends it
   (`POST /v1/invitations/{id}/resend`), which replaces the old link with a new one.

Every POST carries an `Idempotency-Key`, so a retry after a timeout never creates twice.

## Prerequisites

- Node.js 20.6 or newer (built-in `fetch` and `--env-file`). No npm packages.
- At least one published interview in your testee dashboard.
- An API key with `interviews:read`, `candidates:write` and `invitations:write`, plus `invitations:read` if you
  want the script to resend an open invitation.

## Run it

1. `cp .env.example .env` and paste your API key into `TESTEE_API_KEY`.
2. If your company is in the US data region, set `TESTEE_API_URL=https://api.us.testee.ai/v1`.
3. Run it with an email address you can read (the invitation is really emailed):

   ```sh
   node --env-file=.env invite.mjs jane@example.com "Jane Doe"
   ```

Output:

```text
Interview: Backend engineer screen (iv_mh3k2p9x4f7a2c), 30 min
Created candidate cand_4f1b9c0e7a2d5e8f3b6c9a1d0e4f

Invitation inv_mh3m8k1qz8x4pd (invited), expires 2026-11-19T10:02:44.000Z
We've emailed the candidate. The link is shown only this once:
https://interview.testee.ai/i/x9Qf...
```

## Without the sign-in code (for the Embed SDK)

When the candidate is already signed in on your own site (the [Embed SDK](../embed-react) case), add `--skip-sign-in`:
the invitation is created with `skipSignIn: true`, and the link alone opens the interview, with no code to type. The
results then record that your company verified the candidate.

```sh
node --env-file=.env invite.mjs jane@example.com "Jane Doe" --skip-sign-in
```

## The same in Python

`python/invite.py` does the same with `requests`:

```sh
cd python
pip install -r requirements.txt
set -a; . ../.env; set +a   # loads TESTEE_API_KEY and the rest into the shell
python invite.py jane@example.com "Jane Doe"
python invite.py jane@example.com "Jane Doe" --skip-sign-in   # for the Embed SDK
```

## The same with curl

```sh
export TESTEE_API_KEY=aik_live_your_key_here
API=https://api.testee.ai/v1

# 1. Your published interviews: note the "id" of the one to invite to.
curl "$API/interviews?limit=10" \
  -H "Authorization: Bearer $TESTEE_API_KEY"

# 2. Create the candidate: note their "id".
#    A 409 with "code": "candidate_exists" carries the existing candidate's "candidateId" instead.
curl -X POST "$API/candidates" \
  -H "Authorization: Bearer $TESTEE_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"name":"Jane Doe","email":"jane@example.com"}'

# 3. Invite them: the response's "link" is the candidate's interview link, shown only this once.
curl -X POST "$API/invitations" \
  -H "Authorization: Bearer $TESTEE_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"candidateId":"cand_...","interviewId":"iv_..."}'
# For the Embed SDK (the candidate is already signed in on your site): add "skipSignIn":true to that body.
```

When you retry a POST after a timeout, send the same `Idempotency-Key` again (a new one for each new operation).

## Errors you may see

| Status | `code` | What to do |
| --- | --- | --- |
| `401` | `key_missing`, `key_invalid`, `key_expired` | Check the key, and that `TESTEE_API_URL` is your company's region |
| `403` | `scope_missing` | Give the key the permission the message names |
| `400` | `interview_unpublished` | Publish the interview in the dashboard first |
| `402` | `plan_limit` | Your plan has no interview minutes left |
| `429` | `rate_limited` | Wait `Retry-After` seconds (120 requests a minute per key) |

Branch on `code`, never on `message`. Every response has an `X-Request-Id`: quote it when you contact support.

Docs: [API quickstart](https://testee.ai/docs/api), [Candidates](https://testee.ai/docs/api/candidates),
[Invitations](https://testee.ai/docs/api/invitations), [Errors](https://testee.ai/docs/api/errors).
