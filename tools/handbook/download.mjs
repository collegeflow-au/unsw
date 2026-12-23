// Downloads every undergraduate page of one year's UNSW Handbook, one file per course, degree,
// major or minor, and the postgraduate courses that undergraduate degrees list. Pages already saved
// are skipped, so it can be stopped and started again.
//
//   node tools/handbook/download.mjs 2027 handbook-pages
//
// It asks for one page every 2 seconds, because the Handbook refuses faster readers. When refused it
// waits, and it stops by itself if that doesn't help.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const SITE = "https://www.handbook.unsw.edu.au";
const KINDS = ["programs", "specialisations", "courses"];
const PAUSE = 2_000;
const TIMEOUT = 60_000;
const WAITS_WHEN_REFUSED = [60_000, 300_000, 900_000];
const PROGRESS_EVERY = 50;

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

let nextRequestAt = 0;

// The page's text, or null if there is no such page.
async function requestPage(address) {
  for (const wait of [...WAITS_WHEN_REFUSED, null]) {
    await sleep(Math.max(0, nextRequestAt - Date.now()));
    nextRequestAt = Date.now() + PAUSE;
    let problem;
    try {
      const response = await fetch(address, { signal: AbortSignal.timeout(TIMEOUT) });
      if (response.ok) return await response.text();
      if (response.status === 404) return null;
      problem = `answered ${response.status}`;
    } catch (error) {
      problem = error.cause?.message ?? error.message;
    }
    if (wait === null) throw new Error(`Stopped: ${address} ${problem}. Run it again later.`);
    console.log(`${address} ${problem}. Waiting ${wait / 60_000} min.`);
    await sleep(wait);
  }
  return null;
}

const lastPart = (address) => address.split("/").at(-1);
const addressesIn = (sitemap) => [...sitemap.matchAll(/<loc>([^<]+)/g)].map((match) => match[1]);

// { courses: ["ACCT2101", ...], programs: [...], specialisations: [...], everListed: [...] }. The
// last holds the courses of every year, to tell old codes from slips.
async function listPages(year) {
  const addresses = new Set();
  for (const part of addressesIn(await requestPage(`${SITE}/sitemap.xml`)))
    for (const address of addressesIn(await requestPage(part))) addresses.add(address);
  const codesUnder = (pattern) =>
    [...new Set([...addresses].filter((address) => pattern.test(address)).map(lastPart))].sort();
  return {
    ...Object.fromEntries(
      KINDS.map((kind) => [kind, codesUnder(new RegExp(`/undergraduate/${kind}/${year}/`))]),
    ),
    everListed: codesUnder(/graduate\/courses\//),
  };
}

// Each page carries everything it shows, as data, in one script tag.
function readPageData(html) {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const content = match && JSON.parse(match[1]).props.pageProps.pageContent;
  return content?.title ? content : null;
}

// Written under another name first, so that stopping halfway never leaves half a file.
function save(path, value) {
  writeFileSync(`${path}.part`, JSON.stringify(value));
  renameSync(`${path}.part`, path);
}

// Course codes that the saved degrees, majors and minors list.
function findListedCourses(folder) {
  const codes = new Set();
  for (const kind of ["programs", "specialisations"])
    for (const file of readdirSync(join(folder, kind)))
      for (const [, code] of readFileSync(join(folder, kind, file), "utf8").matchAll(
        /"academic_item_code":"([A-Z]{4}\d{4})"/g,
      ))
        codes.add(code);
  return codes;
}

async function downloadAll(year, folder) {
  for (const kind of KINDS) mkdirSync(join(folder, kind), { recursive: true });
  const listPath = join(folder, "pages.json");
  if (!existsSync(listPath)) save(listPath, await listPages(year));
  const list = JSON.parse(readFileSync(listPath, "utf8"));

  async function download(kind, level, codes) {
    const missing = [];
    const wanted = codes.filter((code) => !existsSync(join(folder, kind, `${code}.json`)));
    console.log(`${level} ${kind}: ${codes.length} listed, ${wanted.length} to download`);
    for (const [index, code] of wanted.entries()) {
      const html = await requestPage(`${SITE}/${level}/${kind}/${year}/${code}`);
      const content = html && readPageData(html);
      if (content) save(join(folder, kind, `${code}.json`), content);
      else missing.push(code);
      if ((index + 1) % PROGRESS_EVERY === 0) console.log(`${kind}: ${index + 1} done`);
    }
    return missing;
  }
  const missing = [];
  for (const kind of KINDS) missing.push(...(await download(kind, "undergraduate", list[kind])));
  // Courses that a degree lists but the sitemap has only for postgraduates, or not at all.
  const others = [...findListedCourses(folder)].filter((code) => !list.courses.includes(code));
  const notPostgraduate = await download("courses", "postgraduate", others.sort());
  missing.push(...(await download("courses", "undergraduate", notPostgraduate)));
  save(join(folder, "missing.json"), missing);
  console.log(`Finished. ${missing.length} pages don't exist: ${missing.join(" ")}`);
}

const [year, folder] = process.argv.slice(2);
if (!/^\d{4}$/.test(year ?? "") || !folder) {
  console.error("Use: node tools/handbook/download.mjs <year> <folder>");
  process.exit(1);
}
await downloadAll(year, folder);
