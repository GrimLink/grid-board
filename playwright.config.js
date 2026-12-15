import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
    testDir: "test/e2e",
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? "github" : "list",
    // Layout is asserted from positions, so placement animations are off unless a test turns them on
    use: { baseURL: "http://localhost:5179", reducedMotion: "reduce" },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
        { name: "firefox", use: { ...devices["Desktop Firefox"] } },
        { name: "webkit", use: { ...devices["Desktop Safari"] } },
    ],
    webServer: {
        command: "npx vite --port 5179 --strictPort --bypass-lock",
        url: "http://localhost:5179/test/fixtures/",
        reuseExistingServer: !process.env.CI,
    },
});
