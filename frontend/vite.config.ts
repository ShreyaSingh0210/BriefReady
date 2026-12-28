import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { validateBuildTarget } from "./deployment";

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    validateBuildTarget(
      env.VITE_API_URL,
      mode === "vercel" || process.env.VERCEL === "1",
      process.env.BRIEFREADY_PREVIEW === "1",
    );
  }
  return {
    plugins: [react(), tailwindcss()],
    // Tesseract resolves the language filename relative to langPath.
    build: {
      rollupOptions: {
        output: {
          assetFileNames: (asset) =>
            asset.names.includes("eng.traineddata.gz")
              ? "assets/ocr-[hash]/[name][extname]"
              : "assets/[name]-[hash][extname]",
        },
      },
    },
    server: {
      strictPort: true,
      proxy: {
        "/api": process.env.BRIEFREADY_TEST_API || "http://127.0.0.1:8000",
      },
    },
    preview: { proxy: {} },
  };
});
