// Which folder of src/faculties/ each owner in the Handbook goes to.

const FOLDERS = {
  "UNSW Business School": "business",
  "Faculty of Science": "science",
  "Faculty of Engineering": "engineering",
  "Faculty of Medicine and Health": "medicine-and-health",
  "Faculty of Arts, Design and Architecture": "arts-design-and-architecture",
  "Faculty of Law and Justice": "law-and-justice",
  "UNSW Canberra": "canberra",
  "UNSW College": "college",
  "DVC (Academic) Board of Studies": "board-of-studies",
};

export function folderOf(faculty) {
  const folder = FOLDERS[faculty];
  if (!folder) throw new Error(`Add a folder for "${faculty}" to tools/handbook/faculties.mjs`);
  return folder;
}
