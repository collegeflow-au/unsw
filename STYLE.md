# Styling reference

The page follows UNSW's look without posing as an official page. This says where each value in
`src/styles/tokens.css` comes from. Read on 23 December 2026.

## Sources, in order

1. **myPlan glossary for UNSW students (2026)**, a UNSW PDF. It decides the icons, the progress bar
   and the wording ("Prerequisites", "Additional prerequisites", "Review prereqs").
2. **unsw.edu.au**, the home page. It decides the general colours and type.
3. **The UNSW Handbook**, a 2027 course page. It decides how dense course information can be.

The PDF belongs to UNSW, so it isn't kept in this repository.

## What they use, and what we use

| Thing                      | UNSW                                               | Here                                     |
| -------------------------- | -------------------------------------------------- | ---------------------------------------- |
| Yellow                     | `#FFDC00` in all three                             | Same                                     |
| Black for text and panels  | `#181716` on unsw.edu.au                           | Same                                     |
| Links                      | `#3F61C4` on unsw.edu.au                           | Same                                     |
| Completed                  | `#19C895`, white tick                              | Same                                     |
| Taking now, planned        | `#E7672A`, white clock or calendar                 | Same                                     |
| Progress bar               | `#19C895`, `#FDB838`, `#E8EAEE`                    | Same                                     |
| Still to do                | `#F23D3D` outline on white                         | Same                                     |
| Headings                   | Clancy, bold                                       | Outfit, since Clancy is UNSW's own font  |
| Body text                  | Roboto; 16px on unsw.edu.au, 14px in the Handbook  | Roboto, 14px to 16px                     |
| Labels and codes           | Roboto Mono on unsw.edu.au                         | Roboto Mono for course codes             |
| Common spacing             | 4, 8, 12, 16, 24 and 32px                          | Same, with a few steps between           |
| Corners                    | Mostly square; 2px to 4px in the Handbook          | Square                                   |
| Table and section headings | Black on yellow                                    | White on black with a yellow rule        |
| Header                     | Yellow, with thin white nested shapes on the right | Same idea, without the crest or wordmark |

## CollegeFlow's own look

The first-visit page belongs to CollegeFlow, not to a university: cream and brown with a lilac
accent, cocoa in the dark look, Outfit, and rounded corners (the owner's choice, 1 January 2027). The
tokens are the ones with `brand` in the name.

## Rules

- UNSW's crest, wordmark and logo are never used, and Clancy is never copied into the project.
- The dark look is our own, because UNSW's pages don't have one. The page follows the visitor's
  device until they press "Dark mode".
- Raw values belong in `tokens.css` only. Check there before adding a token.
- A UNSW value changes only when UNSW changes it. Update this file at the same time.
