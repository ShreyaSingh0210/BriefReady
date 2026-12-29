import { useState } from "react";

export default function ShareLink({
  url,
  expires,
}: {
  url: string;
  expires: number;
}) {
  const [fallback, setFallback] = useState(false);
  const [expired, setExpired] = useState(false);
  async function share() {
    if (Date.now() >= expires * 1000) {
      setExpired(true);
      return;
    }
    if (fallback || !navigator.share) {
      setFallback(!fallback);
      return;
    }
    try {
      await navigator.share({ title: "Project questionnaire", url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        setFallback(true);
    }
  }
  if (expired) return <p role="status">This invitation has expired.</p>;
  return (
    <div className="actions">
      <button type="button" onClick={share}>
        Share link
      </button>
      {fallback && (
        <>
          <a
            href={
              "mailto:?subject=Project%20questionnaire&body=" +
              encodeURIComponent(url)
            }
          >
            Open email draft
          </a>
          <small role="status">
            Or use Copy invitation link to share privately.
          </small>
        </>
      )}
    </div>
  );
}
