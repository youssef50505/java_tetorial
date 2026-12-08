#!/usr/bin/env node
/**
 * Production build: assembles the two section fragments into index.html,
 * minifies the CSS and JS, and copies the self-hosted fonts into ./dist.
 *
 * Sources stay readable and directly openable; this script produces the
 * artefact that actually gets deployed. It never rewrites the sources, so it
 * is safe to run any number of times.
 */
import { transform } from 'esbuild';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'dist');

const PLACEHOLDER = '<!-- SECTIONS -->';
const FRAGMENTS = ['sections_part1.html', 'sections_part2.html'];
const CSS_INPUT = 'styles.css';
const JS_INPUT = 'script.js';
const COPY = ['fonts'];
// Source reference -> built reference.
const REWRITE = {
  'styles.css': 'assets/style.css',
  'script.js': 'assets/app.js',
};

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{231A}-\u{23FF}\u{FE0F}\u{20E3}]/u;
const REMOTE_ASSET = /(?:src|href)="https?:\/\/(?!docs\.oracle\.com)/g;

const gzip = (buffer) => zlib.gzipSync(buffer, { level: 9 }).length;
const rows = [];

async function copyRecursive(from, to) {
  const stat = await fsp.stat(from);
  if (stat.isDirectory()) {
    await fsp.mkdir(to, { recursive: true });
    for (const entry of await fsp.readdir(from)) {
      await copyRecursive(path.join(from, entry), path.join(to, entry));
    }
  } else {
    await fsp.mkdir(path.dirname(to), { recursive: true });
    await fsp.copyFile(from, to);
  }
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

async function build() {
  await fsp.rm(OUT, { recursive: true, force: true });
  await fsp.mkdir(OUT, { recursive: true });

  // --- CSS ---
  const cssSource = read(CSS_INPUT);
  const css = await transform(cssSource, { loader: 'css', minify: true, charset: 'utf8' });
  await fsp.mkdir(path.join(OUT, 'assets'), { recursive: true });
  await fsp.writeFile(path.join(OUT, 'assets/style.css'), css.code);
  rows.push(['assets/style.css', Buffer.byteLength(cssSource), Buffer.byteLength(css.code)]);

  // --- JS ---
  const jsSource = read(JS_INPUT);
  const js = await transform(jsSource, { loader: 'js', minify: true, target: 'es2020', charset: 'utf8' });
  await fsp.writeFile(path.join(OUT, 'assets/app.js'), js.code);
  rows.push(['assets/app.js', Buffer.byteLength(jsSource), Buffer.byteLength(js.code)]);

  // --- HTML: assemble the fragments, then rewrite the asset references ---
  const template = read('index.html');
  if (!template.includes(PLACEHOLDER)) {
    throw new Error(`index.html is missing the ${PLACEHOLDER} marker`);
  }
  const sections = FRAGMENTS.map(read).join('\n\n');
  let html = template.replace(PLACEHOLDER, sections);
  for (const [from, to] of Object.entries(REWRITE)) {
    html = html.split(`"${from}"`).join(`"${to}"`);
  }

  const sectionCount = (html.match(/<section id="/g) || []).length;
  if (sectionCount !== 18) {
    throw new Error(`expected 18 sections in the assembled page, found ${sectionCount}`);
  }
  const emoji = html.match(EMOJI);
  if (emoji) {
    throw new Error(`the interface still contains emoji: ${[...new Set(emoji)].join(' ')}`);
  }
  const remote = html.match(REMOTE_ASSET);
  if (remote) {
    throw new Error(`the page still loads remote assets: ${[...new Set(remote)].join(', ')}`);
  }

  await fsp.writeFile(path.join(OUT, 'index.html'), html);
  const fragmentBytes = FRAGMENTS.reduce((sum, file) => sum + Buffer.byteLength(read(file)), 0);
  rows.push(['index.html', Buffer.byteLength(template) + fragmentBytes, Buffer.byteLength(html)]);

  // --- static assets ---
  for (const entry of COPY) {
    await copyRecursive(path.join(ROOT, entry), path.join(OUT, entry));
  }
  const fonts = (await fsp.readdir(path.join(OUT, 'fonts'))).filter((f) => f.endsWith('.woff2'));
  const fontBytes = fonts.reduce((sum, f) => sum + fs.statSync(path.join(OUT, 'fonts', f)).size, 0);
  rows.push([`fonts/ (${fonts.length} woff2)`, fontBytes, fontBytes, 0]);

  console.log('file                        source      built      gzip');
  let before = 0;
  let after = 0;
  let gz = 0;
  for (const [name, src, out, fixedGzip] of rows) {
    before += src;
    after += out;
    const isFonts = fixedGzip !== undefined;
    const bytes = isFonts ? 0 : gzip(fs.readFileSync(path.join(OUT, name)));
    gz += isFonts ? 0 : bytes;
    const label = isFonts ? '-' : String(bytes);
    console.log(
      `${name.padEnd(26)} ${String(src).padStart(9)}  ${String(out).padStart(9)}  ${label.padStart(8)}`
    );
  }
  const saved = before === 0 ? 0 : Math.round((1 - after / before) * 100);
  console.log(`\ntotal ${before} -> ${after} bytes (${saved}% smaller), ${gz} bytes of text gzipped`);
  console.log(`build written to ${path.relative(ROOT, OUT)}/`);
}

build().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
