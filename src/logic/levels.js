// The levels courses are drawn in, one broad column each.

export const LEVEL_NAMES = {
  1: "Level 1",
  2: "Level 2",
  3: "Level 3",
  4: "Level 4 and honours",
};
export const HONOURS_LEVEL = 4;

// The first digit of the number: ECON2101 is Level 2. Anything past 4 counts as 4.
export const levelOf = (code) => Math.max(1, Math.min(HONOURS_LEVEL, Number(code[4])));
