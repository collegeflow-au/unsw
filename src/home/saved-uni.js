// The university a visitor chose. The front page and the charts share one web address, so they share
// what the browser keeps: anything saved by a chart also shows that the visitor has been before.
const UNI_NAME = "prereq-uni";
const CHART_NAMES = ["prereq-marks", "prereq-view", "prereq-moves", "prereq-look"];

// True when storage is blocked: the front page then asks every time, as it can't remember.
export function isNewVisitor() {
  try {
    return [UNI_NAME, ...CHART_NAMES].every((name) => localStorage.getItem(name) === null);
  } catch {
    return true;
  }
}

export function saveUni(chosen) {
  try {
    localStorage.setItem(UNI_NAME, chosen);
  } catch {
    // Storage is blocked: the page asks again next time.
  }
}
