import { defineConfig } from "@playwright/test";

const configuredBaseURL = process.env.QA_BASE_URL;
const baseURL = configuredBaseURL ?? "http://127.0.0.1:3109";
const url = new URL(baseURL);
const allowedHosts = new Set([
  "127.0.0.1",
  "localhost",
  ...String(process.env.QA_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean),
]);

if (!allowedHosts.has(url.hostname)) {
  throw new Error(`QA_BASE_URL no autorizado: ${url.hostname}. Usa local o QA_ALLOWED_HOSTS.`);
}

const secretNames = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_DB_PASSWORD",
  "CRON_SECRET",
  "WHATSAPP_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "VERIFY_TOKEN",
  "META_APP_SECRET",
  "META_APP_ID",
  "META_WHATSAPP_CONFIG_ID",
  "WHATSAPP_CREDENTIALS_KEY",
  "WHATSAPP_VERIFY_TOKEN",
  "WHATSAPP_LUNA_API_KEY",
  "WHATSAPP_META_API_KEY",
  "WHATSAPP_GEMINI_API_KEY",
  "GEMINI_API_KEY",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "BANK_CREDENTIALS_KEY",
];
const isolatedEnv = Object.fromEntries(secretNames.map((name) => [name, ""]));

export default defineConfig({
  testDir: "./web",
  outputDir: "../test-results/qa-web",
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}-{projectName}{ext}",
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  reporter: [
    ["list"],
    ["json", { outputFile: "../test-results/qa-web-results.json" }],
    ["html", { outputFolder: "../test-results/qa-web-report", open: "never" }],
  ],
  use: {
    baseURL,
    locale: "es-BO",
    timezoneId: "America/La_Paz",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "android-compact", use: { browserName: "chromium", viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true } },
    { name: "mobile-standard", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "mobile-large", use: { browserName: "chromium", viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true } },
    { name: "tablet", use: { browserName: "chromium", viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true } },
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 900 } } },
  ],
  webServer: configuredBaseURL
    ? undefined
    : {
        command: `node --use-system-ca ./node_modules/next/dist/bin/next dev -p ${url.port || "3109"}`,
        cwd: "..",
        url: baseURL,
        reuseExistingServer: false,
        timeout: 120_000,
        env: {
          ...isolatedEnv,
          PORT: url.port || "3109",
          QA_NEXT_DIST_DIR: ".next-qa",
          NEXT_TELEMETRY_DISABLED: "1",
          NEXT_PUBLIC_SITE_URL: baseURL,
          SITE_URL: baseURL,
          NEXT_PUBLIC_APP_URL: baseURL,
          NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "qa-public-placeholder",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "qa-public-placeholder",
          NEXT_PUBLIC_GOOGLE_MAPS_WEB_API_KEY: "",
          NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID: "",
        },
      },
});
