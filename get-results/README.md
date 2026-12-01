# Get results

Prints the results of your candidates' finished interviews: the overall score, whether every must-have was met, the
team's decision, the AI summary, each block's score and coverage, and the suggested follow-up questions.

- With no argument, `results.mjs` lists your latest completed invitations (`GET /v1/invitations?status=completed`) and
  each one's score from `GET /v1/sessions/{sessionId}/results`.
- With a session id, it prints that session's results in full. Add `--wait` to poll every 15 seconds until the
  analysis is final.

Results are AI coverage of your own expectations, for your team to review, never a hiring decision.

## When are results final?

The analysis runs after the candidate finishes, so poll on `analysisStatus`, never on the blocks (they appear one by
one while it runs):

| `analysisStatus` | Meaning |
| --- | --- |
| `pending`, `running` | Not final yet: scores can be `null` |
| `done` | Final. `partial: true` when some blocks couldn't be analyzed and the score covers only the others |
| `error` | The analysis failed; your team can retry it from the results page (`resultsUrl`) |

Rather than polling, let a webhook tell you: `results.ready` names the session (see [webhooks-receiver](../webhooks-receiver)).

Each expectation's coverage is one of `covered`, `partial`, `covered_after_prompt`, `not_covered` or `incorrect`.

## Prerequisites

- Node.js 20.6 or newer. No npm packages.
- An API key with `invitations:read` and `results:read`.

## Run it

1. `cp .env.example .env` and paste your API key into `TESTEE_API_KEY` (and `TESTEE_API_URL` for the US region).
2. List the latest finished interviews:

   ```sh
   node --env-file=.env results.mjs
   ```

3. Print one session in full:

   ```sh
   node --env-file=.env results.mjs Qx7vT2mKpL9nWb4sYc1e --wait
   ```

Output:

```text
Session Qx7vT2mKpL9nWb4sYc1e (finished)
Overall score:  78/100
Must-haves met: yes
Decision:       undecided

Explained the caching design clearly and covered most expectations; the failure-handling answer stayed general.

- Block blk_design: done, score 74/100. Coverage: covered 1, covered_after_prompt 1

Suggested follow-up questions:
- How would you retry a failed payment webhook without charging twice?

Coverage of expectations, for review only, not a hiring decision.
Full results in the dashboard: https://app.testee.ai/c/co_acme/sessions/Qx7vT2mKpL9nWb4sYc1e
```

## With curl

```sh
curl "https://api.testee.ai/v1/invitations?status=completed&limit=10" \
  -H "Authorization: Bearer $TESTEE_API_KEY"

curl "https://api.testee.ai/v1/sessions/Qx7vT2mKpL9nWb4sYc1e/results" \
  -H "Authorization: Bearer $TESTEE_API_KEY"
```

The PDF report and a CSV of all results need the `exports:read` permission:
`GET /v1/sessions/{id}/report.pdf` and `GET /v1/results.csv`.

Docs: [Sessions and results](https://testee.ai/docs/api/sessions), [Reports and exports](https://testee.ai/docs/api/exports).
