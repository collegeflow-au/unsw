# Handover notes

Read this with README.md before changing anything. It covers what was decided and what is still open. How the page works is in ARCHITECTURE.md.

## Where it stands (23 December 2026)

- 2,613 courses from the 2027 UNSW Handbook, and all 173 undergraduate degrees and double degrees of UNSW Sydney that can be taken on their own, with their 174 majors, 133 honours years and 102 minors.
- A visitor chooses a degree, then up to 2 majors for each of its programs, and minors where the degree allows them. New visitors see an empty chart until they choose.
- `src/faculties/` holds the whole 2027 Handbook for undergraduates, read on 23 December 2026. The page takes from it everything that `src/courses/` and `src/degrees/` don't have. It holds 3,504 courses, 207 degrees, 352 majors and honours years, and 122 minors, with one folder for each faculty. 164 of the courses are ones that aren't in the undergraduate list but that undergraduate degrees ask for.
- `public/index.html` is the whole site. It has been live since 24 December 2026 at https://collegeflow-au.github.io/unsw/, on GitHub Pages. The public repository gets clean copies of this project, with no private history.
- The code was split into `src/logic/`, `src/ui/` and `src/styles/` on 23 December 2026, without moving anything on the chart.

## Design decisions to keep

- Broad Level 1, 2 and 3 columns, with room for several sub-columns in each. Not three strict lists.
- myPlan icons: green tick completed, orange clock taking now, orange calendar planned, empty red box still to do, red number for units needed first, red ! for another condition.
- UNSW yellow #FFDC00, black #181716 and white. Outfit stands in for UNSW's Clancy font. No logo.
- Alternatives are listed inside an "Any 1 of" box, not drawn as many dashed arrows.
- Arrows are smooth curves that don't run behind boxes. A big group travels as one trunk and splits near its targets. A later batch continues from the first split.
- Dotted arrows show only when you point at or click a course, and are plain direct curves. "Planned courses" shows those between marked courses, and a course's own chain shows all of its. There is no button to show every one: "All alternative arrows" was removed on 24 December 2026.
- "Planned courses" fades every course except the marked ones (planned, taking now and completed), and shows all the arrows between them, dotted ones included. A list box stays bright when it links two marked courses. Nothing moves. Clicking a course shows that course's own arrows until it is closed.
- The buttons under the chart are one row on every screen. When they don't fit, the row scrolls sideways without a visible scrollbar, and fades out at an end that has more. A mouse wheel over the row scrolls it, and when they all fit it zooms the chart as usual.
- On a phone the row has "Key" first, then "All connected courses", "Honours year", "Planned courses", "Copy my plan" with its "i", "Reset boxes" and "Dark mode". Zooming is by pinching. The zoom buttons and "Copy Mermaid code" are only on wider screens.
- "Copy my plan" copies a link with the degree, majors, minors, marks and display settings in it. Opening the link brings the plan in, and asks first if that browser already has a different one. Boxes that were moved are left out, to keep the link short. The "i" on the right of the button opens a bubble that says how it works, and that anyone with the link can see the plan.
- Degrees are chosen in a search box, by name or by number. The chosen one shows in the box with its number and a ×. Clicking the × keeps the chart until another degree is chosen.
- Majors are chosen the same way: each half of the degree has its own search box, and the chosen ones line up beside "Economics majors:" with a × each. This × takes the major off at once. There are no counts such as "0 of 2".
- An honours year has its own search box after the majors. A major brings the honours year of the same name, and takes it away again, unless another was chosen.
- When the chosen majors come to more UOC than the degree, or need two courses that give no credit together, the side panel says so. They can still be chosen.
- The degree's own compulsory courses always show with the majors'.
- The side panel starts with the degree and the progress bar. What the bar counts shows below it when the "i" is clicked.
- A yellow button after myPlan's, three lines and an arrow, hides the side panel and brings it back. It is at the chart's right edge, level with the headings, and the page remembers the choice. While the panel is hidden, clicking a course opens it until the course is let go. A phone doesn't have the button: its panel has "Close", and "Key" opens it.
- What each part asks for is set out like the Handbook's "Double Degree Structure": programs, majors and lists that fold inside each other.
- The majors row scrolls without a visible scrollbar.
- The chart shows only what the degree and majors list, until "All connected courses" is on.
- Minors have their own search box after the majors. The list, and the side panel, show every minor that can be added, the least extra study first, with what each adds and how much can count twice.
- Each choice in a minor is one box of options, not a course for every option. Clicking an option puts it on the chart as a planned course, and clicking it again takes it off.
- What is on the chart only for a minor has a red outline, in the to-do red: thin on a course, heavier and dashed on a box of options. A marked course shows its mark's colour instead.
- A minor never changes what the degree and majors ask for, except where the Handbook says so (Business Analytics with Information Systems).
- UNSW's rules for double majors and double degrees show as tags on courses, and in the side panel.
- Every course that UNSW lets stand in for another has an "In place of" tag, not only the one the major asks for. Where the replaced course is a prerequisite, its stand-ins join the "Any 1 of" box. One that the later course's own page doesn't list says "(ask)" there, because the Handbook doesn't say it opens that course. It isn't added where a course you have to take opens it already.

- The logo is "CF" with a gleam: the C runs into the top of the F, and the F's tail is a down arrow. It is cream on lilac as the icon for tabs and phone home screens, and lilac in the top left of the first-visit page. The files are in `icons/`.
- The front page (collegeflow-au.github.io) is where a first-time visitor chooses their university, and UNSW's chart is at /unsw/. Only UNSW can be chosen; Macquarie and the University of Sydney say "Coming soon", and no logos are used. Someone with anything saved, or opening a plan's link, isn't asked. Someone going straight to /unsw/ isn't asked. The "UNSW" link beside the title goes back to the front page.

## Known limits

- Dragged boxes are remembered separately for each combination of degree, majors and buttons, so a box moved on one chart isn't moved on another.
- What is saved stays in one browser on one device, until it is taken to another with "Copy my plan". The two don't stay in step after that.
- A plan's link starts with a version number. Links live on in people's messages, so when what a link holds has to change, give the new form a new number and go on reading the old one. Courses that a later Handbook no longer has are left out when a link is opened, and named.
- "Planned courses" only shows marked courses that are on the chart. One marked from the search, and not in the degree or majors, isn't added.
- Courses that exclude each other aren't drawn. They only count when working out how a minor fits.
- "All connected courses" shows every course that leads into a listed one, but "Counts towards entry to" in a course's details only knows the 2,613 courses on the page.
- Left out: UNSW Canberra, UNSW Bengaluru, UNSW College, preparation programs, Science International (7012), and four programs that exist only as half of a double degree. `src/degrees/left-out.txt` says why for each. The Italian and Indonesian minors are left out because their courses are taken at the University of Sydney.
- Two minors that degrees list, MGMTA2 and TABLA2, have no 2027 page. The Statistics minor's Level 5 courses are left out.
- How far majors go over a degree's UOC is the page's own working, with the fewest courses that could do. Many pairs of science majors go over.
- How a minor fits is the page's own working. It doesn't know which terms courses run in, and it checks only whether a compulsory course's prerequisites are somewhere in the degree or the minor.
- Financial Economics (ECONJ1) had no 2027 Handbook page, so it is left out.
- Some Handbook entries mix "and" and "or" without brackets. PHYS2111 is read as one physics course and one maths course.

## What the Handbook leaves unclear

These come from `src/faculties/`. Everything else the scripts couldn't read was read by hand and is written down in `tools/handbook/readings/`.

- 49 codes are still listed by a degree or major but have no 2027 page. One is a degree: 3132. The rest are courses, and `to-check.txt` in each faculty's folder says where each one is listed.
- Compulsory units with no course for them: 12 UOC in 3182 and 4405, 36 in 4418, 48 in 4056, 6 in the major ENGGC1, and one of the two choices in 4523. Four Law courses that 4701 makes compulsory (LAWS1060, LAWS1085, LAWS2337 and LAWS2395) have no page.
- DDES4200 asks for an "Honours Co-requisite" and doesn't say which course.
- MUSC2001 says "See constraints, below" and lists none.
- A list of courses with only commas between them is read as all of them.

## Readings of the Handbook to confirm with UNSW

- Double degrees with a science half say it can have "up to 2 minors", but don't list any. The page offers the ones listed for science degrees on their own, with a warning.
- Minors outside economics are for the Economics degree "as a standalone program". In Economics / Science and Economics / Advanced Science they are offered under a separate heading, with a warning.
- The Marketing and Taxation minors ask for COMM1100 and COMM1150 even in degrees where ECON1101 and ECON1102 rule them out. The same majors allow a replacement, but the minors' pages don't say so.
- Business Analytics and Information Systems can't both use INFS1603 and COMM2822. The page keeps INFS1603, and adds an elective in Business Analytics.
- Laws inside a double degree (4701) asks for 96 UOC of core courses but lists 78. LAWS1075, LAWS1150 and LAWS2385 are core in Law (Honours) and may be the other 18. The page says to ask.
- The honours year in Australian Indigenous Studies (ATSIAH) asks for 30 UOC of thesis courses and lists 18.
- Engineering / Science (3767) and Engineering / Advanced Science (3762) leave many course swaps to UNSW, so some pairs of majors come to as much as 24 UOC too many. The page says so.
- A degree in Arts counts its major, minor and electives as separate UOC, but doesn't say how many courses a major and a minor can share. The page shows every course that is in both, and says to ask.
- A second minor needs 18 UOC that no other major or minor uses. That comes from UNSW's Program Design Procedure, not the Handbook.
- In Actuarial Studies / Advanced Mathematics, MATH2901 and MATH2931 may replace ACTL2131. The page says so in words and keeps ACTL2131 on the chart.
- The Environmental Chemistry major lists CHEM3901 as compulsory, and it has no 2027 page. The page says so.
- Two economics majors can share only two courses, which takes Economics / Advanced Science with Physics about 6 UOC over 240 before any minor.
- Commerce asks a minor for 18 UOC at Level 2 and 3, yet lists Information Systems, which has 12.

## Refreshing the data

- `README.md` says how to read the whole Handbook again for another year.
- Each Handbook course page holds its data in a `__NEXT_DATA__` script tag, under `pageContent`: `enrolment_rules`, `offering_detail.offering_terms`, `credit_points`, `exclusion` and `eqivalents` (spelled that way). The last two make `src/degrees/exclusions.txt`. `/sitemap.xml` leads to the full course list.
- The Handbook started refusing requests after about 260 quick ones. One every 2 seconds worked.

## Ideas not done

- A domain of its own.
- Save a plan to a file.
- Sync marks between devices, which needs accounts and a database.
