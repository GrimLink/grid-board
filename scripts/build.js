import { copyFile, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";

/**
 * Builds one entry point as ESM and as an IIFE for script tags, each also minified.
 * The IIFE only sets a global and never calls `define`, so an AMD loader such as
 * RequireJS on the same page does not see an anonymous module.
 * @param {string} entry
 * @param {string} out Output path without extension.
 * @param {string} globalName
 * @returns {Promise<void>}
 */
async function bundle(entry, out, globalName) {
    const shared = { entryPoints: [entry], bundle: true, target: "es2022" };

    const formats = [
        { format: "esm", outfile: `${out}.js` },
        { format: "iife", globalName, outfile: `${out}.iife.js` },
    ];

    await Promise.all(
        formats.flatMap((format) => [
            build({ ...shared, ...format }),
            build({
                ...shared,
                ...format,
                minify: true,
                outfile: format.outfile.replace(/\.js$/, ".min.js"),
            }),
        ]),
    );
}

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await bundle("index.js", "dist/grid-board", "GridBoard");
await copyFile("src/grid-board.css", "dist/grid-board.css");
await build({
    entryPoints: ["src/grid-board.css"],
    minify: true,
    outfile: "dist/grid-board.min.css",
});
