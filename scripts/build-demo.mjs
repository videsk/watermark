#!/usr/bin/env node
/**
 * Prepares public/ for static hosting (e.g. Cloudflare Pages), after `npm run build`:
 *
 * 1. Copies the production bundle (dist/id-watermark.min.js) to public/bundle.js.
 * 2. Writes the hash of the inline import map of public/index.html into the
 *    Content-Security-Policy of public/_headers. The CSP allows no inline
 *    script, so the import map runs only if its exact hash is listed: a page
 *    whose import map changed without updating the CSP would load nothing.
 *
 *   node scripts/build-demo.mjs
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const IMPORT_MAP = /<script type="importmap">([\s\S]*?)<\/script>/;
const CSP_HASH = /'sha256-[A-Za-z0-9+/=]+'/;

/**
 * Updates the import map hash in the CSP of a _headers file.
 *
 * @param {string} htmlPath - The page with the inline import map.
 * @param {string} headersPath - The _headers file with the CSP.
 * @returns {string} The CSP source written, e.g. 'sha256-...'.
 */
export function updateCspHash(htmlPath, headersPath) {
    const match = readFileSync(htmlPath, 'utf8').match(IMPORT_MAP);
    if (!match) throw new Error(`No inline import map found in ${htmlPath}`);
    const source = `'sha256-${createHash('sha256').update(match[1], 'utf8').digest('base64')}'`;

    const headers = readFileSync(headersPath, 'utf8');
    if (!CSP_HASH.test(headers)) throw new Error(`No 'sha256-...' source found in the CSP of ${headersPath}`);
    writeFileSync(headersPath, headers.replace(CSP_HASH, source));
    return source;
}

function main() {
    const bundle = 'dist/id-watermark.min.js';
    if (!existsSync(bundle)) throw new Error(`${bundle} not found: run npm run build first`);
    copyFileSync(bundle, 'public/bundle.js');
    const source = updateCspHash('public/index.html', 'public/_headers');
    console.log(`public/bundle.js copied, import map hash ${source} written to public/_headers`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    try {
        main();
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
}
