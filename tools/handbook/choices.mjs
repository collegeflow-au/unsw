// How many majors or minors a degree lets you choose, from the sentence above the list.

const RANGES = [
  // "Students may also opt to complete either a second major OR up to 2 minors."
  [/\bat least one\b.+\bopt to complete either a second major\b/i, [1, 2]],
  [/\bmust (?:complete|choose|select) (?:exactly |only )?one\b/i, [1, 1]],
  [/\bmust complete the (?:below )?(?:specialisation|major)\b/i, [1, 1]],
  [/\bdefault specialisation\b/i, [1, 1]],
  [/\bmust complete two\b/i, [2, 2]],
  [/\bmaximum of one\b|\bmay complete one\b/i, [0, 1]],
  [/\bone or two optional\b|\bup to two\b|\bmaximum of two\b/i, [0, 2]],
  [
    /\b(?:may|can)\b.+\b(?:complete|complete an|take) (?:an optional|one of the (?:following|below|minors below|complementary)|a) ?(?:minors?|majors?)\b/i,
    [0, 1],
  ],
  [
    /\bto complete (?:one of the|a minor|an optional minor|an additional minor|an additional specialisation)\b/i,
    [0, 1],
  ],
];

// Gives { least, most }, or null when the sentence isn't one of the forms above. `readings` are the
// sentences that a person has read (see readings.mjs).
export function readRange(words, readings) {
  const read = readings.get(words)?.match(/^(\d)-(\d)/);
  if (read) return { least: Number(read[1]), most: Number(read[2]) };
  const [, range] = RANGES.find(([pattern]) => pattern.test(words)) ?? [];
  return range ? { least: range[0], most: range[1] } : null;
}
