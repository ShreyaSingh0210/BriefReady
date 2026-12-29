import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

export function ChatUpload({ append }: { append: (s: string) => void }) {
  const [pending, progress] = useState("");
  const [error, warn] = useState("");
  const [review, change] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const version = useRef(0);
  async function select(next: File[]) {
    const id = ++version.current;
    setFiles([]);
    change("");
    warn("");
    progress("");
    if (!next.length) return;
    progress("Opening local text reader...");
    try {
      const { readChat, validateFiles } = await import("./readChat");
      if (id !== version.current) return;
      validateFiles(next);
      setFiles(next);
      const text = await readChat(next, (message) => {
        if (id === version.current) progress(message);
      });
      if (id === version.current) change(text);
    } catch (err) {
      if (id === version.current)
        warn(
          err instanceof Error && !(err instanceof TypeError)
            ? err.message
            : "Could not load the file or text reader. Retry or paste the text.",
        );
    } finally {
      if (id === version.current) progress("");
    }
  }
  return (
    <div
      className="chatUpload"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        if (review || pending) {
          warn(
            "Add or discard the current extraction before dropping another file.",
          );
          return;
        }
        void select(Array.from(e.dataTransfer.files));
      }}
    >
      <label>
        <ImagePlus size={17} /> Upload chat screenshots or text
        <input
          type="file"
          multiple
          disabled={!!pending || !!review}
          accept=".png,.jpg,.jpeg,.webp,.txt,image/png,image/jpeg,image/webp,text/plain"
          onChange={(e) => {
            const next = Array.from(e.target.files || []);
            e.target.value = "";
            if (next.length) void select(next);
          }}
        />
      </label>
      {files.map((file, i) => (
        <Preview
          key={i}
          file={file}
          remove={() => void select(files.filter((_, j) => i !== j))}
        />
      ))}
      <small>
        Choose or drop English screenshots (PNG, JPEG, WebP) or .txt files here.
        Images stay on your device. Review the text before adding it.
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
                  void select([]);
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
                void select([]);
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

function Preview({ file, remove }: { file: File; remove: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (/\.txt$/i.test(file.name) || file.type === "text/plain") return;
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return (
    <figure>
      {url && <img src={url} alt={file.name} />}
      <button type="button" onClick={remove}>
        Remove {file.name}
      </button>
    </figure>
  );
}
