// Checks the course files in src/ and that the built page matches them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const lines = (path) =>
  read(path)
    .split(/\r?\n/)
    .filter((line) => line.trim());

const courses = readdirSync(join(ROOT, "src/courses"))
  .flatMap((file) => lines(`src/courses/${file}`).map((line) => ({ file, line })))
  .map(({ file, line }) => ({ file, line, fields: line.split("|") }));

test("every course line has a code, a title and valid terms", () => {
  for (const { file, line, fields } of courses) {
    const [code, title, terms, , units] = fields;
    assert.match(code, /^[A-Z]{4}\d{4}$/, `${file}: ${line}`);
    assert.ok(title.trim(), `${file}: ${code} has no title`);
    assert.match(terms, /^S?1?2?3?$/, `${file}: ${code} has odd terms "${terms}"`);
    assert.match(units ?? "", /^\d*$/, `${file}: ${code} has odd units "${units}"`);
  }
});

test("no course is listed twice", () => {
  const codes = courses.map(({ fields }) => fields[0]);
  assert.deepEqual(
    codes.filter((code, i) => codes.indexOf(code) !== i),
    [],
  );
});

test("the data files use LF line endings", () => {
  const files = readdirSync(join(ROOT, "src"), { recursive: true, withFileTypes: true });
  for (const file of files.filter((entry) => entry.isFile())) {
    const text = readFileSync(join(file.parentPath, file.name), "utf8");
    assert.ok(!text.includes("\r"), `${file.name} has Windows line endings`);
  }
});

// Builds in a throwaway copy, so running the tests never changes public/.
test("the build reads every condition and degree, and public/index.html is up to date", () => {
  const copy = mkdtempSync(join(tmpdir(), "prerequisite-chart-"));
  try {
    for (const part of ["build.mjs", "src", "icons", "tools", "package.json"])
      cpSync(join(ROOT, part), join(copy, part), { recursive: true });
    const said = execFileSync(process.execPath, ["build.mjs"], { cwd: copy, encoding: "utf8" });
    assert.doesNotMatch(said, /need a line in|aren't in our data/, said);
    assert.ok(
      readFileSync(join(copy, "public/index.html"), "utf8") === read("public/index.html"),
      "public/index.html is out of date: run `npm run build`",
    );
    assert.ok(
      readFileSync(join(copy, "home/index.html"), "utf8") === read("home/index.html"),
      "home/index.html is out of date: run `npm run build`",
    );
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});
