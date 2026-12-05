# Design System

Name: **Clerk's Desk**. Contrast ratios below were computed on 2026-12-05 with the WCAG 2.2 relative-luminance formula.

Bursar is a tool for people who keep records and answer to funders. It should feel like a well-kept ledger: warm paper, dark ink, one wax-seal accent, ruled lines instead of boxes, serif headings, tabular figures. It is calm and exact. It is not playful, glossy or futuristic.



## 1. Banned patterns (reject in review)

| Banned | Use instead |
|---|---|
| Purple, indigo or blue gradients, or any gradient on text, borders, buttons or backgrounds | Flat colour only. The product has zero gradients |
| Glassmorphism, blur panels, floating colour blobs, glow, neon, mesh backgrounds | Opaque paper surfaces, hairline rules |
| Inter or Poppins (or system-default sans) as the main face; one font for everything | The Newsreader, IBM Plex Sans, IBM Plex Mono set in section 3 |
| Emoji as icons, bullets or status marks, in the UI or in agent replies | The custom glyph set in section 8 and the status marks in section 7 |
| A generic three-card feature grid; bento grids; rows of KPI cards with big number and delta arrow | Ruled ledger rows, the pace gauge, the left rail plus detail layout |
| Centered hero with gradient headline and two buttons | There is no hero. The first screen is the working list |
| Excessive pill badges and chips | One status mark per row (shape plus text). Other metadata is plain text |
| shadcn-default look: neutral grey cards, 12px+ radius, soft drop shadows everywhere | 2px radius, no shadows except inside 3D canvases, tonal surfaces and rules |
| Sparkles, magic-wand or star icons for AI; the sparkle emoji; "AI-powered", "magic", "supercharge", "unlock", "seamless" in copy | Name the job: "Read award letter", "Draft report" |
| Dotted-grid or noise backgrounds, confetti, lottie loops, looping animations | Static paper, one-time transitions |
| Stock illustrations, 3D blob mascots, abstract shape art | Line art drawn for this product (empty states) and the three 3D objects |
| Colour as the only carrier of meaning | Shape plus text plus colour |

Squint test before every merge: take a screenshot, blur it. If it could be mistaken for a generic SaaS template, redo it.

## 2. Colour

All colours live in `frontend/src/design/tokens.css` as CSS variables. Components never contain hex codes. Scenes read variables at runtime (`getComputedStyle`).

### Light (default): "paper"

| Token | Hex | Use and justification |
|---|---|---|
| `--surface-page` | `#F3EEE4` | Page. Warm off-white reads as paper and cuts glare during long reading |
| `--surface-raised` | `#FAF7F1` | Forms, panels, table body |
| `--surface-sunken` | `#E9E2D3` | Table header, inputs on raised panels, code |
| `--rule` | `#CFC5B0` | Decorative hairlines only (1px). Not used as a control boundary |
| `--ink-900` | `#1E2723` | Body text, headings. 13.3:1 on page, 14.3:1 on raised, 11.9:1 on sunken. Green-black ink instead of pure black |
| `--ink-700` | `#3B4640` | Strong secondary, button outline |
| `--ink-600` | `#505B55` | Secondary text. 5.5:1 on sunken |
| `--ink-500` | `#5F6B64` | Control borders and icons only (5.2:1 on raised, 3:1 minimum). Never for text on sunken (4.3:1) |
| `--clay-600` | `#A9481F` | The single accent: primary button fill, today marker. Paper text on it is 5.4:1. Not for small text on sunken (4.5:1 borderline) |
| `--clay-700` | `#8A3A18` | Accent text, links, hover fill. 7.3:1 on raised |
| `--moss-700` | `#3A6249` | On track, complete. 5.4:1 on sunken |
| `--ochre-800` | `#7A5400` | At risk text. 5.3:1 on sunken |
| `--ochre-400` | `#D9A23A` | At-risk fills and hatch in charts (never carries text; ink-900 on it is 6.7:1) |
| `--madder-700` | `#972E2A` | Overdue, errors. 5.9:1 on sunken |
| `--teal-700` | `#2B5A5E` | Focus ring and informational callout rule. 6.7:1 on page |

Why this palette: warm paper, green-black ink and a clay-red seal come from physical record-keeping, which is the product's world. Hues are earthy and desaturated so nothing looks like "default SaaS blue". Clay is the only warm saturated colour and covers under 10% of any screen, so it always means "act here". Status hues are separated by lightness as well as hue so they survive colour-blindness, and every status also has a shape.

### Dark: "walnut and lamp"

| Token | Hex | Notes |
|---|---|---|
| `--surface-page` | `#171C1A` | |
| `--surface-raised` | `#1F2623` | |
| `--surface-sunken` | `#121615` | |
| `--rule` | `#35403B` | Decorative |
| `--ink-900` | `#E9E4D8` | 13.6:1 on page, 12.2:1 on raised |
| `--ink-700` | `#C5CCC4` | |
| `--ink-600` | `#A3AEA6` | 6.7:1 on raised |
| `--ink-500` | `#8C978F` | Borders and icons, 5.7:1 on page |
| `--clay-600` | `#E08A5E` | Button fill with `#171C1A` text 6.5:1; 5.9:1 as text on raised |
| `--clay-700` | `#EBA57F` | Hover and accent text |
| `--moss-700` | `#8DBB9B` | 7.1:1 on raised |
| `--ochre-800` | `#E2B04A` | 7.8:1 on raised |
| `--ochre-400` | `#B98425` | Fills and hatch |
| `--madder-700` | `#E58B84` | 6.2:1 on raised |
| `--teal-700` | `#7FB5B8` | Focus ring, 7.6:1 on page |

Dark mode follows Jira: read `theme.colorMode` from `view.getContext()` (typed as a partial theme state in `@forge/bridge` 7.4.0) and set `data-scheme="light|dark"` on `<html>`. If it is missing or `auto`, fall back to `prefers-color-scheme`. Confirm in Phase 4 how the value updates when the user switches theme in Jira. Do not mix Atlassian design tokens with ours. The attribute is `data-scheme`, not `data-theme`, because `view.theme.enable()` makes Atlaskit write its own `data-theme` value on `<html>`; the frontend also watches Atlaskit's `data-color-mode` attribute to follow Jira theme switches.

Rules: body text uses `--ink-900` or `--ink-600` only. Status colour is applied to the mark and the label text, not to row backgrounds. Maximum four hues visible in one view.

## 3. Typography (all free, SIL OFL, self-hosted via Fontsource)

| Role | Family | Weights | Package |
|---|---|---|---|
| Display and headings | Newsreader (variable, optical size) | 400, 500, 600 | `@fontsource-variable/newsreader` |
| UI text | IBM Plex Sans | 400, 500, 600 | `@fontsource/ibm-plex-sans` |
| Figures, issue keys, dates, amounts | IBM Plex Mono | 400, 500 | `@fontsource/ibm-plex-mono` |

Why: a text serif with an optical-size axis gives grant titles a printed-document voice. Plex Sans is sober and legible at 14px in dense tables. Plex Mono makes numbers align and signals "this is a record". Fonts are bundled (no CDN), because the Custom UI CSP blocks outside requests. Subset to Latin; `font-display: swap`; preload the two most-used files. Package names confirmed on npm on 2026-12-05 (all three at 5.3.0); recheck at install time (see [TECH_STACK.md](TECH_STACK.md)).

| Token | Size / line height | Face | Use |
|---|---|---|---|
| `--text-3xl` | 44 / 48 px | Newsreader 500 | Grant title on detail page (one per screen) |
| `--text-2xl` | 32 / 38 px | Newsreader 500 | Page titles |
| `--text-xl` | 24 / 30 px | Newsreader 600 | Section headings |
| `--text-lg` | 19 / 28 px | Plex Sans 500 | Lead text, row titles |
| `--text-md` | 16 / 24 px | Plex Sans 400 | Body |
| `--text-sm` | 14 / 20 px | Plex Sans 400 | Table cells, helper text |
| `--text-xs` | 13 / 18 px | Plex Sans 600, uppercase, 0.04em tracking | Table headers, row labels (minimum size in the product) |

Numbers: `font-variant-numeric: tabular-nums` everywhere; amounts and dates in Plex Mono. Line length for prose at most 68ch. Sentence case everywhere; no all-caps except `--text-xs` labels.

## 4. Spacing, grid, shape

- Base unit 4px. Scale: 4, 8, 12, 16, 24, 32, 48, 72 (`--space-1` to `--space-8`).
- Layout is asymmetric: a fixed **left rail** (264px) for the grant list and a flexible **detail column** (max 880px, left aligned). Total max width 1240px; page padding 24px (16px under 720px). Under 720px the rail becomes a top list and the detail follows.
- Vertical rhythm: sections 48px apart, related blocks 24px, label to field 8px.
- Shape: radius 2px on controls, 0 on tables and panels. Borders: 1px `--rule` for separators, 1px `--ink-500` for control boundaries. No shadows in the HTML UI. Depth comes from tone (`raised` on `page`) and rules.
- Density: table rows 44px; form fields 40px high. Everything that can be clicked has a hit area of at least 40x40px (WCAG 2.2 target size minimum is 24px).

## 5. Motion

| Token | Value | Use |
|---|---|---|
| `--motion-fast` | 120ms | Hover, focus, press |
| `--motion-base` | 200ms | Panels, disclosure, row highlight |
| `--motion-slow` | 320ms | Route change fade |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | All entrances |

Rules: animate `opacity` and `transform` only. Nothing loops. No parallax, no scroll-jacking, no auto-playing motion. 3D settle animations run once (400 to 600ms). Under `prefers-reduced-motion: reduce` every transition becomes instant, the camera does not orbit, and the 3D objects render as a still frame. Loading uses a static "Reading..." text with a 1px progress rule that advances in steps, not a spinner that spins forever.

## 6. Data visualisation

- Direct labels on the data; no legends. At most four hues; no gradients; no donut or pie charts; no 3D charts.
- **Pace gauge** (the signature chart): a 12px-high horizontal track on `--surface-sunken`. A solid fill shows progress. A 2px vertical tick (ink) shows elapsed time. If progress is behind elapsed time, the gap between fill and tick is hatched (45 degree lines, `--ochre-400`, or `--madder-700` when overdue). Labels: `62% done`, `71% of time used` at the ends in `--text-sm` mono.
- **Timeline**: a 1px rule with square date marks; today is a clay tick with the label "Today". Obligation marks use the same status shapes as rows.
- Axes: `--rule` lines, `--text-xs` labels, tabular figures. Numbers always visible, never only on hover.
- Every chart has a text equivalent (table or sentence) adjacent to it.

## 7. Components

| Component | Spec |
|---|---|
| Button, primary | 40px high, 16px side padding, `--clay-600` fill, `--surface-raised` text (light), 2px radius, text 14/20 weight 600. Hover `--clay-700`. One per view region |
| Button, secondary | Transparent, 1px `--ink-700` border, `--ink-900` text. Hover `--surface-sunken` |
| Button, tertiary | Text only, `--clay-700`, underlined |
| Focus ring (all) | 3px `--teal-700` ring with 2px offset (offset shows page colour so it is visible on clay) |
| Input, select, textarea | 40px (textarea min 96px), `--surface-raised`, 1px `--ink-500` border, 2px radius, label above (always visible, never placeholder-only), helper text below in `--ink-600`, error text in `--madder-700` preceded by the error mark; border becomes 2px `--madder-700` |
| Ledger table | No zebra, no cell borders. 1px `--rule` under each row. Header row `--surface-sunken` with `--text-xs` labels. Numbers right-aligned in mono. Row hover `--surface-sunken`. Selected row has a 3px `--clay-600` left rule |
| Status mark | 12px glyph plus label in the same row, colour on glyph and label. `on_track` filled circle (moss), `complete` filled diamond (moss), `at_risk` triangle (ochre), `overdue` filled square with a notch (madder), `unlinked` hollow circle (ink-500). Always with text. Never a pill |
| Callout | 3px left rule in the semantic colour, transparent background, mark plus bold lead word ("Gap:", "Overdue:"), no tinted box |
| Tabs | Underline style, 2px clay underline on active, `aria-selected`, arrow-key navigation |
| Dialog | `--surface-raised`, 1px `--ink-500` border, 0 radius, no overlay blur (solid 40% ink overlay), focus trapped, `Esc` closes, focus returns to the trigger |
| Confirmation | Use the Forge bridge flag for success messages; wording per section 10 |
| Empty state | Left-aligned line drawing (SVG, 1.5px strokes) of an open folio, one sentence, one button |
| Skeleton | Static `--surface-sunken` bars; no shimmer |
| Agent entry | A normal secondary button "Ask Bursar Advisor"; no special icon, no glow |

## 8. Icons

A custom inline-SVG set of at most 14 glyphs (folder, link, calendar, check, warning triangle, close, chevron, external, file, download, filter, info, plus, search), 1.5px stroke, square caps and mitred joins, `currentColor`, 16 and 20px. Drawn in `frontend/src/design/icons.tsx`. No icon font, no emoji, no sparkles, no stock icon pack look. Decorative icons `aria-hidden`; meaningful ones have text.

## 9. 3D elements

Total: **three**, each earning its place by showing data. All use only procedural geometry (box, cylinder, extruded rounded rect), flat matte materials coloured from tokens, one ambient light and one directional light, no shadow maps (a flat translucent ellipse under objects fakes contact), orthographic camera at a fixed 30 degree pitch. Everything is lazy loaded after first paint and uses demand rendering. See [TECH_STACK.md](TECH_STACK.md) for the stack and the spike that decides go or no-go; the CSS 3D fallback renders the same data with transformed `div`s.

| # | Name | Where | What it shows | Behaviour |
|---|---|---|---|---|
| 1 | **Folio Stack** | Top of the left rail, 264x176px | One slab per active grant (max 7, then "+n" text). Thickness = award size bucket (3 buckets). Edge band colour = health with the same status shape engraved on top. A small ochre tab marks a report due within the lead time | Settles once on load. Hover raises the slab 6px and shows a text label. Click selects the grant (same as the list below, which stays the accessible control) |
| 2 | **Obligation Rail** | Grant detail header band, full width x 120px | A rail with pegs placed by due date; peg height = completion; clay "today" marker | Marker glides to today once. Pointer tilts the rail up to 12 degrees (off under reduced motion). Hover shows a label. The obligations table below is the text equivalent |
| 3 | **Evidence Seal** | Report publish panel, 160x160px | A stamp disc. Ring notches = number of evidence gaps. Stamped = published | On successful publish the stamp lowers (400ms, once). Gap count shown as text beside it |

Rules: canvases are `aria-hidden="true"` and never the only place information appears. Cap device pixel ratio at 2. Pause rendering when the tab is hidden or the element is off screen. No post-processing, no bloom, no particles, no auto-rotate, no environment maps. Budget: 3D chunk at most 350 KB gzip.

## 10. Voice and copy

Plain, specific, active. Say what happened and what to do next. Examples: "We could not find a reporting date in this letter. Add it here." not "Oops, something went wrong." Sentence case. No exclamation marks. No emoji. No "AI-powered" or "magic". The agent says "I read the letter" and shows the source; it never claims certainty it lacks. All strings live in `frontend/src/copy/en.ts` and `src/config/messages.ts`.

## 11. Accessibility (WCAG 2.2 AA)

- Contrast: text 4.5:1, large text and control boundaries 3:1. Ratios above are the floor; do not lower them.
- Keyboard: every function reachable and operable by keyboard; logical focus order; visible focus ring (section 7); dialogs trap and restore focus.
- Meaning never by colour alone (status shapes plus text; hatch pattern in charts).
- Semantics: one `h1` per view, landmarks (`header`, `nav`, `main`), real `table` markup with `th scope`, form labels bound with `for`/`id`, errors tied with `aria-describedby`, status changes announced via `aria-live="polite"`.
- Motion: `prefers-reduced-motion` honoured everywhere; nothing flashes more than three times per second.
- `prefers-contrast: more`: `--rule` becomes `--ink-500`.
- Zoom and reflow: usable at 200% zoom and at 320px width without horizontal scroll (tables may scroll inside their own region).
- 3D: decorative only, text equivalents adjacent.
- Tooling: run axe against the built frontend in Phase 8; fix serious and critical issues.

## 12. Working inside Atlassian products

Bursar renders inside Jira's page frame, so it behaves like a good guest:
- Do not recreate Jira navigation, headers or the Atlassian blue. Our surface is the content area only.
- Follow product conventions users already know: labels above fields, `Esc` closes dialogs, primary action on the right in dialogs, links open in the same tab for Jira issues and a new tab for external sites.
- Follow Jira's light and dark mode (section 2). Respect its page padding (24px) and do not use `position: fixed` chrome.
- Keep the first paint fast (the page opens inside a busy product): initial JS at most 250 KB gzip; 3D loads after.
- Respect locale and time zone from `view.getContext()` for dates (format with `Intl`).
- Never ask for a login or leave the page for core tasks; everything runs as the viewing user.

## 13. Token file skeleton

```css
:root[data-scheme='light'] {
  --surface-page: #F3EEE4;
  --surface-raised: #FAF7F1;
  --surface-sunken: #E9E2D3;
  --rule: #CFC5B0;
  --ink-900: #1E2723;
  --ink-700: #3B4640;
  --ink-600: #505B55;
  --ink-500: #5F6B64;
  --clay-600: #A9481F;
  --clay-700: #8A3A18;
  --moss-700: #3A6249;
  --ochre-800: #7A5400;
  --ochre-400: #D9A23A;
  --madder-700: #972E2A;
  --teal-700: #2B5A5E;
}
:root[data-scheme='dark'] {
  --surface-page: #171C1A;
  --surface-raised: #1F2623;
  --surface-sunken: #121615;
  --rule: #35403B;
  --ink-900: #E9E4D8;
  --ink-700: #C5CCC4;
  --ink-600: #A3AEA6;
  --ink-500: #8C978F;
  --clay-600: #E08A5E;
  --clay-700: #EBA57F;
  --moss-700: #8DBB9B;
  --ochre-800: #E2B04A;
  --ochre-400: #B98425;
  --madder-700: #E58B84;
  --teal-700: #7FB5B8;
}
```

In dark mode the primary button text uses `--surface-sunken` (6.5:1 on the clay fill); define `--on-clay` per theme (`--surface-raised` in light, `--surface-sunken` in dark).

## 14. Design review checklist

- [ ] No item from section 1 appears.
- [ ] No hex or font name outside `tokens.css` and font imports.
- [ ] Status always shows shape plus text.
- [ ] Focus ring visible on every control, in both themes.
- [ ] Works with reduced motion and with WebGL disabled.
- [ ] Screenshot passes the squint test.
