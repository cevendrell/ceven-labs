# Claude Code Instructions

## Working directory
Always edit files directly in this repository — never use a worktree or subdirectory.
The repo root is the working directory for all edits.

## Site structure
Static HTML site. No build step — edits to `.html` files are the final output.
Since 30 Nov 2026 the site is about one offering: the **Race Visualizer** (3D race course pages for race organisers).
- `index.html` — the homepage, in the layout the owner approved on 1 Dec (commit 5519e6f / 734230a): top bar, hero,
  three tall `.feat` sections with card decks over a 3D view, Examples, How it works, Contact, footer. Since 3 Dec 2026
  the 3D view is the **CPH Half 2025** example (`examples/copenhagen-half/?embed=1&v=N`, iframe `#stage3d`), because Aarhus
  Motion asked that the BACH demo not be shown anywhere; never bring BACH or Aarhus marathon material back.
  The hero is one camera shot (looking back from the run-in to Rosenborg up the first 3.3 km, the line drawing itself) that
  scrolls down into the runners' view exactly where the first deck's scene starts. Until the map is built a still of that
  shot's first frame covers it: `media/examples/home-hero.webp` (wide) / `home-hero-m.webp` (phones), placed by
  `placePoster()` with the live view's projection so the fade is invisible. They are rendered by the engine itself
  (`?embed=1&still=1`, `window.__still`; see `make_cevenlabs_example.py` in the private CPH build folder): re-render both
  whenever the hero framing or the map changes, and bump `v` in both the iframe URL and the example's `app.js?v=`.
  Each deck has a black title (Route approval / Race day / Results) so the three value additions stand out.
  Scenes: hero (aimed at Nyhavn), highlights (the first two pauses: Rosenborg 3.7 km, the Marble Church 6.1 km; the
  list switches at 42 %), notes
  (four resident notes with the windows the example computes), heat (the race clock is sent to the card by postMessage cl-clock), cheer (Østerbrogade, Holmens Kanal,
  Jagtvej → Øster Allé), chase (runners A/B/C in the example's orange / ink / blue, never bibs or names), dist (a static
  SVG of finish times per minute with a normal curve and every round time 1:30–2:45 marked, 1,419 vs 954 around 2:00). Cards in the example's own look:
  white bodies with a black title bar, thin grey rules, Inter Tight headings, DM Mono numbers, orange accent, red tape
  stripe for residents; no kicker labels. Danish is the default language, English second. The example tile has no organiser logo: it is a demo from public data, not made with the organiser.
  **No prices, no client names, no unpublished routes.** Keep it lean: no eyebrow/kicker labels, no pills (no fact
  chips, no pill-shaped buttons), no numbered section labels, no slogan fragments or verbless lead sentences, no em
  dashes. Change one thing at a time from what the owner approved; don't redesign unasked.
  Headline (written by the owner): "Your run as a 3D story."
- `examples/copenhagen-half/` — the CPH Half 2025 demo (public results, no names; noindex; no race logos; footer says it is
  a demo from public data, not made with or for the organiser). Built by
  `Races/cph-half-2026/build/scripts/make_cevenlabs_example.py` from the private artifact's files; do not hand-edit.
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
- `polar-circle-marathon/`, `birkebeinerrittet/`, `holmenkollstafetten/`, `lidingoloppet/`, `helsinki-city-marathon/` — UNLISTED
  concept sketches (19 Dec 2026), each in its race's look from the organiser's published course (Polar Circle: traced from the
  public map; the others: the organiser's GPX or course-map data). Fonts swapped to the ones this site hosts: Polar Circle
  Montserrat + Inter Tight (for Archivo and DM Sans), Birkebeinerrittet Inter Tight (for Inter), Holmenkollstafetten Barlow
  Condensed + Inter Tight (for Barlow), Lidingöloppet Mulish (for Figtree), Helsinki City Marathon Barlow Condensed + Open Sans.
  `edinburgh-half-marathon/` (20 Dec 2026) is the Edinburgh Half Marathon the same way, in Montserrat (hosted), English only, distances in miles.
  `haspa-marathon-hamburg/` and `hella-hamburg-halbmarathon/` (20 Dec 2026) the same way, German first, Open Sans for their Lato; the hella
  course is traced from the organiser's 2026 course map (no GPX published), the Haspa course is their 2026 GPX.
  `goteborgsvarvet/` (Swedish first, Poppins for their Sofia Pro) and `skagen-marathon/` (Danish first, Montserrat) (20 Dec 2026)
  the same way, from the organisers' published 2026 routes. `fyen-rundt/` and `bornholm-rundt-paa-cykel/` are the two Danish
  sportives the same way (Barlow Condensed + Inter Tight; Fraunces for Bornholm's Noto Serif).
  `rimi-riga-half/` (Latvian first, Montserrat for their Loew; 20 Dec 2026) is the Riga Half's new 2027 course, rebuilt
  street by street from the organiser's published 2027 course map.
  Built by the shared `Races/<race>/build/scripts/make_cevenlabs_page.py` from each race's site/ (rebuild with make_site.sh
  first); do not hand-edit. Bump VERSION in that script when app.js changes.
- `media/examples/copenhagen-half.jpg` — the example tile (the hero view over Nyhavn).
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
Public pages share the solid navy `nav` (route mark + "Ceven Labs", How it works, Contact, EN/DA switch). Inner pages use `../../index.html`.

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
Homepage (since 3 Dec 2026, to match the CPH example): near-black `#111111`, orange `#ff4d00`, greys `#c9c9c9`
(tints `#e6e6e6`, `#f4f4f4`), text `#292929`, small text `#5e5e5e`; no navy blues.
system fonts for the page. The overlay cards and the CPH example use Inter Tight and DM Mono, self-hosted in
`media/fonts/` (Latin subset from Google Fonts, SIL Open Font License; Open Sans and Barlow Condensed there are unused). Never link Google Fonts:
the privacy policy says cevenlabs.com loads nothing from other services.
The privacy policy, terms and support pages still use the 30 Nov look; move them over only when the owner asks.
Logo: `media/shared/cl-mark.svg` (red tile, white "CL").

## Workflow
User pushes via GitHub Desktop → GitHub Pages auto-deploys.
