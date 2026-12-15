import js from "@eslint/js";
import globals from "globals";

export default [
    { ignores: ["dist", "dist-demo", "playwright-report", "test-results"] },
    js.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: { ...globals.browser },
        },
    },
    {
        files: ["scripts/**", "test/unit/**", "*.config.js"],
        languageOptions: { globals: { ...globals.node } },
    },
];
