# Claude Code Instructions

## Working directory
Always edit files directly in this repository — never use a worktree or subdirectory.
The repo root is the working directory for all edits.

## Site structure
Static HTML site. No build step — edits to `.html` files are the final output.
Since 30 Nov 2026 the site is about one offering: the **Race Visualizer** (3D race course pages for race organisers).
- `index.html` — the homepage: one page, Danish by default with an English switch (`.da` / `.en` spans, `html[data-l]`).
  Sections: hero, three moments (route approval, race week, after the race), features, example (PLACEHOLDER),
  how it works, confidentiality, FAQ, about, contact. **No prices, no client names, no unpublished routes.**
- `pages/privacy/` — the website's privacy policy (DA + EN; no cookies, no analytics, no third-party requests).
- Unlisted (noindex, not in the menu or sitemap; linked only from the apps / App Store):
  `pages/legal/privacy-policy.html`, `pages/legal/terms.html` (cover ALL apps and web tools), `pages/support/`.
- Redirects only: `layovr/` and `ovrhead/` → www.cevendrell.com/layovr/ and /ovrhead/ (OvrHead keeps the #/view);
  `pages/solutions/` → home; `pages/about/` → home #about.
- LayOvr and OvrHead now live in the personal-website repo (cevendrell.com). `radar.cevenlabs.com` (the live radar relay)
  still runs on this domain and is used by OvrHead.

## Footer convention
Public pages: "© year Ceven Labs · CVR 46571975 · Aarhus, Danmark" plus the privacy policy link. No personal names in
footers. The unlisted app pages keep their old slim footer.

## Company facts
Ceven Labs is a Danish sole proprietorship (CVR 46571975) based in Aarhus, Denmark — never call it a "private limited company" or ApS. Mention only "Aarhus" as location (not Risskov). Owner has unlimited personal liability, so legal pages must keep strong disclaimers, limitation of liability, and indemnification covering every app and tool. Flowen (contraction timer) is deliberately NOT on this site — liability in the labor/birth space was judged too high; do not re-add it without being asked.

## Navigation
Public pages share the sticky `header.top` (brand, section links, DA/EN switch, Kontakt). Inner pages use `../../index.html`.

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

## Design tokens (public pages; the business plan's theme)
`--navy #14207F`, `--cream #FAF8F4` (page), `--paper #F3EEE6`, `--blue-l #EEF0FB` (panels), `--tan #CDBFA9` (rules),
`--grey #6B6A72`, `--brown #8C7461` (eyebrows), `--route #0D00C4` (the course ribbon). Font: Arial (system fonts only).
The unlisted app pages keep the old dark palette (Inter, JetBrains Mono).

## Workflow
User pushes via GitHub Desktop → GitHub Pages auto-deploys.
