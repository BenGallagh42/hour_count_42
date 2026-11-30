import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:3100", channel: "chrome", headless: true },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      NODE_OPTIONS: "--require ./tests/browser/forty-two-fixture.cjs",
      APP_URL: "http://127.0.0.1:3100",
      FORTY_TWO_CLIENT_ID: "browser-test-client",
      FORTY_TWO_CLIENT_SECRET: "browser-test-secret",
      SESSION_SECRET: "browser-test-session-secret-at-least-32-characters",
    },
  },
});
