# Claude Code Instructions

## Working directory
Always edit files directly in this repository — never use a worktree or subdirectory.
The repo root is the working directory for all edits.

## Site structure
Static HTML site. No build step — edits to `.html` files are the final output.
Since 30 Nov 2026 the site is about one offering: the **Race Visualizer** (3D race course pages for race organisers).
- `index.html` — the homepage (1 Dec 2026, restored to the first showcase version after two rejected redesigns):
  charcoal bar (Examples, How it works, Contact, EN/DA), the Aarhus City Half example drawn behind the page in an iframe
  (`#stage3d`, `examples/aarhus-city-half/?embed=1`, fixed and non-interactive), hero with the headline over the faded
  map (the wash `#wash` is fixed and thins out with scroll while the hero text lifts away), then three tall `.feat`
  sections whose pinned `.card` is the race page's overlay (white, 4 px corners, blue `#0d00c4` band with uppercase
  Open Sans 800, a km list that lights in step with the scenes): Route approval (3D right: Dokk1 10.1 km, the cathedral
  10.8 km, then the resident notes at 0.2 and 5.8 km), Race week and race day (3D left: heatmap, cheer spots), Results
  replay (3D right: runners A/B/C with start and net times, never bibs or names, plus stats). Then Examples, How it works,
  Contact, footer, which cover the 3D (a gradient fades the map into Examples). The script maps scroll to
  `{type:'cl-scene', id, p, side}` messages; the engine glides the camera for 2.6 s after a scene change.
  English by default with a Danish switch (`.en` / `.da` spans, `html[data-l]`, `?lang=da`).
  **No prices, no client names, no unpublished routes.** Keep it lean: no eyebrow/kicker labels, no pills (no fact
  chips, no pill-shaped buttons), no numbered section labels, no slogan fragments or verbless lead sentences, no em
  dashes; full sentences. Headline (written by the owner): "Your run as a 3D story."
- `examples/aarhus-city-half/` — the BESTSELLER Aarhus City Half demo (public data, no runner names; noindex), built by
  `Races/bach-city-half-2026/build/scripts/make_cevenlabs_example.py` from the copy published on cevendrell.com. three.js
  is served locally and no Google Fonts are loaded. Its embed mode serves the homepage. Do not hand-edit: rebuild.
  Aarhus Motion has not yet agreed to the demo being used in outreach (ask before using it in communication).
- `media/examples/` — tile images (a screenshot of each example's overview).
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
Homepage: charcoal `#2C2A2B` (bar, headings, contact strip), red `#F83008` (headline accent, the CL tile), the race page's
beige `#CDBFA9` (buttons, active language, link underlines; replaced the orange `#F0641B` on 1 Dec 2026), light `#F5F5F5`
(page), `#EBEBEB` (How section), `#D9D9D9` (rules), and the race page's blue `#0d00c4` only on the overlay cards.
Corners square (3–4 px). Fonts: the race page's Open Sans (variable, 300–800) and Barlow Condensed (600, 700),
self-hosted in `media/fonts/` (Latin subset from Google Fonts, SIL Open Font License); never link Google Fonts, since
the privacy policy says cevenlabs.com loads nothing from other services.
The privacy policy, terms and support pages still use the 30 Nov look (orange buttons, system fonts); move them over
only when the owner asks. Logo: `media/shared/cl-mark.svg` (red tile, white "CL").

## Workflow
User pushes via GitHub Desktop → GitHub Pages auto-deploys.
