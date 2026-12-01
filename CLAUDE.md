# Claude Code Instructions

## Working directory
Always edit files directly in this repository — never use a worktree or subdirectory.
The repo root is the working directory for all edits.

## Site structure
Static HTML site. No build step — edits to `.html` files are the final output.
Since 30 Nov 2026 the site is about one offering: the **Race Visualizer** (3D race course pages for race organisers).
- `index.html` — the homepage (1 Dec 2026; the owner's chosen version is commit 5519e6f, with only the overlay cards
  changed since): top bar transparent over the hero and solid once scrolled (Examples, How it works, Contact, EN/DA),
  the Aarhus City Half example drawn behind the page in an iframe (`#stage3d`, `examples/aarhus-city-half/?embed=1`,
  fixed and non-interactive). The hero sends side 1 on wide screens and the engine aims the hero view at the cathedral,
  so it sits in the free space right of the title. The fixed wash `#wash` thins out with scroll while the hero text
  lifts away. Three tall `.feat` sections, each with a `.deck` of the race page's overlay cards, one card per scene
  (white, 4 px corners, blue `#0d00c4` band, uppercase Open Sans 800, a list that lights in step with the scene):
  Route approval = Landmarks in 3D (highlights: Dokk1 10.1 km, the cathedral 10.8 km; the engine draws only that
  stretch of ribbon) + Residents and traffic (notes; red tape card like the race page's hensyn, each note with its
  place, explanation and time window as the BACH page computes them); Race day = Where the field is (heat, with a
  density legend) + Where to cheer (cheer: the three spots); Results = Results replay (chase: runners A/B/C in the
  page's colours navy / red-orange / #7D8AA6, never bibs or names) + The sub-2 rush (dist: a static SVG of finish
  times per minute with a fitted normal curve and the two minutes before 2:00 in red, 708 vs 472, plus stats).
  The ribbon behind the homepage has no title-sponsor name (embed only; the example page keeps the BACH ribbon).
  Then Examples (no fade above it; hovering the tile shows the organiser's white logo on 72 % black,
  `media/examples/aarhus-motion-white.png`), How it works,
  Contact, footer. The engine glides the camera for 2.6 s after a scene change. English by default, Danish switch.
  **No prices, no client names, no unpublished routes.** Keep it lean: no eyebrow/kicker labels, no pills (no fact
  chips, no pill-shaped buttons), no numbered section labels, no slogan fragments or verbless lead sentences, no em
  dashes. Change one thing at a time from what the owner approved; don't redesign unasked.
  Headline (written by the owner): "Your run as a 3D story."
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
Homepage: navy `#142950`, red-orange `#E93D0D`, mist `#B8BECB` (tints `#E1E4EA`, `#F1F2F5`), small text `#4A5672`,
system fonts for the page. The overlay cards only: the race page's blue `#0d00c4` and Open Sans.
Fonts in `media/fonts/` (Open Sans variable 300–800, Barlow Condensed 600/700; Latin subset from Google Fonts, SIL Open
Font License) serve the overlay cards and the example page (`examples/aarhus-city-half/`, which must look like the
original BACH page). Never link Google Fonts: the privacy policy says cevenlabs.com loads nothing from other services.
The privacy policy, terms and support pages still use the 30 Nov look; move them over only when the owner asks.
Logo: `media/shared/cl-mark.svg` (red tile, white "CL").

## Workflow
User pushes via GitHub Desktop → GitHub Pages auto-deploys.
