// The script that finds how many units a course is worth when it runs over several terms.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readTotalUnits, readTotalsElsewhere } from "../tools/handbook/several-terms.mjs";

test("the units of all the terms together, as the course's overview says them", () => {
  const overviews = [
    ["ARTS4268", 6, "You will enrol in 6 UOC in each of two successive terms with one grade.", 12],
    ["DART4301", 12, "Taken across three terms for a total of 36 UOC, this is a thesis.", 36],
    ["MFAC4999", 8, "This is a multi-term course run over 3-terms for a total UOC of 24.", 24],
    ["MATS4100", 6, "Note: this course is 18 UOC in total: 6 UOC per term over three terms.", 18],
    ["VISN4016", 16, "It requires enrolment each term, for 3 terms (16UOC each term).", 48],
    ["CHEM4508", 8, "Students are enrolled in the course over six terms (6 x 8 UoC).", 48],
    ["HLTH4010", 12, "It is part of a multi-term course group (HLTH4009 + 3 x HLTH4010).", 36],
    ["AVIA4003", 16, "Students will need to enrol in AVIA4003 over 3 Terms.", 48],
  ];
  for (const [code, units, sentence, total] of overviews)
    assert.equal(readTotalUnits({ code, units }, [sentence]), total, sentence);
});

test("a course that takes one term, or a sentence about another course, gives nothing", () => {
  const overviews = [
    [
      "CHEM4516",
      16,
      "To study part-time, students should enrol in CHEM4508 over six terms (6 x 8).",
    ],
    ["AVIA3299", 6, "Enrolment pattern = AVIA3199, over 2 terms; total of 12 UOC."],
    ["CHEM4501", 6, "Over the course of 3 terms, 48 UoC are taken and this is 6 UoC of research."],
  ];
  for (const [code, units, sentence] of overviews)
    assert.equal(readTotalUnits({ code, units }, [sentence]), undefined, sentence);
});

test("a degree's page can say it for a course", () => {
  const words =
    "Students enrol in FINS3202 Industry Placement 2 in two terms for a total of 12 units of credit, and FINS3303 Industry Placement 3 in two terms for a total of 12 UOC.";
  assert.deepEqual(readTotalsElsewhere(words), [
    ["FINS3202", 12],
    ["FINS3303", 12],
  ]);
});
