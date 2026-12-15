import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Dev serves the whole repo, so the e2e fixtures and the demos share one server.
// The build only ships the demos, for GitHub Pages.
export default defineConfig(({ command }) => ({
    root: command === "build" ? "demo" : ".",
    base: process.env.DEMO_BASE ?? "/",
    plugins: [tailwindcss()],
    build: {
        outDir: "../dist-demo",
        emptyOutDir: true,
        rollupOptions: {
            input: {
                index: "demo/index.html",
                fylgja: "demo/fylgja/index.html",
                tailwind: "demo/tailwind/index.html",
            },
        },
    },
}));
