// Invite a candidate to a published testee interview and print their invitation link.
//
//   node --env-file=.env invite.mjs jane@example.com "Jane Doe"
//   node --env-file=.env invite.mjs jane@example.com "Jane Doe" --skip-sign-in   (for the Embed SDK: no sign-in code)
//
// Needs Node.js 20.6+ (built-in fetch and --env-file) and an API key with
// interviews:read, candidates:write and invitations:write (invitations:read too, to resend an open invitation).
import { randomUUID } from "node:crypto";

const API_URL = process.env.TESTEE_API_URL || "https://api.testee.ai/v1";
const API_KEY = process.env.TESTEE_API_KEY;

/** One API request. Throws an Error carrying the HTTP status and the API's error `code` when it fails. */
async function api(method, path, body) {
  const headers = { Authorization: `Bearer ${API_KEY}` };

  if (body) {
    headers["Content-Type"] = "application/json";
    // Makes a retry of this POST safe: the API returns the first answer instead of creating twice.
    headers["Idempotency-Key"] = randomUUID();
  }
  const res = await fetch(`${API_URL}${path}`, { method, headers, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const err = new Error(`${res.status} ${data?.message ?? res.statusText} (X-Request-Id: ${res.headers.get("x-request-id")})`);
    Object.assign(err, { status: res.status, code: data?.code, body: data });
    throw err;
  }

  return data;
}

/** The interview to invite to: TESTEE_INTERVIEW_ID, or the newest published one. */
async function findInterview() {
  const { data: interviews } = await api("GET", "/interviews?limit=100");

  if (interviews.length === 0) throw new Error("No published interviews yet: publish one in the dashboard first.");
  const wanted = process.env.TESTEE_INTERVIEW_ID;
  const interview = wanted ? interviews.find((i) => i.id === wanted) : interviews[0];

  if (!interview) throw new Error(`Interview ${wanted} isn't among your published interviews.`);

  return interview;
}

/** Creates the candidate, or reuses the one your company already has with this email. */
async function findOrCreateCandidate(email, name) {
  try {
    const candidate = await api("POST", "/candidates", { email, name });
    console.log(`Created candidate ${candidate.id}`);

    return candidate.id;
  } catch (err) {
    if (err.code !== "candidate_exists") throw err;
    console.log(`Candidate already exists: ${err.body.candidateId}`);

    return err.body.candidateId;
  }
}

/**
 * Invites the candidate; when they already have an open invitation to this interview, resends it for a new link.
 * skipSignIn: your own site has already signed the candidate in (the Embed SDK case), so the link alone opens the
 * interview, with no code emailed to them.
 */
async function invite(candidateId, interviewId, skipSignIn) {
  try {
    return await api("POST", "/invitations", { candidateId, interviewId, ...(skipSignIn && { skipSignIn: true }) });
  } catch (err) {
    if (err.code !== "invitation_active") throw err;
    const query = new URLSearchParams({ candidateId, interviewId, limit: "1" });
    const { data } = await api("GET", `/invitations?${query}`);
    console.log(`An invitation is already open (${data[0].id}): resending it, which replaces the old link.`);

    return api("POST", `/invitations/${data[0].id}/resend`, {});
  }
}

async function main() {
  const args = process.argv.slice(2);
  const skipSignIn = args.includes("--skip-sign-in");
  const [email, name = email?.split("@")[0]] = args.filter((a) => !a.startsWith("--"));

  if (!API_KEY) throw new Error("Set TESTEE_API_KEY in .env (see .env.example).");

  if (!email) throw new Error('Usage: node --env-file=.env invite.mjs <email> ["Full Name"] [--skip-sign-in]');
  const interview = await findInterview();
  console.log(`Interview: ${interview.title} (${interview.id}), ${interview.durationMin} min`);
  const candidateId = await findOrCreateCandidate(email, name);
  const { invitation, link } = await invite(candidateId, interview.id, skipSignIn);

  console.log(`\nInvitation ${invitation.id} (${invitation.status}), expires ${invitation.expiresAt}`);
  console.log(skipSignIn ? "The link alone signs the candidate in (no code). It is shown only this once:" : "We've emailed the candidate. The link is shown only this once:");
  console.log(link);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
});
