---
name: Hetzner Cloud Radar
description: Independent live stock matrix for Hetzner Cloud, set as engraved rating plates on an anodised-black ground.
colors:
  copper: "oklch(0.72 0.14 35)"
  copper-lit: "oklch(0.8 0.12 35)"
  on-copper: "oklch(0.17 0.012 50)"
  ember: "oklch(0.7 0.15 30)"
  ember-fill: "oklch(0.215 0.04 30)"
  ember-edge: "oklch(0.29 0.06 30)"
  amber: "oklch(0.8 0.12 75)"
  engraved-white: "oklch(0.92 0.005 70)"
  status-absent: "oklch(0.52 0.004 250)"
  status-unknown: "oklch(0.6 0.005 60)"
  chart-available: "oklch(0.46 0.004 250)"
  anodised-ground: "oklch(0.15 0.004 250)"
  ground-recessed: "oklch(0.125 0.004 250)"
  ground-raised: "oklch(0.185 0.004 250)"
  plate: "oklch(0.21 0.004 250)"
  ink: "oklch(0.94 0.005 70)"
  ink-soft: "oklch(0.74 0.005 70)"
  ink-faint: "oklch(0.64 0.005 70)"
  hairline: "oklch(0.235 0.004 250)"
  hairline-strong: "oklch(0.31 0.004 250)"
  control-border: "oklch(0.5 0.004 250)"
typography:
  display:
    fontFamily: "Chivo, system-ui, -apple-system, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Chivo, system-ui, -apple-system, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Chivo, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.43
  body:
    fontFamily: "Chivo, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: "Chivo, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Chivo, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
  label-micro:
    fontFamily: "Chivo, system-ui, -apple-system, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "tnum"
  code:
    fontFamily: "Chivo Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
    letterSpacing: "0.02em"
  plate-code:
    fontFamily: "Chivo Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
    letterSpacing: "0.08em"
  figure:
    fontFamily: "Chivo Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.2
  stamp:
    fontFamily: "Chivo Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  sharp: "0"
spacing:
  hair: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.on-copper}"
    typography: "{typography.title}"
    rounded: "{rounded.sharp}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.copper-lit}"
    textColor: "{colors.on-copper}"
  button-ghost:
    backgroundColor: "{colors.anodised-ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sharp}"
    padding: "0 12px"
    height: "40px"
  button-ghost-hover:
    textColor: "{colors.copper}"
  chip:
    backgroundColor: "{colors.anodised-ground}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.label}"
    rounded: "{rounded.sharp}"
    padding: "0 12px"
    height: "32px"
  chip-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.anodised-ground}"
  dc-plate:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.ink}"
    typography: "{typography.plate-code}"
    rounded: "{rounded.sharp}"
    padding: "6px 8px 4px"
  stock-cell:
    backgroundColor: "{colors.anodised-ground}"
    textColor: "{colors.engraved-white}"
    rounded: "{rounded.sharp}"
    height: "24px"
    width: "32px"
  stock-cell-sold-out:
    backgroundColor: "{colors.ember-fill}"
    textColor: "{colors.ember}"
  rail-panel:
    backgroundColor: "{colors.ground-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sharp}"
    padding: "12px 16px"
  input-field:
    backgroundColor: "{colors.anodised-ground}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.sharp}"
    padding: "0 0 8px"
  nav-link:
    textColor: "{colors.ink-soft}"
    typography: "{typography.body-sm}"
  nav-link-current:
    textColor: "{colors.ink}"
---

# Design System: Hetzner Cloud Radar

## Overview

**Creative North Star: "The Rating Plate"**

Every datacentre and every server type reads like the engraved rating plate riveted to a piece of hardware: a short code, a measured value, a legend in warm white on anodised black. The surface is an instrument panel, not a dashboard. One dense matrix answers "can type X deploy in DC Y right now?" and everything else on the page (counters, supply bars, dispatches) is a supporting gauge mounted beside it.

Density is high but never below a legible, tappable floor. Hierarchy comes from size and weight in two faces of one family, from tonal steps of the ground (recessed, ground, raised, plate) and from hairline rules, never from colour washes or cards. Colour is rationed: copper means "you can act on this", ember means "sold out", amber means "limited". Nothing else is coloured.

The system rejects the five-separate-family-tables wire desk it replaces and the generic dark KPI dashboard. It also refuses any resemblance to Hetzner's own corporate brand; the site's independence must read at a glance.

**Key Characteristics:**
- Dark only. Anodised near-black ground with cool graphite steps; warm-white engraved legends.
- One matrix of every type against every datacentre, datacentres as sticky rating-plate column heads.
- Copper for actions, ember for sold out, amber for limited; nothing else carries hue.
- Chivo for words, Chivo Mono for codes, times, counts and measurements.
- Square corners everywhere; two rivet dots mark a plate.
- Stock always shown as glyph plus label, never colour alone.
- Motion is functional state only (hover colour shifts, popover open); reduced motion collapses all of it.

## Colors

A cold graphite instrument palette with warm-white legends and three rationed signal hues: copper for action, ember for sold out, amber for limited.

### Primary
- **Copper** (copper): the only action colour. Primary button fills (Subscribe, Snipe it on Radar, Snipe this), hover state of every link and ghost control, the current-page nav underline, focus ring (at 80% alpha), text selection and caret. On copper fills, text is **On-Copper** (on-copper), a near-black warm brown.
- **Lit Copper** (copper-lit): hover state of copper fills. It is lighter than copper: buttons brighten under the pointer, they do not darken.

### Secondary
- **Ember** (ember): sold out, everywhere. The sold-out glyph, the headline count, the Sold-out counter, the plate gauge fill, the sold-out segment of the supply bars and the 24-hour history strip, and error text.
- **Ember Tint** (ember-fill) with **Ember Edge** (ember-edge): the cell background and bottom rule of every sold-out matrix cell, so sold-out runs read as a dark red band across the grid.

### Tertiary
- **Amber** (amber): limited. The limited glyph, the Limited-today counter when non-zero, the limited segment of the supply bars.

### Neutral
- **Anodised Ground** (anodised-ground): page background, html, sticky table heads, theme-color and color-scheme. The base of the world.
- **Recessed Ground** (ground-recessed): the step below ground, for wells.
- **Raised Ground** (ground-raised): rail panels (supply, recent dispatches) and matrix row hover.
- **Plate** (plate): the top tonal step. Datacentre plates, the cell popover, the snipe prompt, the chart tooltip, and the hover/open state of a stock cell.
- **Ink** (ink): primary legends, codes, headings, pressed-chip fill.
- **Ink Soft** (ink-soft): secondary text, specs, labels, unpressed chips, nav links at rest.
- **Ink Faint** (ink-faint): tertiary text such as column heads, chart ticks and the footer disclaimer. Still AA on the ground.
- **Engraved White** (engraved-white): the available glyph. Available is the normal state and stays neutral.
- **Absent Graphite** (status-absent) and **Unknown Grey** (status-unknown): not-offered and unknown glyphs.
- **Chart Graphite** (chart-available): the available segment of the supply bars.
- **Hairline** (hairline): row rules inside a family. **Hairline Strong** (hairline-strong): family group rules, panel and plate borders, masthead and section rules, ghost and chip borders, the empty track of the plate gauge.
- **Control Border** (control-border): input underlines and the rivet dots.

### Named Rules
**The Copper Means Act Rule.** Copper appears only on things the visitor can act on, plus focus, selection and the brand mark's single blip. Pressed filter chips use ink, not copper; states are never copper.

**The Ember Is Sold Out Rule.** Ember is the one sold-out colour across matrix, counters, gauges, chart and history strip. Sold-out cells add the ember tint and ember edge; no other state gets a cell fill.

**The Neutral Available Rule.** Available is the expected state, so it is engraved white, not green. Only exceptions (limited, sold out) carry hue.

## Typography

**Display Font:** Chivo (with system-ui, -apple-system, sans-serif)
**Body Font:** Chivo
**Label/Mono Font:** Chivo Mono (with ui-monospace, SF Mono, Menlo, monospace)

**Character:** A sturdy industrial grotesque for every word, paired with its own monospace for every value. The pair reads like stamped legends on a plate: the same family, two registers. Body sets tabular figures globally.

### Hierarchy
- **Display** (800, 1.875rem from 640px up, 1.5rem on phones, 1.2): the one page headline, the live sold-out sentence. The leading count is set in ember.
- **Headline** (700, 1.375rem, 1.2): section titles such as Subscribe to dispatches and shared section headers.
- **Title** (700, 0.875rem): rail panel titles and primary button labels.
- **Body** (400, 1rem, 1.55, capped near 48 to 68ch): explanatory prose.
- **Body Small** (400, 0.875rem): matrix text, nav links, footer, snipe prompt.
- **Label** (400 to 500, 0.75rem): specs, counter captions, legends, column heads, chips.
- **Label Micro** (400, 0.625rem, tabular): chart ticks and stat lines only.
- **Code** (Chivo Mono 600, 0.875rem, +0.02em): server type codes and family codes.
- **Plate Code** (Chivo Mono 600, 0.875rem, +0.08em): datacentre codes on rating plates.
- **Figure** (Chivo Mono 600, 1.375rem): summary counters.
- **Stamp** (Chivo Mono 400, 0.75rem): observed times, dispatch timestamps and durations, sold/offered ratios.

### Named Rules
**The Two Faces Rule.** Chivo sets UI and prose. Chivo Mono sets only codes (server type, family, datacentre), timestamps, counts and measurements. A word that is not a value is never mono.

**The Size And Weight Rule.** Hierarchy is carried by size and weight within these two faces. No eyebrows or kickers above headings, no tracked-uppercase labels, no third face.

**The Glyph Face Rule.** Stock glyphs (● ◐ ■ · ○) are set in the system font because Chivo does not draw those shapes. Every glyph carries the glyph treatment and is paired with a text label (visible in legends, screen-reader text in cells).

## Layout

The home page is a full-bleed instrument up to 1440px: a 56px masthead, a summary row (headline sentence plus four counters, then family filter chips with the legend at right), then a two-column grid at 1024px and up of the matrix (flexible) and a 340px rail (snipe prompt, supply, recent dispatches), with the subscribe section below a strong rule. Interior pages use the shared frame at a narrower 64rem measure with the same masthead and footer.

Spacing is built on 4px with an 8px rhythm: 8, 16, 24, 32 and 48px carry structure (section gaps, rail gaps, the 48px gap between headline and counters), 4 and 12px carry inner padding of plates, chips and rows. Side padding is 16px on phones and 32px from 640px, always respecting safe-area insets.

Breakpoints are 640px (family column and fixed table layout appear, DC tabs disappear), 768px (observed time moves into the masthead) and 1024px (rail beside matrix, nav inline in the masthead).

### Named Rules
**The One Matrix Rule.** Every server type sits on one screen in one table, grouped by family: a rowspan family column from 640px up, a family header row on phones. Never split families into separate tables.

**The Target Floor Rule.** Matrix rows and cell buttons are at least 24px tall and 32px wide (WCAG 2.2 target size). Density yields to this floor, never the reverse. Chips are 32px, masthead and primary controls 40px or more.

**The One Datacentre On Phones Rule.** Below 640px one datacentre column owns the screen, chosen by DC tabs that reuse the chip. Family chips filter whole family groups at every width; filtering never reflows the table into cards.

## Elevation & Depth

Depth is tonal, not shadowed. Four ground steps (recessed, ground, raised, plate) separated by hairlines make the stack: the ground holds the matrix, raised panels hold the rail, plates sit on top. The only true shadow belongs to transient overlays: the cell popover floats on a soft black drop so it detaches from the grid.

### Shadow Vocabulary
- **Overlay drop** (`box-shadow: 0 8px 24px oklch(0 0 0 / 0.5)`): the cell popover only.

### Named Rules
**The Tonal Stack Rule.** Resting surfaces never cast shadows. A surface rises by stepping to the next ground tone and taking a strong hairline border.

## Shapes

Everything is square: buttons, chips, plates, panels, inputs, popovers, gauges, legend swatches. Borders are 1px hairlines; the current nav item takes a 2px copper underline and inputs a 2px underline. The plate gauge is a 4px flat bar. The only curves in the system are the round stock glyphs, the brand mark's circles and the 3px rivet dots.

### Named Rules
**The Square Corner Rule.** Corner radius is zero everywhere. No rounded variant exists.

**The Rivet Rule.** Two 3px rivet dots in control-border, inset 4px from the top corners, mark a plate. Plates are only the datacentre column heads, the cell popover and the snipe prompt. Panels, chips and buttons never get rivets.

## Components

### Buttons
Plain, square, decisive.
- **Shape:** square (0).
- **Primary:** copper fill, on-copper text, Chivo bold 0.875rem, 40px tall in the masthead and rail (44px on the subscribe form), 16px side padding (12px on phones). The compact popover variant is 28px tall in 0.75rem.
- **Hover / Focus:** fill brightens to lit copper with a colour transition; focus is the global 2px copper ring at 2px offset.
- **Ghost:** transparent with a strong hairline border, ink text in Chivo regular; hover turns border and text copper. Used for Account and secondary actions.
- **Text link:** ink-soft or ink, underline offset 4px, copper on hover.

### Chips
- **Style:** square, 32px tall, 12px side padding, 0.75rem medium, strong hairline border, ink-soft text.
- **State:** pressed is an ink fill with ground-coloured text (aria-pressed); unpressed hover goes copper. Used for family filters and, on phones, datacentre tabs. Single-select.

### Cards / Containers
- **Corner Style:** square.
- **Background:** raised ground for rail panels; plate for the snipe prompt.
- **Shadow Strategy:** none at rest (see Elevation & Depth).
- **Border:** 1px strong hairline; internal dividers in hairline.
- **Internal Padding:** 16px horizontal, 12px vertical (16px on the snipe prompt).

### Inputs / Fields
- **Style:** no box. Transparent field with a 2px control-border underline, ink text, faint placeholder.
- **Focus:** underline turns copper.
- **Disabled:** 50% opacity. Checkboxes use the native control tinted copper.

### Navigation
- **Style:** masthead links in Chivo 0.875rem, ink-soft at rest, ink on hover. The current page is ink semibold with a 2px copper underline that sits on the masthead rule. Below 1024px the nav drops to its own scrollable row inside the masthead.

### Datacentre Rating Plate
The signature component and sticky column head of the matrix. Plate tone, strong hairline border, two rivets. Datacentre code in plate code type, centred; beneath it a 4px gauge whose track is hairline-strong and whose fill is ember to the sold-out share; beneath that "n/m sold out" with the ratio in stamp mono. City and country ride in the title and screen-reader text.

### Stock Cell
A full-width 24px button per type and datacentre, holding one stock glyph. Hover or open steps the cell to plate tone; the row highlights in raised ground. Sold-out cells carry the ember tint and edge. Not-offered cells are inert and show only the absent dot. Activating a cell opens the popover plate: type code, datacentre, the 24-hour history strip, the state summary, a copper Snipe this action when sold out, and family/datacentre email toggles.

### Summary Counters
Mono figure over a Chivo label, each with a 1px strong hairline on its left. Limited and sold-out counters take amber and ember only when non-zero.

### Brand Mark
**Afterglow.** A 5×5 radar scope drawn in the stock-glyph alphabet: beam pointing north-east, cells behind it decaying from ● through ◑ to ○, unswept cells as ·, the centre ● as the observer, one copper ■ as the blip. The site inlines it (brand-mark component) in ink with the copper blip so it follows the dark theme rather than the OS colour scheme. Source files remain in public/brand/ (mark.svg, which follows prefers-color-scheme; logo-light.svg and logo-dark.svg, the stacked lockup in outlined IBM Plex Mono), with src/app/icon.svg and favicon.ico as the ink tile. Use the full mark at 48px and up where shapes must resolve (the masthead uses it at 28px beside the wordmark). Never recolour the trail, add a beam line or range rings, or rotate the mark.

### Exceptions
- **Email templates** keep the previous light paper theme and IBM Plex stacks on purpose (email clients, inbox legibility). They are outside this world; do not port them to dark, and do not bring their palette back to the site.
- **Open Graph image** cannot use CSS custom properties, so it carries sRGB hex peers of the ground, ink, ink-soft, ink-faint and copper tokens. Keep those peers in step with the tokens.

## Do's and Don'ts

### Do:
- **Do** keep every server type in one matrix against every datacentre, with datacentre rating plates as sticky column heads.
- **Do** hold matrix rows and cell targets at 24px minimum height, even when it costs density.
- **Do** reserve copper for actions (primary fills, hover, current nav, focus) and ember for sold out, including chart segments and the ember tint on sold-out cells.
- **Do** set codes, timestamps, counts and measurements in Chivo Mono, and everything else in Chivo.
- **Do** pair every stock glyph with a label and set glyphs in the system font.
- **Do** build depth from the four ground tones and hairlines; keep corners square.
- **Do** space on the 4px base with 8px structural steps (8, 16, 24, 32, 48px).

### Don't:
- **Don't** add a light theme or prefers-color-scheme switch to the site; it is dark only.
- **Don't** round any corner.
- **Don't** put rivets on anything that is not a plate (datacentre heads, cell popover, snipe prompt).
- **Don't** put eyebrows or kickers above headings, or use tracked uppercase labels for hierarchy.
- **Don't** use copper for status, or colour the available state green.
- **Don't** split the matrix into per-family tables or reflow it into cards on phones.
- **Don't** cast shadows from resting surfaces.
- **Don't** mimic Hetzner's corporate brand.
