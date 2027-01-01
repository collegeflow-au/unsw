// Makes public/index.html, the whole site in one file, from the text files, styles and scripts in
// src/. Needs nothing installed. Run with: npm run build (or node build.mjs)
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Script } from "node:vm";
import { readData } from "./tools/read-data.mjs";

const SOURCE = new URL("./src/", import.meta.url);
const OUTPUT = new URL("./public/", import.meta.url);
const HOME = new URL("./home/", import.meta.url);
const ICONS = new URL("./icons/", import.meta.url);

const read = (path) => readFileSync(new URL(path, SOURCE), "utf8");
// ---------- The page ----------

const inData = (value) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c") // so that nothing in the data can end the script tag
    .replace(/"[A-Z]{4}\d{4}":\{"title"/g, "\n$&"); // one course a line, for readable diffs

// Puts each style file in the place of its @import line in page.css.
const joinStyles = () =>
  read("styles/page.css").replace(/^@import "\.\/([^"]+)";$/gm, (_, file) =>
    read(`styles/${file}`).trim(),
  );

const IMPORT = /^import \{([^}]*)\} from "(\.[^"]+)";\n/gm;
const EXPORT = /^export (?=(?:async )?(?:function|const) )/gm;

// Joins the page's scripts into one, each file after the ones it uses, so that the site stays a
// single file that opens anywhere. The files share one scope, so every name at the top level of a
// file must be used only once across src/logic and src/ui.
function joinScripts(entry) {
  const joined = new Map();
  const add = (url, route) => {
    if (route.includes(url.href)) throw new Error(`${url.href} ends up using itself`);
    if (joined.has(url.href)) return;
    const source = readFileSync(url, "utf8");
    for (const [line, names, path] of source.matchAll(IMPORT)) {
      if (/\bas\b/.test(names)) throw new Error(`The build can't rename in: ${line}`);
      add(new URL(path, url), [...route, url.href]);
    }
    const script = source.replace(IMPORT, "").replace(EXPORT, "").trim();
    const leftOver = script.match(/^(?:import|export)\b.*$/m);
    if (leftOver) throw new Error(`The build can't read "${leftOver[0]}" in ${url.href}`);
    joined.set(url.href, script);
  };
  add(new URL(entry, SOURCE), []);

  const script = [...joined.values()].join("\n\n");
  if (/<\/script/i.test(script)) throw new Error("A script holds </script, which would end it");
  // Catches mistakes and names used twice. It is only read here, never run.
  new Script(`"use strict"; async () => {\n{\n${script}\n}\n}`, { filename: "the joined scripts" });
  return script;
}

function buildPage(data) {
  const parts = {
    styles: `<style>\n${joinStyles().trim()}\n</style>`,
    data: `<script type="application/json" id="chart-data">${inData(data)}\n</script>`,
    scripts: `<script type="module">\n${joinScripts("ui/main.js")}\n</script>`,
  };
  return read("page.html").replace(/<!-- build: (\w+) -->/g, (_, name) => parts[name]);
}

const { data, unreadable, unknownCodes } = readData();
const { courses, degreeData } = data;
const page = buildPage(data);
mkdirSync(OUTPUT, { recursive: true });
writeFileSync(new URL("index.html", OUTPUT), page);
// The icons for the browser's tab and a phone's home screen can't be inside the page.
cpSync(ICONS, OUTPUT, { recursive: true });

// The front page, where a visitor chooses their university, is a site of its own one level up.
const front = {
  styles: `<style>\n${[read("styles/tokens.css"), read("styles/uni-choice.css")].join("\n").trim()}\n</style>`,
  scripts: `<script type="module">\n${joinScripts("home/main.js")}\n</script>`,
};
mkdirSync(HOME, { recursive: true });
writeFileSync(
  new URL("index.html", HOME),
  read("home/page.html").replace(/<!-- build: (\w+) -->/g, (_, name) => front[name]),
);
cpSync(ICONS, HOME, { recursive: true });

console.log(
  `${Object.keys(courses).length} courses and ${Object.keys(degreeData.degrees).length} degrees`,
);
if (unknownCodes.length)
  console.log(`src/degrees/ uses codes that aren't in our data: ${unknownCodes.join(" ")}`);
if (unreadable.length)
  console.log(`These conditions need a line in src/conditions.txt:\n${unreadable.join("\n")}`);
console.log("Wrote public/index.html and home/index.html");
