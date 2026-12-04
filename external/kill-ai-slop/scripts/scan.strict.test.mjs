// Tests for the local --strict gate (design_dna addition, 2026-12-03; see
// ../PROVENANCE.md). Kept apart from the upstream scan.test.mjs so a re-vendor
// can diff that file cleanly.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(here, "scan.mjs");
const policyPath = join(here, "..", "strict-policy.json");

// Warning-class only: an atmospheric gradient (06) and a section marker (30).
const WARN_ONLY = `<div style="background: radial-gradient(red, blue)">"01"</div>\n`;
// One error-class hit: a dead primary action (d04) on line 2.
const WITH_ERROR = `<main>\n  <a class="cta" href="#">Get my offer</a>\n</main>\n`;

function withProject(files, run) {
  const dir = mkdtempSync(join(tmpdir(), "kill-ai-slop-strict-"));
  try {
    for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const scan = (root, ...args) =>
  spawnSync(process.execPath, [scriptPath, root, "--no-color", ...args], { encoding: "utf8" });

const json = (result) => JSON.parse(result.stdout);

test("non-strict exits 0 even with error-class hits (backward compatible)", () => {
  withProject({ "index.html": WARN_ONLY + WITH_ERROR }, (dir) => {
    const human = scan(dir);
    assert.equal(human.status, 0, human.stderr);
    assert.match(human.stdout, /slop d04/);
    const machine = scan(dir, "--json");
    assert.equal(machine.status, 0, machine.stderr);
    const report = json(machine);
    assert.equal(report.strict, false);
    assert.equal(report.failOn, null);
    assert.equal(report.passed, true);
    assert.equal(report.summary.errors, 1);
  });
});

test("--strict exits 0 when only warning-class hits remain", () => {
  withProject({ "index.html": WARN_ONLY }, (dir) => {
    const result = scan(dir, "--strict");
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /warn {2}06/);
    assert.match(result.stdout, /passed — 0 errors, 2 warnings/);
  });
});

test("--strict exits 1 on an error-class hit, with file:line:col, excerpt and fix", () => {
  withProject({ "index.html": WITH_ERROR }, (dir) => {
    const result = scan(dir, "--strict");
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /error d04 dead link/);
    assert.match(result.stdout, /→ link to a real destination/);
    assert.match(result.stdout, /index\.html:2:\d+ {2}<a class="cta" href="#">Get my offer<\/a>/);
    assert.match(result.stdout, /FAILED — 1 errors, 0 warnings/);
  });
});

test("deslop-ignore still suppresses error-class hits under --strict", () => {
  const sameLine = `<a class="cta" href="#">Go</a> <!-- deslop-ignore d04 -->\n`;
  const nextLine = `<!-- deslop-ignore-next-line d04 -->\n<a href="#">Go</a>\n`;
  const wholeFile = `<!-- deslop-ignore-file d04 -->\n<a href="#">Go</a>\n`;
  const otherId = `<!-- deslop-ignore-next-line 06 -->\n<a href="#">Go</a>\n`;
  for (const body of [sameLine, nextLine, wholeFile]) {
    withProject({ "index.html": body }, (dir) => {
      const result = scan(dir, "--strict", "--json");
      assert.equal(result.status, 0, result.stdout);
      assert.equal(json(result).summary.errors, 0);
    });
  }
  withProject({ "index.html": otherId }, (dir) => {
    assert.equal(scan(dir, "--strict").status, 1, "a directive for another id must not hide d04");
  });
});

test("--json carries severity per finding and per hit, and a summary", () => {
  withProject({ "index.html": WARN_ONLY + WITH_ERROR }, (dir) => {
    const result = scan(dir, "--strict", "--json");
    assert.equal(result.status, 1, result.stderr);
    const report = json(result);
    assert.deepEqual(report.summary, { errors: 1, warnings: 2 });
    assert.equal(report.strict, true);
    assert.equal(report.failOn, "error");
    assert.equal(report.passed, false);
    for (const finding of report.findings) {
      assert.ok(["error", "warning"].includes(finding.severity));
      for (const hit of finding.hits) {
        assert.equal(hit.severity, finding.severity);
        assert.equal(hit.id, finding.id);
        assert.ok(hit.fix && hit.file && hit.line > 0 && hit.column > 0 && hit.match, JSON.stringify(hit));
      }
    }
    const dead = report.findings.find((f) => f.id === "d04");
    assert.equal(dead.severity, "error");
    assert.equal(dead.hits[0].line, 3);
    assert.equal(dead.hits[0].match, `href="#"`);
    assert.equal(report.findings.find((f) => f.id === "06").severity, "warning");
  });
});

test("the match excerpt is reported when it sits past the 100-char line excerpt", () => {
  const long = `<p>${"x".repeat(140)}</p><a href="#">late</a>\n`;
  withProject({ "index.html": long }, (dir) => {
    const result = scan(dir, "--strict");
    assert.equal(result.status, 1);
    assert.match(result.stdout, /match: href="#"/);
  });
});

test("--strict-warnings and --fail-on=warning fail on warnings too", () => {
  withProject({ "index.html": WARN_ONLY }, (dir) => {
    assert.equal(scan(dir, "--strict-warnings").status, 1);
    assert.equal(scan(dir, "--fail-on=warning").status, 1);
    assert.equal(scan(dir, "--fail-on=error").status, 0);
    assert.equal(json(scan(dir, "--strict-warnings", "--json")).failOn, "warning");
  });
  withProject({ "index.html": "<p>clean</p>\n" }, (dir) => {
    assert.equal(scan(dir, "--strict-warnings").status, 0);
  });
  withProject({ "index.html": WARN_ONLY }, (dir) => {
    const bad = scan(dir, "--fail-on=sometimes");
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /--fail-on must be/);
  });
});

test("--policy overrides the shipped policy; a strict run without a policy refuses", () => {
  withProject({ "index.html": WARN_ONLY }, (dir) => {
    const custom = join(dir, "policy.json");
    writeFileSync(custom, JSON.stringify({ default: "warning", tells: { "06": { severity: "error" } } }));
    assert.equal(scan(dir, "--strict", `--policy=${custom}`).status, 1);

    const broken = join(dir, "broken.json");
    writeFileSync(broken, JSON.stringify({ tells: { "06": { severity: "fatal" } } }));
    const bad = scan(dir, "--strict", `--policy=${broken}`);
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /Could not load strict policy/);

    const missing = scan(dir, "--strict", `--policy=${join(dir, "nope.json")}`);
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /Could not load strict policy/);
  });
});

test("the shipped policy classifies every core tell; only objective defects are errors", () => {
  const policy = JSON.parse(readFileSync(policyPath, "utf8"));
  const source = readFileSync(scriptPath, "utf8");
  const ids = [...source.matchAll(/\{ id: "([\w-]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 39); // 35 upstream tells + d01–d04
  for (const id of ids) {
    const entry = policy.tells[id];
    assert.ok(entry, `tell ${id} is missing from strict-policy.json`);
    assert.ok(["error", "warning"].includes(entry.severity));
    assert.ok(entry.reason && entry.reason.length > 10, `tell ${id} needs a reason`);
  }
  const errors = Object.entries(policy.tells).filter(([, e]) => e.severity === "error").map(([id]) => id);
  assert.deepEqual(errors.sort(), ["d01", "d02", "d03", "d04"]);
  for (const houseConflict of ["07", "30", "34"]) {
    assert.equal(policy.tells[houseConflict].severity, "warning");
    assert.match(policy.tells[houseConflict].reason, /HOUSE CONFLICT/);
  }
  assert.equal(policy.default, "warning");
});

test("defect tells catch the real thing and skip the known look-alikes", () => {
  const real =
    `<p>Lorem ipsum dolor sit amet</p>\n` +
    `<h1>[Insert headline here]</h1>\n` +
    `<p>Price TODO: confirm</p>\n` +
    `<img alt="FIXME" src="a.jpg">\n` +
    `<a href="javascript:void(0)">x</a>\n` +
    `<a href="">y</a>\n`;
  const lookAlikes =
    `<a href="#main">Skip to content</a>\n` +
    `<a href="/account">[Your account](docs)</a>\n` +
    `<!-- TODO: wire the form -->\n`;
  withProject({ "real.html": real, "fine.html": lookAlikes,
                "fine.css": `a[href="#"] { color: red; }\n`,
                "fine.js": `const n = list[add + 1]; // TODO refactor\nif (a > b) { /* FIXME */ }\n`,
                "notes.md": `TODO: lorem ipsum, [Insert X], href="#"\n` }, (dir) => {
    const report = json(scan(dir, "--json", "--only=d01,d02,d03,d04"));
    const files = new Set(report.findings.flatMap((f) => f.hits.map((h) => h.file)));
    assert.deepEqual([...files], ["real.html"]);
    assert.deepEqual(report.findings.map((f) => [f.id, f.hits.length]),
      [["d01", 1], ["d02", 1], ["d03", 2], ["d04", 2]]);
  });
});
