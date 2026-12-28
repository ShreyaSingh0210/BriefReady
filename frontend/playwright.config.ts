import { defineConfig } from "@playwright/test";
const apiPort = process.env.BRIEFREADY_E2E_API_PORT || "8017";
const port = process.env.BRIEFREADY_E2E_PORT || "5187";
const preview = process.env.BRIEFREADY_PREVIEW === "1";
export default defineConfig({
  workers: 2,
  expect: { timeout: 15000 },
  testDir: "tests",
  use: { channel: "chrome", baseURL: "http://localhost:" + port },
  webServer: [
    {
      timeout: 180000,
      command:
        (process.platform === "win32"
          ? ".venv\\Scripts\\python.exe"
          : ".venv/bin/python") +
        " -m uvicorn app.main:app --port " +
        apiPort,
      cwd: "../backend",
      env: {
        APP_ENV: "development",
        BRIEFREADY_LOCAL: ".local/e2e",
        DATABASE_URL: "",
        SMTP_HOST: "",
        GOOGLE_MAIL_URL: "",
        ENABLE_APPROVED_SEND: "0",
        BREVO_API_KEY: "",
        GOOGLE_CLIENT_ID: "",
        INSTAGRAM_APP_ID: "",
        WHATSAPP_PHONE_NUMBER_ID: "",
        LLM_MODE: "demo",
        FRONTEND_ORIGIN: "http://localhost:" + port,
      },
      url: "http://127.0.0.1:" + apiPort + "/api/health",
    },
    {
      timeout: 180000,
      command: preview
        ? "npm run preview -- --port " + port + " --strictPort"
        : "npm run dev -- --port " + port,
      env: { BRIEFREADY_TEST_API: "http://127.0.0.1:" + apiPort },
      url: "http://localhost:" + port,
    },
  ],
});
