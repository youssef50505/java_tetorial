"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{231A}-\u{23FF}\u{FE0F}\u{20E3}]/u;

function build() {
  execFileSync(process.execPath, ["build.mjs"], { cwd: ROOT, stdio: "pipe" });
  return fs.readFileSync(path.join(DIST, "index.html"), "utf8");
}

// The build runs once for the whole file: every test below inspects its output.
const html = build();

test("the build assembles all eighteen chapters into one page", () => {
  assert.strictEqual((html.match(/<section id="/g) || []).length, 18);
  for (const id of ["intro", "strings", "encapsulation", "streams"]) {
    assert.ok(html.includes(`id="${id}"`), `missing section ${id}`);
  }
  assert.ok(!html.includes("<!-- SECTIONS -->"), "the placeholder was left in the output");
});

test("the build is idempotent and never rewrites its own sources", () => {
  const template = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const fragment = fs.readFileSync(path.join(ROOT, "sections_part1.html"), "utf8");
  execFileSync(process.execPath, ["build.mjs"], { cwd: ROOT, stdio: "pipe" });
  const again = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  assert.strictEqual(again, html, "a second build produced a different page");
  assert.strictEqual(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), template);
  assert.strictEqual(fs.readFileSync(path.join(ROOT, "sections_part1.html"), "utf8"), fragment);
});

test("the interface carries no emoji", () => {
  const sources = ["index.html", "sections_part1.html", "sections_part2.html", "script.js", "styles.css"];
  for (const file of sources) {
    const text = fs.readFileSync(path.join(ROOT, file), "utf8");
    const hits = text.match(EMOJI);
    assert.strictEqual(hits, null, `${file} still contains ${hits && [...new Set(hits)].join(" ")}`);
  }
  assert.strictEqual(html.match(EMOJI), null);
});

test("every asset is served locally, with no CDN left in the page", () => {
  const remote = html.match(/(?:src|href)="https?:\/\/(?!docs\.oracle\.com)[^"]+"/g);
  assert.strictEqual(remote, null, `remote assets: ${remote}`);
  assert.ok(html.includes('href="assets/style.css"'));
  assert.ok(html.includes('src="assets/app.js"'));
  assert.ok(html.includes('href="fonts/fonts.css"'));
  assert.ok(!html.includes("fonts.googleapis.com"));
  assert.ok(!html.includes("fonts.gstatic.com"));
});

test("the self-hosted fonts are in the build and declared for the weights the page uses", () => {
  const fontsCss = fs.readFileSync(path.join(DIST, "fonts/fonts.css"), "utf8");
  for (const file of ["cairo-arabic.woff2", "cairo-latin.woff2", "fira-code-latin.woff2"]) {
    assert.ok(fs.existsSync(path.join(DIST, "fonts", file)), `${file} is missing from dist`);
    assert.ok(fontsCss.includes(`url(${file})`), `${file} is not referenced by fonts.css`);
  }
  assert.match(fontsCss, /font-weight: 400 800/);
  assert.match(fontsCss, /font-weight: 400 500/);
});

test("the CSS and JS are minified into single files", () => {
  const css = fs.readFileSync(path.join(DIST, "assets/style.css"), "utf8");
  const js = fs.readFileSync(path.join(DIST, "assets/app.js"), "utf8");
  assert.ok(css.length > 1000 && js.length > 1000);
  assert.ok(css.split("\n").length <= 2, "style.css is not minified");
  assert.ok(js.split("\n").length <= 2, "app.js is not minified");
  assert.ok(css.length < fs.readFileSync(path.join(ROOT, "styles.css"), "utf8").length);
  assert.ok(js.length < fs.readFileSync(path.join(ROOT, "script.js"), "utf8").length);
});

test("every code block keeps its copy button and every chapter its number", () => {
  const codeBlocks = (html.match(/class="code-block"/g) || []).length;
  const copyButtons = (html.match(/class="copy-btn"/g) || []).length;
  assert.strictEqual(copyButtons, codeBlocks, "a code block lost its copy button");
  const badges = [...html.matchAll(/class="section-num">(\d\d)</g)].map((m) => Number(m[1]));
  assert.deepStrictEqual(badges, Array.from({ length: 18 }, (_, i) => i + 1));
});

test("the quiz markup still wires up to the script", () => {
  assert.ok((html.match(/class="quiz-option"/g) || []).length >= 12);
  assert.ok(html.includes('data-correct="true"'));
  const js = fs.readFileSync(path.join(ROOT, "script.js"), "utf8");
  assert.ok(js.includes(".quiz-option"));
  assert.ok(js.includes("quiz-feedback"));
});
