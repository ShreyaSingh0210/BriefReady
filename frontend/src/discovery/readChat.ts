import { createWorker, OEM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import english from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";

export async function readChat(files: File[], report: (text: string) => void) {
  if (!files.length || files.length > 5)
    throw Error("Choose up to five files at a time.");
  for (const f of files) {
    if (
      !["image/png", "image/jpeg", "image/webp", "text/plain"].includes(f.type)
    )
      throw Error("Choose JPEG, PNG, WebP or plain text.");
    if (f.size > (f.type === "text/plain" ? 100000 : 10000000))
      throw Error("Use images under 10 MB or text files under 100 KB.");
  }
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  const parts: string[] = [];
  try {
    for (const [i, file] of files.entries()) {
      report(
        "Reading file " + (i + 1) + " of " + files.length + " on this device…",
      );
      if (file.type === "text/plain") {
        parts.push((await file.text()).trim());
        continue;
      }
      const bitmap = await createImageBitmap(file);
      try {
        if (bitmap.width * bitmap.height > 16000000)
          throw Error("Crop large screenshots into smaller sections first.");
        if (!worker) {
          const langPath = new URL(".", new URL(english, window.location.href))
            .href;
          worker = await new Promise<Awaited<ReturnType<typeof createWorker>>>(
            (resolve, reject) => {
              const fail = () =>
                reject(
                  Error(
                    "Could not start the text reader. Retry or paste the conversation instead.",
                  ),
                );
              const timer = window.setTimeout(fail, 45000);
              void createWorker("eng", OEM.LSTM_ONLY, {
                workerPath,
                corePath,
                langPath,
                workerBlobURL: false,
                cacheMethod: "none",
                errorHandler: fail,
              })
                .then(resolve, fail)
                .finally(() => clearTimeout(timer));
            },
          );
        }
        const canvas = document.createElement("canvas");
        const scale = Math.min(2, 2600 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx)
          throw Error(
            "This browser cannot read the image. Paste the text instead.",
          );
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        parts.push((await worker.recognize(canvas)).data.text.trim());
      } finally {
        bitmap.close();
      }
    }
  } finally {
    await worker?.terminate();
  }
  if (parts.some((x) => !x))
    throw Error(
      "No readable text in one or more files. Crop the chat or paste the text instead.",
    );
  return parts.join("\n\n");
}
