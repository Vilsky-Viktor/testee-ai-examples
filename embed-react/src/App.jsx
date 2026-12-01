import { useEffect, useState } from "react";
import InterviewEmbed from "./InterviewEmbed.jsx";

// No `ready` within about 15 seconds: the link is invalid (unknown, revoked or replaced: that error never reaches the
// page), this site isn't on the allowed list, or testee is having an outage.
const READY_TIMEOUT_MS = 15_000;

// Your own wording for the SDK's error codes. Branch on `code`; `message` is English text that may change.
const ERROR_TEXT = {
  link_expired: "This invitation has expired. Ask the recruiter for a new one.",
  interview_not_open: "This interview isn't open yet. Please come back on the date in your invitation.",
  company_unavailable: "Interviews can't run right now. Please try again later.",
  maintenance: "We're under maintenance. Please try again later.",
  rate_limited: "Too many interviews were opened from your network this hour. Please try again later.",
  load_failed: "The interview couldn't load. Please try again in a moment.",
};

export default function App() {
  const [link, setLink] = useState(import.meta.env.VITE_TESTEE_INVITATION_LINK || "");
  const [draft, setDraft] = useState("");
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState("loading");
  const [problem, setProblem] = useState(null);

  // Once the interview is mounted, wait for its `ready` event.
  useEffect(() => {
    if (!link) return;
    const timer = setTimeout(() => setStatus((s) => (s === "loading" ? "timeout" : s)), READY_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [link]);

  function handleEvent(e) {
    setEvents((list) => [...list, { at: new Date().toLocaleTimeString(), ...e }]);

    switch (e.type) {
      case "ready": // The invitation opened in the frame.
      case "started": // The interview started: e.sessionId is the session to fetch results for later.
        setStatus(e.type);
        break;
      case "completed": // The finished screen is shown. Not the results: wait for the results.ready webhook.
        setStatus("completed");
        break;
      case "feedback_submitted": // The candidate sent the feedback form after the interview.
        break;
      case "login_required": // The link was made without skipSignIn: your site signs candidates in, not the interview.
        setStatus("error");
        setProblem("This link asks for a sign-in code. Create it with skipSignIn: true (api-quickstart --skip-sign-in).");
        break;
      case "error":
        setStatus("error");
        setProblem(ERROR_TEXT[e.code] ?? e.message);
        break;
      default: // Types added later within v1: ignore them.
    }
  }

  if (!link) {
    return (
      <main>
        <h1>Embed a testee interview</h1>
        <p>Paste an invitation link (from <code>POST /v1/invitations</code>, see the api-quickstart example):</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLink(draft.trim());
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="https://interview.testee.ai/i/..." required />
          <button type="submit">Open the interview</button>
        </form>
      </main>
    );
  }

  return (
    <main>
      <h1>Your interview</h1>
      <p className="status" data-status={status}>
        Status: {status}
        {status === "timeout" && " (no answer after 15 s: check the link, and that this exact origin is allowed in Integrations → Embed)"}
      </p>
      {problem && <p className="problem">{problem}</p>}
      {/* Inside the frame there's no button back to your site: `completed` is your cue to move on. */}
      {status === "completed" && <p className="done">Thank you! You've finished the interview. We'll be in touch.</p>}
      <InterviewEmbed link={link} onEvent={handleEvent} />
      <h2>Events</h2>
      <ol className="events">
        {events.map((e, i) => (
          <li key={i}>
            <code>{e.at}</code> {JSON.stringify({ ...e, at: undefined })}
          </li>
        ))}
      </ol>
    </main>
  );
}
