// Holds the values taken from UNSW (STYLE.md) in place, so the look can't drift by accident.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FROM_UNSW = {
  "--colour-yellow": "#ffdc00",
  "--colour-black": "#181716",
  "--colour-link": "light-dark(#3f61c4, #8ea8ff)",
  "--colour-done": "#19c895",
  "--colour-planned": "#e7672a",
  "--colour-to-do": "#f23d3d",
  "--colour-planned-bar": "#fdb838",
  "--colour-remaining": "light-dark(#e8eaee, #3a3734)",
  "--font-heading": "Clancy, Outfit, Arial, sans-serif",
  "--font-body": "Roboto, Arial, sans-serif",
};

test("the values taken from UNSW are the ones in STYLE.md", () => {
  const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  for (const [name, value] of Object.entries(FROM_UNSW))
    assert.equal(css.match(new RegExp(`${name}: ([^;]+);`))?.[1], value, name);
});
