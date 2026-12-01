# Claude Code Instructions

## Working directory
Always edit files directly in this repository — never use a worktree or subdirectory.
The repo root is the working directory for all edits.

## Site structure
Static HTML site. No build step — edits to `.html` files are the final output.
Since 30 Nov 2026 the site is about one offering: the **Race Visualizer** (3D race course pages for race organisers).
- `index.html` — the homepage (rebuilt 1 Dec 2026 to show what a page can do): navy/charcoal bar (Examples, How it works,
  Contact, EN/DA), then the Aarhus City Half example drawn behind the page in an iframe (`#stage3d`,
  `examples/aarhus-city-half/?embed=1`), fixed and non-interactive. Sections: hero (headline over the faded map),
  three tall `.feat` sections with a pinned card (01 Route approval, 3D on the right: highlight pauses then two resident
  notes; 02 Race week and race day, 3D on the left: density heatmap then cheer spots; 03 Results replay, 3D on the right:
  three runners A/B/C chasing to the line + stats), then Examples (tiles), How it works, Contact, footer, which cover the 3D.
  The script maps scroll to `{type:'cl-scene', id, p, side}` messages (`data-scenes`, `data-side` on each `.feat`).
  English by default with a Danish switch (`.en` / `.da` spans, `html[data-l]`, `?lang=da`); it also sends `cl-lang`.
  **No prices, no client names, no unpublished routes.** Keep it lean: no eyebrow/kicker labels, no status pills,
  no slogan fragments, no em dashes; full sentences. Headline (written by the owner): "Your run as a 3D story."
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

## Design tokens (all public pages, since 30 Nov 2026)
Palette: charcoal `#2C2A2B` (bar, headings, text, contact strip), red `#F83008` (accents, links' underline, numbers, the CL
tile), grey `#929292` (ribbon fade; tints `#D9D9D9` for rules, `#EBEBEB` for the thread section), light `#F5F5F5` (page),
orange `#F0641B` (buttons, active language, menu underline, ribbon). CSS keeps the old token names (`--navy` = charcoal,
`--brown` = red, `--tan` = rule grey, `--orange`). Red is 3.6:1 on light grey: large text only; small text stays charcoal
or dark grey (`#5E5E5E` / `#6E6E6E`). Logo: `media/shared/cl-mark.svg`, red tile with white "CL".
Fonts: system stack (Inter if installed, else SF / Segoe / Arial) and a system monospace; nothing loads from other services.
The privacy policy, terms and support pages share this look (content unchanged by the restyle).

## Workflow
User pushes via GitHub Desktop → GitHub Pages auto-deploys.
