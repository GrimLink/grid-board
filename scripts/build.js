import { build } from "esbuild";
import { copyFile, mkdir, rm } from "node:fs/promises";

/**
 * Wraps an IIFE bundle so it also loads through AMD and CommonJS.
 * @param {string} name Global name used for script tags.
 * @returns {{banner: {js: string}, footer: {js: string}}}
 */
function umd(name) {
    return {
        banner: {
            js: `(function (root, factory) {
    if (typeof define === "function" && define.amd) define([], factory);
    else if (typeof module === "object" && module.exports) module.exports = factory();
    else root.${name} = factory();
})(typeof self !== "undefined" ? self : this, function () {`,
        },
        footer: { js: `return ${name};\n});` },
    };
}

/**
 * Builds one entry point as ESM and UMD.
 * @param {string} entry
 * @param {string} out Output path without extension.
 * @param {string} globalName
 * @returns {Promise<void>}
 */
async function bundle(entry, out, globalName) {
    const shared = { entryPoints: [entry], bundle: true, target: "es2022" };

    await Promise.all([
        build({ ...shared, format: "esm", outfile: `${out}.js` }),
        build({
            ...shared,
            format: "iife",
            globalName,
            outfile: `${out}.umd.js`,
            ...umd(globalName),
        }),
    ]);
}

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await bundle("index.js", "dist/grid-board", "GridBoard");
await copyFile("src/grid-board.css", "dist/grid-board.css");
