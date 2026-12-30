// Writes dist/<NAME>.js, the one file Scriptable needs, and dist/Install
// <NAME>.js, the installer (installer() below).
//
//   npm run build        (npm test runs it first)
//
// The source is ES modules in src/, bundled with esbuild in two parts:
//
//   1. The page (src/page/main.js and what it imports): the app inside the
//      web view, as one self-running script.
//   2. The Scriptable side (src/script/main.js and what it imports), with the
//      page's code put in as the text __PAGE_JS__ (script/page.js puts it in
//      the HTML) and src/page/styles.css as text.
//
// src/shared/ is imported by both. Scriptable's icon line goes at the top,
// then the stamp line, "// Groutine 1.0.0 · build 12 · 3f9a2c1": the
// version (src/script/config.js, changed by hand), the build number (commits
// that changed the app's code, plus one while there are uncommitted changes)
// and the first 7 characters of a hash of dist/ without its stamp.
//
// Software Update (src/script/update.js) reads that line from a download. The
// public keys it accepts (__RELEASE_KEYS__, see src/shared/verify.js) are
// release-key.pub.json for dist/, and the test keys in test/keys/ for
// bundle(), which the tests and the mock sign pretend releases with. The
// signature libraries' licence notice is the file's third line.
//
// For dist/ the page is minified and comments are taken out of the
// Scriptable side; the tests and the mock use bundle() with comments and
// source maps. test/dist.test.js checks both behave the same.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const esbuild = require("esbuild");
const { strip } = require("./strip-comments");

const ROOT = path.join(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const PAGE_ENTRY = path.join(SRC_DIR, "page", "main.js");
const SCRIPT_ENTRY = path.join(SRC_DIR, "script", "main.js");
const ICON_LINE = "// icon-color: orange; icon-glyph: fire;";

// A text constant from src/script/config.js.
function configText(name) {
  const m = fs.readFileSync(path.join(SRC_DIR, "script", "config.js"), "utf8").match(new RegExp(`export const ${name} = "([^"]+)";`));
  if (!m) throw new Error(`src/script/config.js needs a line like: export const ${name} = "...";`);
  return m[1];
}
const NAME = configText("NAME");
const OUT = path.join(ROOT, "dist", `${NAME}.js`);
const INSTALLER_ENTRY = path.join(SRC_DIR, "installer", "main.js");
const INSTALLER_OUT = path.join(ROOT, "dist", `Install ${NAME}.js`);
const LICENSE_LINE = "// Includes noble-curves, noble-hashes and noble-post-quantum: MIT License, (c) Paul Miller (paulmillr.com)";
const RELEASE_KEYS = path.join(ROOT, "release-key.pub.json");
const TEST_KEYS = path.join(ROOT, "test", "keys", "release-keys.json");

// The public keys Software Update accepts: { ed25519, slhdsa } (base64).
function releaseKeys(test) {
  const k = test ? JSON.parse(fs.readFileSync(TEST_KEYS, "utf8")).public : JSON.parse(fs.readFileSync(RELEASE_KEYS, "utf8"));
  return { ed25519: k.ed25519, slhdsa: k.slhdsa };
}

// Safari 15 / iOS 15 and later: newer syntax is rewritten or refused.
const COMMON = { bundle: true, write: false, target: ["safari15"], charset: "utf8", legalComments: "none", logLevel: "silent", absWorkingDir: ROOT };

function run(options, sourcemap) {
  let r;
  try { r = esbuild.buildSync({ ...COMMON, ...options, sourcemap: sourcemap ? "external" : false, metafile: true }); }
  catch (e) { throw new Error(esbuild.formatMessagesSync(e.errors || [], { kind: "error", color: false }).join("\n") || e.message); }
  const js = r.outputFiles.find(f => f.path.endsWith(".js")), map = r.outputFiles.find(f => f.path.endsWith(".map"));
  return { code: js.text, map: map ? JSON.parse(map.text) : null, inputs: Object.keys(r.metafile.inputs) };
}

// What the build stamp's number counts: commits that changed these.
const CODE_PATHS = ["src", "scripts", "package-lock.json"];

function git(...args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}
function buildNumber() {
  try {
    const n = Number(git("rev-list", "--count", "HEAD", "--", ...CODE_PATHS));
    return n + (git("status", "--porcelain", "--", ...CODE_PATHS) ? 1 : 0);
  } catch (e) {
    // A repository with no commits yet: this is build 1.
    try { git("rev-parse", "--git-dir"); return 1; } catch (e2) { return "?"; }   // not a git checkout
  }
}
// "12 · 3f9a2c1" (see the top of this file).
function buildStamp() {
  const code = compile({ comments: false, stamp: "", keys: releaseKeys(false) }).code;
  return `${buildNumber()} · ${crypto.createHash("sha256").update(code).digest("hex").slice(0, 7)}`;
}

// { code, map, inputs, stamp, page: { code, map, inputs } }. `inputs` are
// the files used (relative to the project); maps only with
// { sourcemap: true }, and comments are left out with { comments: false }.
// It accepts releases signed with the test keys, unless { testKeys: false }.
function bundle({ sourcemap = false, comments = true, testKeys = true } = {}) {
  const stamp = buildStamp();
  return { ...compile({ sourcemap, comments, stamp, keys: releaseKeys(testKeys) }), stamp };
}

function compile({ sourcemap = false, comments = true, stamp, keys }) {
  const page = run({ entryPoints: [PAGE_ENTRY], format: "iife", outfile: "page.js", minify: !comments }, sourcemap);
  // The page's code goes inside a <script> element.
  page.code = page.code.replace(/<\/(script)/gi, "<\\/$1");
  const script = run({
    entryPoints: [SCRIPT_ENTRY], format: "esm", outfile: "script.js", loader: { ".css": "text" },
    define: { __PAGE_JS__: JSON.stringify(page.code), __BUILD__: JSON.stringify(stamp), __RELEASE_KEYS__: JSON.stringify(keys) }, banner: { js: `${ICON_LINE}\n// ${NAME} ${configText("VERSION")} · build ${stamp}\n${LICENSE_LINE}` },
  }, sourcemap);
  if (!comments) script.code = strip(script.code);
  return { ...script, page };
}

// What goes in dist/: accepts only releases signed with the owner's keys.
function build() {
  return bundle({ comments: false, testKeys: false }).code;
}

// The installer: { code, inputs }. Accepts the test keys unless { testKeys: false } (dist/).
function installer({ testKeys = true } = {}) {
  const r = run({
    entryPoints: [INSTALLER_ENTRY], format: "esm", outfile: "installer.js", minify: true,
    define: { __RELEASE_KEYS__: JSON.stringify(releaseKeys(testKeys)) },
    banner: { js: [
      "// icon-color: orange; icon-glyph: download;",
      `// Installs ${NAME}: downloads the newest release from GitHub, checks it's signed with its owner's keys, and saves it as the script "${NAME}". Run it once; after that, use Software Update in the app's Settings.`,
      LICENSE_LINE,
    ].join("\n") },
  });
  return { code: r.code, inputs: r.inputs };
}

if (require.main === module) {
  let out, inst;
  try { out = build(); inst = installer({ testKeys: false }).code; }
  catch (e) { console.error(e.message); process.exit(1); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, out);
  fs.writeFileSync(INSTALLER_OUT, inst);
  console.log(`dist/${NAME}.js: ${(out.length / 1024).toFixed(0)} KB, build ${buildStamp()}`);
}

module.exports = { NAME, bundle, build, buildStamp, installer, releaseKeys, INSTALLER_OUT, TEST_KEYS, SRC_DIR, PAGE_ENTRY, SCRIPT_ENTRY, OUT };
