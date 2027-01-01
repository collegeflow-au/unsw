// The front page of CollegeFlow, where a first-time visitor chooses their university. Someone who has
// been before goes straight on, unless they came to change it (the address then ends in ?choose).
import { isNewVisitor, saveUni } from "./saved-uni.js";

const CHART = "unsw/";
const isChoosing = new URLSearchParams(location.search).has("choose");
// A plan's link that ends up here is passed on to the chart, which reads it.
const hasPlan = location.hash.startsWith("#plan=");

if (hasPlan || (!isChoosing && !isNewVisitor())) location.replace(CHART + location.hash);

document.getElementById("uni-unsw").addEventListener("click", () => {
  saveUni("unsw");
  location.assign(CHART);
});
