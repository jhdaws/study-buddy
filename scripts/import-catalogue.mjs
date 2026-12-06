// Regenerates data/departments.json and data/courses.json from Vanderbilt's
// public course catalogue (S9, #115). Run with `npm run catalogue:import`,
// then `npm run db:seed` to rebuild supabase/seed.sql from the result.
//
//   npm run catalogue:import                    # fetch the catalogue API
//   npm run catalogue:import -- ./courses.json  # or read a saved copy of it
//
// The saved-copy form exists because the API is not reachable from every
// machine (CI runners and sandboxed agents among them). Save the API URL
// below from a browser and pass the file.
//
// Every department in the catalogue becomes a row of the closed department
// list: after *_s9_closed_departments.sql, the database refuses any other
// code. Every course becomes a row with its official title. A course number
// the app cannot hold (anything but four digits and an optional letter) is
// skipped and counted, never guessed at.
//
// Plain Node, no dependencies. Writes the two files only; never touches a
// database. Deterministic: same input, same bytes out (sorted by code unit,
// no timestamps except the `read` date passed in or today's).

import { readFileSync, writeFileSync } from "node:fs";

export const CATALOGUE_URL =
  "https://vanderbilt.kuali.co/api/v1/catalog/courses/69861616dc1d2450f8837f3a";
const CATALOGUE_NAME = "Vanderbilt Undergraduate Catalog 2026-27";

const root = new URL("../", import.meta.url);

// The app's normal form (validation.ts, normalize_department_code in SQL):
// uppercase letters and digits only. `CAL-NYC` becomes `CALNYC`.
const normalise = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
const CATALOG_NUMBER = /^[0-9]{4}[A-Z]?$/;
// Titles are verbatim apart from whitespace: the API has trailing spaces and
// a stray tab on a few.
const tidy = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

// The only edits to the catalogue's own words. Keep this list short and
// say why for each.
const TITLE_CORRECTIONS = {
  // The catalogue writes "Module1"; Modules 2 and 3 have the space.
  "ES 1401": (title) => title.replace(/Module1\b/, "Module 1"),
};

const byCodeUnits = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function fail(message) {
  console.error(`import-catalogue: ${message}`);
  process.exit(1);
}

/** Turns the API's course array into the two lists data/ holds. */
export function fromCatalogue(entries) {
  if (!Array.isArray(entries)) fail("expected the API's JSON array of courses");

  const departments = new Map();
  const courses = new Map();
  let skipped = 0;
  let duplicates = 0;

  for (const entry of entries) {
    const subject = entry?.subjectCode;
    const id = typeof entry?.__catalogCourseId === "string" ? entry.__catalogCourseId : "";
    if (!subject || typeof subject.name !== "string" || !id.startsWith(subject.name)) {
      skipped += 1;
      continue;
    }
    const code = normalise(subject.name);
    const number = normalise(id.slice(subject.name.length));
    if (code === "" || !CATALOG_NUMBER.test(number)) {
      skipped += 1;
      continue;
    }

    const name = tidy(subject.description);
    if (!departments.has(code) || (!departments.get(code) && name)) {
      departments.set(code, name || null);
    }

    const key = `${code} ${number}`;
    let title = tidy(entry.title) || null;
    if (title && TITLE_CORRECTIONS[key]) title = TITLE_CORRECTIONS[key](title);
    if (courses.has(key)) {
      // The same course listed twice: keep the first title the API gives.
      duplicates += 1;
      continue;
    }
    courses.set(key, { department_code: code, number, ...(title ? { title } : {}) });
  }

  return {
    departments: [...departments]
      .sort(([a], [b]) => byCodeUnits(a, b))
      .map(([code, name]) => (name ? { code, name } : { code })),
    courses: [...courses.values()].sort(
      (a, b) =>
        byCodeUnits(a.department_code, b.department_code) || byCodeUnits(a.number, b.number),
    ),
    skipped,
    duplicates,
  };
}

async function main() {
  const source = process.argv[2];
  let entries;
  if (source) {
    try {
      entries = JSON.parse(readFileSync(source, "utf8"));
    } catch (error) {
      fail(`could not read ${source}: ${error.message}`);
    }
  } else {
    const response = await fetch(CATALOGUE_URL, { headers: { accept: "application/json" } });
    if (!response.ok) fail(`the catalogue API answered HTTP ${response.status}`);
    entries = await response.json();
  }

  const { departments, courses, skipped, duplicates } = fromCatalogue(entries);
  const read = new Date().toISOString().slice(0, 10);
  const origin = `${CATALOGUE_NAME}, via the catalog's public course API (${CATALOGUE_URL}), read ${read} by scripts/import-catalogue.mjs.`;

  const write = (path, value) =>
    writeFileSync(new URL(path, root), `${JSON.stringify(value, null, 2)}\n`);

  write("data/departments.json", {
    source: `${origin} Every subject in the catalogue: codes normalised to letters and digits (CAL-NYC is CALNYC), names are the catalog's subject descriptions. This is the closed department list (#115): the database refuses any other code. Regenerate with \`npm run catalogue:import\`, then \`npm run db:seed\`; do not edit by hand.`,
    departments,
  });
  write("data/courses.json", {
    source: `${origin} Every course whose number is four digits and an optional letter; titles verbatim except whitespace and the corrections listed in the script. Courses not in the catalogue (special topics, graduate sections) are still created on first use, under a catalogue department and without a title. Regenerate with \`npm run catalogue:import\`, then \`npm run db:seed\`; do not edit by hand.`,
    courses,
  });

  console.log(
    `import-catalogue: ${departments.length} departments, ${courses.length} courses` +
      ` (${skipped} entries skipped, ${duplicates} duplicates dropped)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
