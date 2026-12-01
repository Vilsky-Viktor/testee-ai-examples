// Print the results of your candidates' finished interviews.
//
//   node --env-file=.env results.mjs                    the latest completed invitations, one line each
//   node --env-file=.env results.mjs <sessionId>        one session's results in full
//   node --env-file=.env results.mjs <sessionId> --wait the same, waiting until the analysis is done
//
// Needs Node.js 20.6+ and an API key with invitations:read and results:read.

const API_URL = process.env.TESTEE_API_URL || "https://api.testee.ai/v1";
const API_KEY = process.env.TESTEE_API_KEY;
const POLL_MS = 15_000;

/** One GET request. Throws with the HTTP status and the API's message when it fails. */
async function get(path) {
  const res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${API_KEY}` } });
  const data = await res.json().catch(() => null);

  if (!res.ok) throw new Error(`${res.status} ${data?.message ?? res.statusText} (X-Request-Id: ${res.headers.get("x-request-id")})`);

  return data;
}

const score = (n) => (n === null ? "-" : `${n}/100`);

/** The latest completed invitations (filtered by TESTEE_INTERVIEW_ID when set), with each session's score. */
async function listFinished() {
  const query = new URLSearchParams({ status: "completed", limit: "10" });

  if (process.env.TESTEE_INTERVIEW_ID) query.set("interviewId", process.env.TESTEE_INTERVIEW_ID);
  const { data: invitations } = await get(`/invitations?${query}`);

  if (invitations.length === 0) return console.log("No completed interviews yet.");

  for (const inv of invitations) {
    const r = await get(`/sessions/${inv.sessionId}/results`);
    console.log(`${inv.completedAt}  ${inv.interviewTitle}  session ${inv.sessionId}  score ${score(r.overallScore)}  analysis ${r.analysisStatus}  decision ${r.decision}`);
  }
  console.log("\nDetails: node --env-file=.env results.mjs <sessionId>");
}

/** How many expectations a block covered, per coverage status: "covered 3, partial 1, not_covered 1". */
function coverageLine(coverage) {
  const counts = {};

  for (const c of coverage) counts[c.status] = (counts[c.status] ?? 0) + 1;

  return Object.entries(counts).map(([status, n]) => `${status} ${n}`).join(", ") || "no expectations analyzed yet";
}

function printResults(r) {
  console.log(`Session ${r.sessionId} (${r.status}${r.endedEarly ? ", ended early" : ""})`);
  console.log(`Overall score:  ${score(r.overallScore)}${r.partial ? " (partial: some blocks couldn't be analyzed)" : ""}`);
  console.log(`Must-haves met: ${r.mustHavesMet ? "yes" : "no"}`);
  console.log(`Decision:       ${r.decision}`);
  console.log(`\n${r.summary ?? "(no summary yet)"}\n`);

  for (const b of r.blocks) console.log(`- Block ${b.blockId}: ${b.status}, score ${score(b.score)}. Coverage: ${coverageLine(b.coverage)}`);

  if (r.followUps.length) console.log("\nSuggested follow-up questions:");

  for (const f of r.followUps) console.log(`- ${f.question}`);
  console.log(`\n${r.label}`);
  console.log(`Full results in the dashboard: ${r.resultsUrl}`);
}

/** One session's results. Poll on analysisStatus (never on the blocks): `done` and `error` are final. */
async function showSession(sessionId, wait) {
  let r = await get(`/sessions/${sessionId}/results`);

  while (wait && !["done", "error"].includes(r.analysisStatus)) {
    console.log(`Analysis ${r.analysisStatus}, checking again in ${POLL_MS / 1000} s...`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    r = await get(`/sessions/${sessionId}/results`);
  }

  if (r.analysisStatus === "error") console.log("The analysis failed: your team can retry it from the results page.\n");
  else if (r.analysisStatus !== "done") console.log(`The analysis is still ${r.analysisStatus}: these results aren't final (add --wait).\n`);
  printResults(r);
}

async function main() {
  if (!API_KEY) throw new Error("Set TESTEE_API_KEY in .env (see .env.example).");
  const [sessionId, flag] = process.argv.slice(2);

  if (sessionId) await showSession(sessionId, flag === "--wait");
  else await listFinished();
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
});
