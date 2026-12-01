// Mounts a testee interview with the Embed SDK, and removes it again when the component unmounts.
import { useEffect, useRef } from "react";

const SCRIPT_URL = import.meta.env.VITE_TESTEE_EMBED_SCRIPT || "https://interview.testee.ai/embed/v1.js";

let scriptLoading;

/** Loads the SDK script once (it isn't on npm: always load it from testee, so fixes reach you without a deploy). */
function loadEmbedScript() {
  scriptLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.TesteeEmbed);
    script.onerror = () => {
      scriptLoading = undefined;
      reject(new Error(`Couldn't load the Embed SDK from ${SCRIPT_URL}`));
    };
    document.head.appendChild(script);
  });

  return scriptLoading;
}

/**
 * link: the invitation link ("link" from POST /v1/invitations).
 * onEvent: called with each event ({ source: "testee", version: 1, type, invitationId?, sessionId?, code?, message? }).
 */
export default function InterviewEmbed({ link, onEvent, height = "720px" }) {
  const container = useRef(null);
  // Keep the latest callback without re-mounting the interview each render.
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    let embed;
    let cancelled = false;

    loadEmbedScript()
      .then((TesteeEmbed) => {
        if (cancelled) return;
        embed = TesteeEmbed.mount({
          container: container.current,
          link,
          height,
          title: "Interview",
          onEvent: (e) => onEventRef.current?.(e),
        });
      })
      // This example's own code (not one of testee's): the script didn't load, or the link isn't https.
      .catch((err) => onEventRef.current?.({ type: "error", code: "embed_failed", message: err.message }));

    // destroy() stops listening for events and removes the iframe.
    return () => {
      cancelled = true;
      embed?.destroy();
    };
  }, [link, height]);

  return <div ref={container} />;
}
