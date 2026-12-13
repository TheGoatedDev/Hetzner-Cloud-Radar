---
version: 1
slug: "interior-pages"
primary_target: "src/app/servers/[code]/page.tsx"
related_targets: ["src/app/dispatches/page.tsx", "src/app/methodology/page.tsx", "src/app/unsubscribe/page.tsx", "src/app/sign-in/page.tsx", "src/app/snipes/page.tsx", "src/app/snipes/new/page.tsx", "src/app/account/page.tsx", "src/app/account/connections/page.tsx"]
---

# Interior pages

Scope: every route except `/`. Modes: Operate (server detail, snipes, forms), Read (methodology, dispatches). Extends the shipped Rating Plate world; no new world. Approved previews: `.impeccable/mocks/interior/*.html` (user picked "build all as shown", 2026-12-13, and kept the explicit "Unsubscribe from everything" button).

## Direction contract

THESIS: Interior pages are the same instrument panel as home: a 1440px frame, a 340px rail, counters instead of kickers. Refuses the narrow 64rem wire-desk column with right-side kicker labels and tracked-uppercase tags.

OWN-WORLD: Anodised ground, raised rail panels, plates only for the datacentre heads and snipe prompts, Chivo words, Chivo Mono values, copper only on actions, ember only for sold out, square corners.

STORY: A visitor lands on a server type, sees which datacentres can take it now and how often each sells out, and snipes or subscribes from the rail. Account surfaces read as calm forms with the consequence spelled out beside them.

FIRST VIEWPORT: PageHead (h1, lede, counters at right), then main column plus rail. Server detail: DC plates as column heads over one metrics table.

FORM: Rating Plate extension of the home surface (local extension: concept-seed is not run for it, per new-work). Inherits the home roll, seed:599011c06562673c

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
