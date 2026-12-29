import { createWorker, OEM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import english from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";

export function isText(file: File) {
  return (
    file.type === "text/plain" || (!file.type && /\.txt$/i.test(file.name))
  );
}

export function validateFiles(files: File[]) {
  if (files.length > 5) throw Error("Choose up to five files at a time.");
  for (const file of files) {
    const image =
      /^image\/(png|jpe?g|webp)$/i.test(file.type) ||
      ((!file.type || file.type === "application/octet-stream") &&
        /\.(png|jpe?g|webp)$/i.test(file.name));
    if (!image && !isText(file))
      throw Error(
        "Unsupported file type. Choose PNG, JPG, JPEG, WebP or plain text.",
      );
    if (file.size > (isText(file) ? 100000 : 10000000))
      throw Error(
        "File too large. Use images up to 10 MB or text files up to 100 KB.",
      );
    if (!file.size) throw Error("The file is empty. Choose another file.");
  }
}

export async function readChat(files: File[], report: (text: string) => void) {
  validateFiles(files);
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  const parts: string[] = [];
  try {
    for (const [i, file] of files.entries()) {
      report(
        "Reading file " + (i + 1) + " of " + files.length + " on this device…",
      );
      if (isText(file)) {
        parts.push((await file.text()).trim());
        continue;
      }
      const bitmap = await createImageBitmap(file).catch(() => {
        throw Error(
          "Could not open this image. Check that the file is a valid PNG, JPEG or WebP and try again.",
        );
      });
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
        const text = await worker.recognize(canvas).catch(() => {
          throw Error(
            "Could not read the screenshot. Try again or paste the text.",
          );
        });
        parts.push(text.data.text.trim());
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
