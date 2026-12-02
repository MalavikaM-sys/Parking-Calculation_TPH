# Hedland Parking Calculator

Static web page that calculates car, visitor, bicycle and motorcycle parking for development in the Town of Port Hedland (WA).

Sources applied:
- Town of Port Hedland Local Planning Scheme No. 7, Schedule 1 (Car Parking Standards) and cl. 32 Table 7 item 1 (scheme text updated to Amendment 5, 24/04/2025)
- R-Codes Volume 1, Part B (cl. 5.3.3) and Part C (element 2.3)
- R-Codes Volume 2, element 3.9 (Table 3.9)

## Files
- `index.html`: page layout, styles and UI logic
- `engine.js`: all rates and calculation functions (edit this to change a rate)
- `test.js`: hand-calculated test cases, run with `node test.js`
- `.nojekyll`: tells GitHub Pages to serve files as they are

## Publish on GitHub Pages
1. Create a new repository on github.com (for example `hedland-parking`), public.
2. Upload all files in this folder to the repository root (Add file > Upload files), then commit.
3. Go to Settings > Pages. Under "Build and deployment", set Source to "Deploy from a branch", Branch `main`, folder `/ (root)`, and Save.
4. After a minute the site is live at `https://<your-username>.github.io/hedland-parking/`.

No build step or dependencies. Fonts load from Google Fonts; the page works without them using fallback fonts.

## Changing rates
Non-residential uses are defined in `engine.js` with `use('Name', [components], options)`:
- `div('area', 20, 'text')` means 1 bay per 20 units of that input
- `mul('emp', 1, 'text')` means 1 bay per unit of that input
- several alternatives in one component take the greater
- `totalMin` sets a total minimum; `min` on a component sets that component's minimum
- `{ discretion: true }` marks a use "as determined by the local government"

R-Codes logic is in `calcResidential`. Run `node test.js` after any change.

## Limits
Check any local planning policy, structure plan or local development plan (they override Schedule 1 where they conflict), the current gazetted R-Codes, and the Location A/B mapping before relying on a figure. Interpretations of ambiguous R-Codes wording are listed on the page. This is a drafting aid, not planning advice.

## Cross-checking against the source
Each calculation row links to the provision it used, and a "Cross-check" panel lists every provision with its printed page, the PDF page, a "search for" phrase and an Open link (`...pdf#page=N`).
Page data is in `engine.js` (`DOCS` for the PDF links and offsets, `R(...)` for each reference). LPS 7 prints page 1 on its cover, so its offset is 0. The R-Codes PDFs have unnumbered and roman-numbered front pages, so the PDF page is the printed page plus an offset (default 8, an estimate). Correct it on the page if a link opens the wrong page; it is remembered in the browser.

## Source PDFs
The LPS 7 links open `port_hedland_7_scheme_text.pdf`, which must sit in the repository root next to `index.html`. The R-Codes links open the wa.gov.au originals. Each LPS 7 entry in the cross-check panel also has an "official" link. If you replace the LPS 7 PDF with a newer edition, recheck the page numbers in `engine.js`.
