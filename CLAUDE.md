# Claude Code Instructions

## Working directory
Always edit files directly in this repository — never use a worktree or subdirectory.
The repo root is the working directory for all edits.

## Site structure
Static HTML site. No build step — edits to `.html` files are the final output.
Since 30 Nov 2026 the site is about one offering: the **Race Visualizer** (3D race course pages for race organisers).
- `index.html` — the homepage, redesigned 23 Dec 2026 at the owner's request: one race day in its real light. The CPH Half city
  (engine 3) stands fixed behind the page in the iframe `#stage3d` (`examples/copenhagen-half/stage.html?v=N`) and the scroll moves
  through the day: sunrise (hero), morning (Route approval: highlights, notes), midday (Race day: heat, cheer), dusk (Results:
  chase, dist), then white sections (One city, your style; Example; How it works) and the night city behind Contact and the footer.
  The page sends `cl-scene` / `cl-pause`; the view answers `cl-ready` / `cl-clock`. Text is white directly on the city, no cards.
  Source: `Races/cph-half-2026/home/` in the private folder (stage.js, make_stage.py, page/index.tpl.html + mkindex.py, which takes the
  finish-time chart from an older index). After rebuilding the example, copy the printed stage version into `stage.src` in index.html.
  `media/examples/home-hero.webp` / `home-hero-m.webp` are the view's own first frame and cover it while it loads
  (`stage.html?still=1&shot=poster|poster-m&draw=0.0001`); `look-real|model|tint|night.webp` are one view in four styles
  (`?still=1&shot=look&look=…`). Re-render them when the hero shot or the map changes.
  Never bring BACH or Aarhus marathon material back. The only race shown is CPH Half: **never show a race whose sketch has not been sent.**
  Danish is the default language, English second. No organiser logo: it is a demo from public data.
  **No prices, no client names, no unpublished routes.** Keep it lean: no eyebrow/kicker labels, no pills, no numbered section labels,
  no slogan fragments or verbless lead sentences, no em dashes. Headline (written by the owner): "Your run as a 3D story."
- `examples/copenhagen-half/` — the CPH Half 2025 demo (public results, no names; noindex; no race logos; footer says it is
  a demo from public data, not made with or for the organiser). Since 22 Dec 2026 the engine 3 version, at the same address because it
  has been sent in emails. Built by `Races/cph-half-2026/v2/build/scripts/make_cevenlabs_example.py`; do not hand-edit.
  `examples/copenhagen-half-v2/` only forwards to it.
- `examples/home-stage/` — the 3D background of the homepage before 23 Dec 2026. Unused now; can be deleted once the owner has approved the new homepage.
- `aalborg-halvmarathon/` (cevenlabs.com/aalborg-halvmarathon/) — UNLISTED (noindex, not in the menu or sitemap; shared by direct link): the
  Aalborg Halvmarathon 2027 concept sketch for DGI, in DGI's look (square corners, Montserrat 800 for Proxima Nova,
  square blue buttons). Built by `Races/aalborg-halvmarathon-2027/build/scripts/make_cevenlabs_page.py` after
  `make_site.sh`; do not hand-edit. The courses are DGI's published routes.
- `hca-marathon/` — UNLISTED (noindex, shared by direct link): the HCA Marathon 2026 draft (HCA's published route), in
  HCA's look (Poppins, self-hosted). Built by `Races/hca-marathon-2026/build/make_cevenlabs_page.py` from the private
  artifact's files; do not hand-edit. Unlisted race pages live at the site root: cevenlabs.com/<race>/, never /sketches/.
- `kolding-half/`, `midnattsloppet/`, `royal-run-helsingor/` — UNLISTED concept sketches (Dec 2026), each in its race's look:
  Kolding Half (Anton + Inter Tight, orange stamp logo; course traced from the 2026 route map), Midnattsloppet (night theme,
  Swedish first, Anton + Montserrat; the organiser's 2027 GPX), Royal Run Helsingør 2026 (Montserrat, indigo; course
  reconstructed from Royal Run's description). Built by `Races/<race>/build/scripts/make_cevenlabs_page.py` from each
  race's site/ (rebuild with make_site.sh first); do not hand-edit. Bump VERSION in that script when app.js changes.
- `reykjavik-marathon/` — UNLISTED concept sketch of the Reykjavík Marathon half (Dec 2026; Barlow swapped for the hosted
  Inter Tight, three.js served locally). Built by `Races/reykjavik-marathon-2027/build/scripts/make_cevenlabs_page.py` from
  that race's site/ (no make_site.sh there: the site files are edited in place); do not hand-edit.
- `eventyrsport-skytrail/` — UNLISTED concept sketch of Eventyrsport SkyTrail 2027 (Dec 2026; one 7.2 km lap on Himmelbjerget from
  the organiser's published Garmin course), in eventyrsport.dk's pale look: Fraunces (for P22 Mackinac) and Mulish (for Brandon
  Grotesque), both added to media/fonts/ on 7 Dec 2026. Built by `Races/eventyrsport-skytrail-2027/build/scripts/make_cevenlabs_page.py`
  from that race's site/ (rebuild with make_site.sh first); do not hand-edit. Bump VERSION in that script when app.js changes.
- `stockholm-marathon/` — UNLISTED concept sketch of the Stockholm Marathon (7 Dec 2026; the organiser's published 2026 GPX and
  the icons of their 2026 course map), in stockholmmarathon.se's look: black and red #E52A12, square corners everywhere,
  Poppins titles (hosted 500-700) and Open Sans for Roboto. Built by
  `Races/stockholm-marathon-2027/build/scripts/make_cevenlabs_page.py` from that race's site/ (rebuild with make_site.sh
  first); do not hand-edit. Bump VERSION in that script when app.js changes.
- **Coded concept-sketch pages (since 20 Dec 2026).** Every sketch page not yet sent to an organiser lives at
  cevenlabs.com/<code>/<race-slug>/, where <code> is a random 5-character code of its own, so an organiser who gets one link
  cannot reach another sketch by editing the URL. The codes are kept only in the private Race Visualizer folder
  (`cevenlabs-url-codes.json`); never write them in this file, the sitemap, the menu or any commit message, and never add an
  index page to a code folder. Each page is UNLISTED (noindex), in its race's look with fonts this site hosts, built by the
  shared `Races/<race>/build/scripts/make_cevenlabs_page.py` from that race's site/ (rebuild with make_site.sh first); do not
  hand-edit. Bump VERSION in that script when app.js changes. Assets are two levels up (`../../media/`).
  The pages above (sent before 20 Dec 2026, plus `examples/`) keep their old URLs forever: never move or rename them.
- **Coded trip sketches (since 2 Jan 2027).** 3D trip planners for travel companies, one per company, at cevenlabs.com/<code>/<trip-slug>/
  with the same rules as the coded race pages: UNLISTED (noindex), a random code each, codes never written here or in a commit message.
  The codes are in `url-codes.json` in the private Excursion Planner folder. Made by `publish.py` there from each project's hand-over
  website; do not hand-edit. They name the company and carry a "Concept sketch by Ceven Labs" line and a footer disclaimer.
- The deploy workflow deletes this file before upload, so cevenlabs.com/CLAUDE.md is not served. Keep that step.
- `media/examples/copenhagen-half.jpg` — the example tile (the Nyhavn stop of the engine 3 page, without text).
- `pages/legal/privacy-policy.html` — the ONE privacy policy (all apps, OvrHead, race course projects in section 6, and the
  website in section 5). Listed: linked from the homepage footer and in the sitemap; LayOvr's App Store listing points here too.
  Never summarise or shorten it. `pages/privacy/` only forwards to it.
- Unlisted (noindex, not in the menu or sitemap; linked only from the apps / App Store):
  `pages/legal/terms.html` (covers ALL apps and web tools), `pages/support/`.
- Redirects only: `layovr/` and `ovrhead/` → www.cevendrell.com/layovr/ and /ovrhead/ (OvrHead keeps the #/view);
  `pages/solutions/` and `pages/about/` → home.
- LayOvr and OvrHead now live in the personal-website repo (cevendrell.com). `radar.cevenlabs.com` (the live radar relay)
  still runs on this domain and is used by OvrHead.

## Footer convention
Public pages: "© year Ceven Labs · CVR 46571975 · Aarhus, Denmark · Built by Carlos Ebrahim Vendrell" (as before the pivot)
plus the privacy policy link. The unlisted app pages keep their old slim footer.

## Company facts
Ceven Labs is a Danish sole proprietorship (CVR 46571975) based in Aarhus, Denmark — never call it a "private limited company" or ApS. Mention only "Aarhus" as location (not Risskov). Owner has unlimited personal liability, so legal pages must keep strong disclaimers, limitation of liability, and indemnification covering every app and tool. Flowen (contraction timer) is deliberately NOT on this site — liability in the labor/birth space was judged too high; do not re-add it without being asked.

## Navigation
Public pages share the `nav` (white over the city, ink over white on the homepage; ink bar on inner pages; route mark + "Ceven Labs", How it works, Contact, EN/DA switch). Inner pages use `../../index.html`.

## PLACEHOLDER convention
Strings marked `PLACEHOLDER` (in caps) need to be filled in before launch:
- `PLACEHOLDER-DOMAIN` — the actual domain (e.g. cevenlabs.com)
- `PLACEHOLDER-CVR` — Danish company registration number
- `PLACEHOLDER-SUPPORT-EMAIL` — support email address
- App Store link (LayOvr, live): https://apps.apple.com/app/layovr/id6793277762
- `PLACEHOLDER — live example` (index.html #example) — an embed or video of a public course, once its organiser agrees

## Apple App Store requirements
These pages are specifically required for App Store Connect:
- **Privacy Policy URL**: `pages/legal/privacy-policy.html`
- **Support URL**: `pages/support/index.html`
- **Marketing URL**: `layovr/index.html`

## Design tokens
All pages (since 23 Dec 2026): ink `#10141c`, white, grey text `#4d535e`, rules `#d5d8dd`, orange `#ff4d00` only for the course line, the
mark and the main button, which is square with an arrow point. Headings Barlow Condensed 600, text Inter Tight, both self-hosted in
`media/fonts/` (SIL Open Font License). Never link Google Fonts: the privacy policy says cevenlabs.com loads nothing from other services.
The privacy policy, terms and support pages have the same look; their wording was not touched.
Logo: `media/shared/cl-mark.svg`, a course line turning a hairpin into a C and ending in an arrow point, beside "Ceven Labs" in Barlow Condensed 600.

## Workflow
User pushes via GitHub Desktop → GitHub Pages auto-deploys.
