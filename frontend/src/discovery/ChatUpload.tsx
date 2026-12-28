import { useState } from "react";
import { ImagePlus } from "lucide-react";

export function ChatUpload({ append }: { append: (s: string) => void }) {
  const [pending, progress] = useState("");
  const [error, warn] = useState("");
  const [review, change] = useState("");
  return (
    <div className="chatUpload">
      <label>
        <ImagePlus size={17} /> Upload chat screenshots or text
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,text/plain"
          multiple
          disabled={!!pending || !!review}
          onChange={async (e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (!files.length) return;
            progress("Opening local text reader…");
            warn("");
            try {
              const { readChat } = await import("./readChat");
              change(await readChat(files, progress));
            } catch (err) {
              warn(
                err instanceof Error
                  ? err.message
                  : "Could not read this file. Paste the conversation instead.",
              );
            } finally {
              progress("");
            }
          }}
        />
      </label>
      <small>
        English screenshots or .txt files. Images stay on your device. Review
        the text before adding it.
      </small>
      {pending && <p role="status">{pending}</p>}
      {error && <p role="alert">{error}</p>}
      {!!review && (
        <>
          <label>
            Review extracted text
            <textarea
              rows={6}
              value={review}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              type="button"
              disabled={!review.trim()}
              onClick={() => {
                try {
                  append(review.trim());
                  change("");
                  warn("");
                } catch (e) {
                  warn((e as Error).message);
                }
              }}
            >
              Add reviewed text
            </button>
            <button
              type="button"
              onClick={() => {
                change("");
                warn("");
              }}
            >
              Discard extraction
            </button>
          </div>
        </>
      )}
    </div>
  );
}
export function joinChat(text: string, addition: string) {
  const result = [text.trim(), addition].filter(Boolean).join("\n\n");
  if (result.length > 5000)
    throw Error(
      "Keep the combined request under 5,000 characters. Remove unrelated messages first.",
    );
  return result;
}
