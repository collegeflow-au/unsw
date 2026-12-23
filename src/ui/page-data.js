// The course and degree data that build.mjs puts in the page.
import { createCatalogue } from "../logic/catalogue.js";
import { byId } from "./dom.js";

const data = JSON.parse(byId("chart-data").textContent);

export const catalogue = createCatalogue(data);
export const { degreeData } = data; // { degrees, programs, majors, rules }
