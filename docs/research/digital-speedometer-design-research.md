# Digital Speedometer Design Research

**Form, space, colour and popularity on rectangular phone displays**
Research brief for the Omni Pace redesign · 24 December 2026

> **Scope.** This document studies digital speedometer interfaces for phone screens and other rectangular displays. It combines (a) a pixel-level audit of the live Omni Pace build at 852×393 CSS px, (b) interface and legibility guidance from automotive HMI sources, (c) a snapshot of popular speedometer apps and reference displays, and (d) original wireframes and palette analysis. It is desk research: no formal driver study was run and store figures are point-in-time observations.

---

## Contents

1. [Executive summary](#1-executive-summary)
2. [What people use — and what is popular](#2-what-people-use--and-what-is-popular)
3. [Audit of the current landscape layout](#3-audit-of-the-current-landscape-layout)
4. [Space and legibility: how big the numbers need to be](#4-space-and-legibility-how-big-the-numbers-need-to-be)
5. [Layout options for a 2.17:1 screen](#5-layout-options-for-a-2171-screen)
6. [Colour, contrast and themes](#6-colour-contrast-and-themes)
7. [Typography, density and aesthetic direction](#7-typography-density-and-aesthetic-direction)
8. [Recommendations for the Omni Pace redesign](#8-recommendations-for-the-omni-pace-redesign)
9. [Limitations and what to test next](#9-limitations-and-what-to-test-next)
10. [References](#10-references) · [Image credits](#image-credits)

---

## 1. Executive summary

**The core problem is not the theme system — it is the allocation of pixels and attention.**

- **A circular instrument is a poor fit for a 2.17:1 rectangle.** At 852×393 the current gauge is a 373×373 square inside a 454×373 pane. The circle uses 64.5% of that pane; **21.5% of the dial's square is outside the ring**, and **35.6% of all content pixels** go to the dial circle. The map is only 254px tall. (Figure 1)
- **The hierarchy is inverted for a speedometer.** Pace gets a 93px numeral; speed — the value a speedometer exists to report — is a 31px pill at the rim. The needle is a trend cue, not a precise readout. ([Figure 1](#3-audit-of-the-current-landscape-layout))
- **Most labels are technically present but not glanceable.** Dozens of secondary labels and notes use 7–9px type. On an iPhone 16-class screen that subtends roughly **5–10 arcminutes at 40–70cm**, versus ISO 15008's recommended **20′** and minimum **12′** effective character height. ([Figure 2](#4-space-and-legibility-how-big-the-numbers-need-to-be))
- **The market is digital-first.** The most visible phone speedometers are giant-number apps with HUD modes, trip stats and optional dial skins. Examples checked in December 2026 include Speedometer» (4.8★, 52K ratings) and two Google Play listings showing **10M+ downloads**. A dial is a *mode or identity*, not the default layout. (§2)
- **Automotive guidance converges on the same rules:** one task should take glances of **≤2 s** each and **≤12 s** total [1]; body text at least **24dp** on Android Auto with smaller subtext only for non-crucial info [5]; **4.5:1** contrast for normal text; **negative polarity (light on dark) at night**; **76×76dp** automotive touch targets [4,6]. Condensed into a phone context: fewer labels, much bigger type, fewer taps.
- **The three themes are a strength but currently act like three separate designs.** The teal family is used for *pace*, *demo state*, *map icon* and *water*. Cream's muted/dim text fails WCAG AA (4.00:1 and 2.52:1). The "hot zone" uses warning-adjacent colour decoratively. Fix the roles, not the mood. ([Figure 4](#6-colour-contrast-and-themes))
- **Recommended direction:** stop forcing a full circle into the default landscape view. Adopt a **rectangular twin-readout pane + full-height map** (Option B), or a **wide ribbon arc + pace band** if a speedometer-like sweep must stay (Option C). Keep today's dial as an optional **Classic** mode. Both new options let speed and pace both be true hero numerals (≥84px at 852×393) and give the map the full column height. ([Figure 3](#5-layout-options-for-a-2171-screen))

> **One-line brief for the next build:** *one glance = two huge numbers (speed, pace) + a full-height map; everything else is secondary, in a reserved rail.*

---

## 2. What people use — and what is popular

"Popular" here means **patterns visible in widely downloaded apps, shipping vehicles and current guidance** — not a controlled market survey. Store figures are snapshots from 24 December 2026.

### 2.1 Phone speedometer apps

| Pattern | Evidence / examples | What it gets right | What it costs |
|---|---|---|---|
| **Giant numeral + unit + HUD** | Speedometer» markets a "super-large, simple speed display", "extra-large, high-contrast" display and a windshield HUD mode; 4.8★ from 52K ratings on the US App Store [9]. Speedometer PRO describes digital speed as "big numbers at a glance" and recommends simple bold numerals for HUD reflection [12]. | Fastest possible read of the exact value; works on a mount, at night via HUD mirror, and as a secondary display. | Almost no trend information; at a glance the user cannot tell acceleration/deceleration from the number alone. Easy to look generic. |
| **Big number + trip dashboard** | GPS Speedometer – Odometer App (Tech 4 All Apps): 10M+ Google Play downloads and ~202K reviews; listing advertises digital & analog modes, HUD, speed alerts, trip history, themes and portrait/landscape [10]. DigiHUD: 10M+ downloads, 4.3★ with ~78.6K reviews in Google Play search as of 24 Dec 2026 [11]. | Combines the instant number with distance, time, average and max; users expect trip stats, units and orientation support. | Dashboard/chrome competes with the number; many apps rely on ads or subscriptions. |
| **Classic dial, with digital as a mode/theme** | Multiple free iPhone speedometer apps offer an analog dial and a plain-number alternative [13]; Speedometer PRO also offers an analog dial and says many drivers find a needle faster for rough trend and peripheral reading [12]. | Familiar; angle can be read peripherally; attractive retro/automotive identity. | On phones the dial typically consumes the screen or shrinks numerals; precision requires a digital sub-readout; details crowd at small sizes. |
| **Retro / single-colour digital** | Physical history is instructive: 1980s–90s VFD clusters used one phosphor colour and a huge centred speed digit with smaller side data; the 1992 Fiat Tempra cluster uses segmented orange/amber digits and bar graphs on black. | One clear idea; high contrast; strong nostalgia and distinctiveness. | Usually low information density; multi-colour modern "retro" skins can lose the very restraint that made the originals readable. |
| **Navigation-style split screen** | Modern cars such as Polestar 2 and Tesla Model 3 rely on a wide, sparse display or a large split canvas where map/car visual occupies most of the area; Polestar's driver display is shallow and wide with generous spacing. | Context lives in the map; chrome is minimal; map gets prime pixels. | Speed may be small or absent from the main canvas; not a direct template for a phone with no steering-wheel display or dedicated cluster. |

**Takeaway.** A phone speedometer is expected to do three things instantly: **show the number, show units/state, and (for a driving tool) show trip context**. The catalogue of popular apps is dominated by **large-type digital layouts**; analog dials survive as a "look" or secondary mode. Omni Pace's decision to make **pace** a hero is genuinely differentiated, but it currently makes the speedometer's primary value a small pill and spends the largest pixel share on a 270° circular container. The differentiation is worth keeping; the container is not.

### 2.2 Reference displays worth looking at

The photos below are used as form/aesthetic references, not as claims about their software quality. More pictures are in the image credits.

| Reference | What to borrow | What not to copy blindly |
|---|---|---|
| ![Polestar 2 cabin showing shallow driver display and portrait centre screen](images/polestar-2.webp) | **Polestar 2** — a shallow, wide driver display with a handful of items and lots of spacing. One accent colour (the green outline) is a single highlight, not a rainbow. | The driver display sits behind the wheel and is only one of two screens; on a phone the "shallow" idea only works if secondary stats move out of the way. |
| ![Audi Virtual Cockpit with two round dials and a central map](images/audi-virtual-cockpit.webp) | **Audi Virtual Cockpit (A4 B9)** — shows that round instruments can live inside a rectangular panel when they are **balanced**: two rings framing a central map. The speed "0 km/h" is large inside the right ring, so the needle is backed by a digital number. | Two large rings only work because the screen is large and viewed from behind the wheel; a phone cannot afford the same dead area. |
| ![Tesla Model 3 centre touchscreen showing a split car visual and map](images/tesla-model-3-screen.webp) | **Tesla Model 3** — large landscape canvas, big map, very little chrome; two or three zones, not ten cards. | Speed is not the visual centre of this screen; the car visual and map are. A phone speedometer still has to be a speedometer first. |
| ![Green vacuum fluorescent digital speedometer reading 0 MPH](images/vfd-cluster.webp) | **VFD cluster (Mercury Grand Marquis)** — one phosphor colour, black background, huge centred speed, secondary data much smaller. Colour is used as emphasis *and* meaning. | Low information density; some indications are colour-only. Do not let "retro" become an excuse for tiny labels. |
| ![Fiat Tempra 1992 digital dashboard with amber segmented digits and bar gauges](images/fiat-tempra-1992.webp) | **Fiat Tempra (1992)** — segmented digits, amber/orange on black, bar graphs for rpm, warning lamps distinct from data. The lineage behind the Cream Retro palette. | The physical cluster has a dedicated housing and no touch interaction; phone UI also needs touch-safe controls. |

**A note on automotive minimalism.** Polestar, Audi and Tesla photos show that premium interiors tend to win through **restraint** — neutral surfaces, generous spacing, and only one or two saturated accents — while retro digital clusters win through **a single strong idea** (one phosphor colour, one giant speed digit). The current Omni Pace look takes elements from both (dials, neon accent, HUD chips, stats, map) without fully committing to either. That is why it can feel busy even though each element is carefully styled.

---

## 3. Audit of the current landscape layout

![Annotated audit of the current Omni Pace landscape layout](images/audit-current.webp)

*Figure 1 — the live dashboard measured at 852×393 CSS px (2× capture). Source: author's capture of the Crystal Night theme; measurements from the CSS/DOM.*

### 3.1 Pixel budget (852×393 CSS px)

| Region | Size / area | Share of content | Notes |
|---|---:|---:|---|
| Content box (after gutters) | 824×373 = 307,352 px² | 100% | 14px side gutters, 10px top/bottom |
| Left pane | 454×373 = 169,446 px² | 55.1% | Grid track 1.12fr |
| Gauge square | 373×373 = 139,129 px² | 45.3% | Container square; dial is a circle inside it |
| **Dial circle** | π·186.5² ≈ 109,294 px² | **35.6%** | 78.54% of the gauge square; 64.5% of the left pane |
| Inside gauge square, outside circle | ≈ 29,835 px² | 9.7% | 21.5% of the gauge square; corners hold brand/floating control, not data |
| Map card | 357×254 = 90,678 px² | 29.5% | 254px = 68% of the 373px side height; trip card sits below it |
| Trip panel | 357×111 = 39,627 px² | 12.9% | Four stats + reset + START/STOP |
| **Pace numeral** | 93.3px font (25cqw of 373) | — | Hero readout |
| **Current speed numeral (pill)** | 31.0px font (8.3cqw) | — | Less than one-third of pace |
| Trip values | 24.3px font (6.8cqw of side width) | — | Four values; "km/h" repeated twice |
| Dial numerals | 19.9px rendered (32 SVG units × 373/600) | — | 0, 20, … 120 |
| Labels, units, microcopy | 7–11.4px | — | ~12 distinct instances below 12px |
| Touch heights | theme 36px · recenter 30px · toast action ≈25px · START/RESET 46px | — | Two primary controls pass 44px; utility controls do not |

### 3.2 What is actually wrong

1. **Round peg, rectangular hole.** The dial is drawn as a full 270° circle inside a square. 21.5% of that square is outside the circle. The brand and theme button use some of those corners, but the instrument pays a large area tax for empty geometry. At phone scale this is the main source of "wasted" space. A circular dial made sense when the instrument *was* a physical circle behind a steering wheel; on an edge-to-edge rectangle it is a choice, not a constraint.
2. **Too many concentric boundaries.** The eye crosses rim, tick field, track arc, progress arc, label ring, inner disc edge, decorative inner ring, disc gradient and needle glow. These are all circles around the same centre. The design reads as a target rather than a hierarchy. On the positive side, the rounded shape is recognisably an instrument; the recommendation is to reduce rings, not to remove all curvature.
3. **Speed is demoted in its own speedometer.** The needle gives approximate speed; the pace disc gives exact pace at 93px; speed appears as a 31px pill at the bottom rim. A driver scanning for "how fast am I going?" has to decode an angle or find a small number. In the most popular giant-number apps, the exact number is the largest pixel object on the screen. Omni Pace can make pace co-primary, but it should not make speed a secondary decoration.
4. **Micro-type is doing informational work.** `MIN / KM`, `SEC / KM`, `LOWER IS FASTER`, `GPS LOCK · ±4 M`, `DIST`, `TIME`, map coordinates, theme name and attribution all sit between roughly 7 and 10px. These look sharp on a desktop screenshot and become texture at arm's length in a moving car. Section 4 quantifies this. Only attribution and purely decorative labels should be allowed to be fine print.
5. **The map is crowded.** The map is the largest content asset in the right column but gets 254px of height (on a 393px screen) and shares it with top tags, status chip, compass, coordinates, heading, attribution, hint, gradient overlay and recenter button. On the recommendation in §5 it becomes a full-height column, with map controls reduced to two or three persistent items plus an expandable details sheet.
6. **The stats card is overbuilt for four numbers.** Four values in 111px with repeated units and four vertical dividers; it works, but it uses a full card of space for info that can fit in a 40–48px rail. Moving stats to a rail frees ~70px of height for the map while keeping the same data.
7. **Floating controls reveal the missing grid.** The theme button (requested, and a good feature) is 36px tall, overlaps the dial rim in landscape, and had to be moved below the dial in portrait so it would not cover the speed pill. That is a symptom: there is no reserved utility zone. Give theme, reset, and secondary controls a permanent 44px+ rail or corner cell.
8. **Aesthetic reads as "sci-fi HUD" more than "instrument".** Glows, gradient arcs, pill-shaped readouts, all-caps letterspaced labels and a mix of panel radii accumulate. It is not ugly, but it lacks a single strong organising idea. The reference photos in §2 are calmer: a neutral field, one dominant element, one accent, much less chrome.

### 3.3 What is worth keeping

- **The themes.** They are distinctive and requested. Cream Retro in particular has a point of view.
- **The pace concept.** Making time-per-km co-primary is a real differentiator and grounded in driver-judgement research on "paceometers" [14].
- **The live vector map.** It is good and now has proper theming, gesture handling and follow/recenter behaviour. It simply needs a column of its own.
- **The sensor/state model.** Accuracy, staleness and demo/live handling are solid; they need simpler presentation, not a rewrite.
- **The overall dark-theme craft.** Contrast on large numerals is strong (Crystal ink/bg 18.4:1; pace accent on its disc 13.7:1). The problem is sizes, roles and hierarchy, not basic legibility of the hero numbers.

---

## 4. Space and legibility: how big the numbers need to be

![Chart comparing current element sizes with ISO 15008 angular thresholds at 400 mm and 700 mm](images/legibility-budget.webp)

*Figure 2 — current type sizes converted to angular cap height at two plausible phone-mount distances. Author's calculation; thresholds as reported in Reimer et al. [2].*

### 4.1 The calculation

ISO 15008 rates effective character height by visual angle — `≥20′` recommended, `≥16′` acceptable, `≥12′` minimum for modest reading demands (as summarised in [2]; the standard itself is paywalled [15]). Angular size shrinks with distance, so a CSS pixel is *not* a fixed legibility unit.

For an iPhone 16-class display (≈71.6mm wide, 393 CSS px wide), one CSS px ≈ **0.182mm**. Assuming cap height ≈ 0.70em:

- At **400mm** (vent/dash mount): 1 CSS px ≈ 1.57′. Recommended 20′ cap height needs ≈ **18.2px font**; minimum 12′ needs ≈ **10.9px**.
- At **700mm** (phone mounted near the windscreen base, closer to road-view focus): recommended 20′ needs ≈ **31.9px**; minimum 12′ needs ≈ **19.2px**.

These are character-height thresholds; legibility in a car also has to survive glare, vibration, windscreen reflections, brief glances and older eyes — so treat the minimum as a floor, not a target.

### 4.2 What the current design passes

- **4 of 11 measured text roles** meet the recommended 20′ at 400mm: pace numeral, speed pill, trip values and dial numerals.
- At **700mm**, only the **pace numeral** stays in the recommended band. The 31px speed pill falls to 19.4′ (the 16–20′ "acceptable" band), and trip values and dial numerals land in the 12–16′ "minimum" band.
- **Only the 11.4px pace unit reaches the 12′ minimum at the closer distance** (12.5′ at 400mm, 7.1′ at 700mm). Every other label-sized element falls short at 400mm: coordinates 11.0′, map/status text and theme name 9.9′, pace note 9.6′, trip/map labels 8.8′, fine print 8.2′.
- Micro labels are therefore **decorative/fine print**, not glanceable information. That is acceptable only if the interface does not rely on them to interpret the numbers.

### 4.3 Practical type budget for a phone dashboard

| Role | Current | Suggested target | Why |
|---|---|---|---|
| Speed hero numeral | 31px | **≥84px at 852×393** (96–120px ideal) | Must be readable in one glance, even with vibration; matches market norm |
| Pace hero numeral | 93px | **≥84px** (up to ~116px, flexible) | Co-primary differentiator; near-equal weight to speed |
| Units (KM/H, SEC/KM) | 9–11px | **18–24px** | Units must be read with the number; not fine print |
| Essential labels (SPEED, PACE, GPS state) | 7.5–9px | **15–18px** (18px is the 20′ recommended size at 400mm; 13px absolute floor) | At 400mm, 12′ minimum ≈11px, 16′ acceptable ≈14.6px, 20′ recommended ≈18.2px. Use fewer labels, then size them properly. |
| Trip values | 24px | **≥24–30px** in a surface rail | Secondary but still driving data |
| Trip labels/units | 8px / 7.5px | **13–14px** labels, **15–16px** units | At the minimum/acceptable end at 400mm; drop repeated units |
| Map labels/coords | 7.5–10px | Coordinates **14–16px** in a strip or details sheet; attribution may remain fine print | Coordinates are reference data, not at-a-glance; attribution is legally required fine print |
| Purely decorative microcopy | 7–9px | **Remove or enlarge + demote** | Every extra word is glare and clutter |

**If the user mounts the phone at 70cm, the same rules demand larger text than at 40cm.** The interface cannot know the distance; the safe choice is to reduce the number of labels and make the remaining ones large enough for the closer-to-recommended end of the range.

### 4.4 Touch and controls

- Apple HIG uses a **44×44 pt** minimum hit target [7]; Android Material uses 48dp; **Android Automotive** requires **76×76dp** and at least ~23dp between targets [4,6]. A phone in a car is somewhere between these worlds, but **smaller than 44×44 px CSS is clearly too small for a moving vehicle**.
- Current: theme 36px, map RECENTER 30px, toast action ≈25px high; START and RESET are 46px. The theme and recenter controls should expose a **44–48px hit area** (visual can remain compact) and move into a stable rail/utility zone.
- **Glance budget:** NHTSA recommends secondary tasks be designed so glances are **≤2s each and ≤12s cumulative** [1]. This does not regulate a phone speedometer app, but it is a sensible north star: the driver should get speed + pace in one glance, with a second glance only for trip/map detail. Every extra chip, micro-label or animated loop spends that budget.

---

## 5. Layout options for a 2.17:1 screen

![Four layout wireframes compared: current dial, twin readout, ribbon arc, map-first](images/layout-concepts.webp)

*Figure 3 — four structural directions drawn at the same landscape aspect. Author's wireframes; B is the primary recommendation, C is the closest alternative that preserves a round-trip speed arc. Wireframe labels are intentionally schematic; use the type budget in §4.3 for production sizes.*

### 5.1 Option comparison

| Option | Pixel logic | Glanceability | Identity | Verdict |
|---|---|---|---|---|
| **A. Current concentric dial + map** | 373px circle in 373px-tall pane; map 254px high | Speed secondary; pace dominant | Strong, distinctive, already built | Keep as **Classic mode**; not default |
| **B. Twin readout + full-height map** ★ | Left 56% = two 84–110px numbers + 44px stats rail + 44px actions; right 44% = map at 100% height | Speed and pace both read as numbers immediately; map context large | New identity needed: typography, accent rules, subtle track lines | **Recommended default** |
| **C. Ribbon arc + pace band + map** | Wide shallow arc (~150px) across pane; 72–80px speed hero inside; pace band below; map 100% height | Keeps angle/motion cue; both metrics numeric | Closest to original "km/h on outside, pace inside" brief | **Recommended if the arc metaphor is non-negotiable** |
| **D. Full-bleed map + floating pod** | Map 100%; 300×150px pod floats over map | Fast numbers, but pod covers map and fights bright tiles | Closest to modern EV navigation screens | Optional **Map focus** mode, not default |

### 5.2 Why Option B is the safest primary

- **No dead corners.** The left pane is fully used by two columns, a stat rail and an action rail; the right column uses 100% of available height for the map. Both of the app's differentiators — pace plus live map — get more room than today.
- **Hierarchy becomes explicit.** Speed and pace share the same size and weight; accent colour differentiates them, not scale. A driver can glance at "68" or "54" in one fixation. Sub-labels and units become secondary but remain large.
- **Map-first is still possible** without sacrificing the readout: the map is 44% of the width and 100% of height — visually much larger than today's 254px-tall panel — while the two floating chips can collapse to two small chips and one attribution line.
- **It scales down.** At 852×330, the two heroes can remain ~76–84px, or degrade gracefully to 64px, while preserving both numbers and the map. At desktop widths, cap the whole layout around 1440–1600px and let the map grow; no 760px circular dial.
- **Controls get a permanent home.** Left pane bottom row: theme button, reset, START/STOP. In portrait, the same rows stack below the readout pane. No absolute-positioned float over data ever again.

### 5.3 If the "outer km/h ring / inner pace" idea must stay

Use **Option C**:

- Replace the 270° full circle with a **wide shallow arc band** across the top of the readout pane: outer scale 0–120 km/h, a thick gradient progress arc, a marker dot/needle at the current speed. It keeps the "outer ring" concept (the speed scale is still outside) and the motion cue, but uses the rectangle's width and frees all four corners.
- Put the speed number **inside** the arc (72–80px) — not just a needle — as Audi does with the digital speed inside its right dial.
- Put pace in a full-width band below the arc: large numeral, teal accent, unit at ≥18px. It becomes the "inner" companion readout rather than a disc trapped inside a ring.
- Keep a compact action/stat rail at the bottom. Map gets 100% of the right column height.

This is the best compromise if "it must still look like a gauge" is a product requirement. Option B is cleaner and uses space even better.

### 5.4 Responsive rules

- **Landscape 852×393 (primary):** Option B, map full-height. Target hero numerals 96–120px; stats rail ≤48px; controls ≥44px hit targets.
- **Short landscape 852×330 (Safari chrome visible):** same structure; allow hero numerals to drop to ~72–80px; keep units ≥16px; no controls below 44px; never shrink to 7px labels.
- **Portrait 393×852:** stack readout pane (speed/pace side by side), then map, then trip/actions. Reserve a normal flow row for the theme button — do not float it over a dial. Reduce decorative map overlays; move coordinates into a details/expandable strip.
- **Desktop / wide:** cap content ~1440–1600px; map can be ~45% width; do not allow the readout pane to grow into a giant empty card.
- **Radius & spacing system:** two radii (card ~20px, control ~12–14px, pills for status only), 8px spacing scale, no control overlapping another panel's data. The current mix (22/20/20/14/12/999px) contributes to the "assembled from widgets" feel.

---

## 6. Colour, contrast and themes

![Palette and contrast audit of the three themes](images/theme-palettes.webp)

*Figure 4 — current theme tokens, measured contrast ratios and a proposed role discipline. Contrast values computed with the WCAG 2.2 formula; tokens captured from the live CSS.*

### 6.1 What works

- **Contrast of the hero numbers is strong.** Crystal ink/bg 18.4:1, pace accent on its disc 13.7:1; Clay 16.3:1 and 11.0:1; Cream ink/bg 11.5:1 and pace accent on espresso disc 10.2:1. All exceed WCAG AA and even AAA for the big readouts.
- **Each theme has a real mood and matches its map palette.** Crystal is sapphire/icy, Clay is terracotta/turquoise, Cream is paper/espresso. Mapping the vector map to each theme was the right call; the map is the largest colour surface and should not stay generic dark grey.
- **Semantic state is mostly redundant.** Good/warn/lost states use both a coloured dot and a text label ("GPS LOCK", "SIGNAL STALE", "NO SIGNAL"). Keep this; it matters for colour-vision deficiency (red–green deficiency affects roughly 1 in 12 men and 1 in 200 women of Northern European descent [8]) and for glance comprehension.

### 6.2 What is fighting

1. **Teal is overloaded.** In all three themes, the same family means pace accent, demo-state dot, map-tag icon and map water. Semantic colour roles should be 1:1. Give teal back to **pace**; make demo/system states neutral or use a distinct pattern/icon; leave the map tag icon neutral. Crystal already has a second accent (violet hot zone) so this matters even more.
2. **Cream fails AA for small text.** Muted text is **4.00:1** and dim text **2.52:1** against the background [3]. Some of those are used for 7–8px labels; either make them espresso/ink or stop using them for information. Clay's dim text at 4.39:1 also just misses 4.5:1. Crystal passes all sampled pairs.
3. **Light theme at night is the wrong polarity.** Google's automotive visual guidance says content shown at night must be light text on a dark background; positive polarity increases brightness sensitivity and after-images [4]. Cream Retro is a lovely daylight theme but should not be the theme at 10pm; pair it with an automatic time/sunset switch (or auto-select a dark theme at night).
4. **Decorative hot-zone colours sit close to warning semantics.** 100–120 km/h numbers and ticks turn violet/coral/red, while actual warnings use amber/coral/red. For a van whose cruise is 40–70 km/h, this paints the top of the dial with colours that read as "danger" even in normal driving. Treat the speed arc as one continuous data accent; reserve red/orange for actual limits/warnings. If a redline is meaningful (it is not in the Omni), show it only in the appropriate context.
5. **Too many hues on the glass.** Crystal: blue dial, cyan pace, violet hot-zone, teal/blue map, amber and coral statuses. The palette is attractive, but the rule "one accent for live data, semantic colours only for status" would make it calmer and more premium. Clay's orange/turquoise pairing is the strongest two-role example: speed and pace each own a hue.
6. **Theme-specific shadow/glow strength drifts.** Cream's drop shadows and dark disc look good; Crystal's blue glows are subtle; Clay's shadows are heavier. This is fine stylistically, but the visual system should define elevation levels (flat, raised, overlay) instead of tuning shadows per component.

### 6.3 Popular palette patterns vs Omni Pace

- **OEM night cockpit:** near-black/graphite field, soft-white primary text, one restrained accent; colour appears mostly in maps, warnings or a single ring outline (see Polestar, Audi, Tesla references). **Crystal Night is the Omni version of this**; its extra hot-zone violet and teal accents make it more decorative than the norm.
- **Single-colour retro instrument:** one phosphor on black — green/teal, amber or red (VFD/Fiat references). **Cream Retro's espresso disc with teal numerals** is the modern hybrid; its paper dial is the real differentiator.
- **Phone GPS default:** black field, oversized white numeral, one accent; optional HUD mirror. **Omni's themes are richer than most store listings**, which is a competitive brand asset. Don't add more themes; make these three systematic.
- **Warm dark themes are rare in car UIs**, which makes **Adventure Clay** the most novel of the three. Keep it, but clarify semantic colours so terracotta decoration doesn't compete with warnings.

### 6.4 Working palette rules

1. **Roles, not vibes.** Every theme declares: surface (2–3 neutrals), ink/muted, **speed accent**, **pace accent**, warning, danger, good, map-land, map-water. Themes change values; roles never change.
2. **Two lead accents maximum.** Speed and pace are the only two saturated heroes. Everything else is neutral or semantic.
3. **No colour without redundant meaning.** Warnings and status always pair with text or icon; hot zones do not use warning colours decoratively.
4. **Night = dark polarity** [4]. Auto-switch Cream at sunset or after a set time; manual override always available. Update `theme-color`/status bar as already implemented.
5. **Contrast budget:** 4.5:1 for all text under 24px; 3:1 for large text and UI boundaries [3]. Fix Cream's muted/dim tokens and Clay's dim token. Do not use sub-AA colours for labels whose meaning isn't repeated elsewhere.
6. **Saturation budget:** surfaces low-chroma; maps low-to-mid chroma; only the two readouts and active status get high chroma. Glows are optional; if used, they should be one step at most.

---

## 7. Typography, density and aesthetic direction

### 7.1 Type

- **Keep Barlow Condensed for the hero numerals and short labels (SPEED, PACE).** Condensed grotesques are a natural fit for numeric instrument readouts and the current numerals look strong. The measured problem is not the family; it is the size ramp and the number of tiny all-caps strings.
- **Use a humanist, open-aperture face for explanatory text** where possible. In a driving-simulator study, a humanist sans-serif produced about **10.6% less total glance time** than a square grotesque face among men, with lower error rates [2]. On this phone UI the current Barlow Condensed + JetBrains Mono pairing can remain for numbers and telemetry, but adding one quiet humanist UI face for short words (or falling back to the system UI font) would help. Avoid setting sentences or critical labels in cramped tech fonts.
- **Cut the number of styles.** Today: thin/medium/mono labels at 6.8–10px with 0.1–0.26em tracking, plus three display sizes. Define a ramp: `hero 96–120`, `secondary numeric 40–48`, `unit 18–24`, `label 15–18`, `fine print 10–12 (non-driving only)`. Aim for 15px+ on anything a driver needs to interpret speed, pace or status; 18px if the phone sits near the windscreen.
- **Tabular numerals** are already correct (Barlow `tabular-nums`, JetBrains Mono). Keep.
- **Case & tracking:** reserve wide tracking for 1–2 labels; current all-caps microcopy with 0.1–0.26em tracking makes short words longer without improving glance legibility. At label sizes, sentence case is easier to read.

### 7.2 Density and motion

- **One primary fixation:** speed + pace; **one optional second fixation:** state or map. Trip stats should be visible but quiet. Every added badge, caption or gradient splits the glance budget (≤2s per glance, ≤12s total for a task [1]).
- **Remove perpetual decorative motion.** The map marker pulse, radar fallback sweep, status-dot pulses and possible needle easing all run continuously. Motion should signal *change* (new fix, state transition), not loop forever; continuous pulsing in peripheral vision is exactly the kind of thing a calm instrument should avoid. Use reduced-motion; stop pulsing after a short settle, or keep only a static halo.
- **The map should not be dimmed into mush.** Today a dark gradient overlay covers its top and bottom to make HUD text readable. That is a valid compromise, but with a full-height map and a proper rail/readout pane, overlays can shrink to two chips + attribution; coordinates can live in a collapsible details sheet. A map you can actually read is part of the instrument's aesthetic, not just a background.

### 7.3 Aesthetic assessment

The current look could be described as **"sci-fi HUD retrofitted onto a speedometer"**: several strong ideas (large dial, glowing arc, big pace number, radar-like map pin, glass chips) stacked together. Each is skilfully executed, but the whole lacks restraint:

- **Too many circular motifs** compete with the one circular idea (speed ring).
- **Neon gradients and glows** do the work that scale/contrast/hierarchy should do.
- **A mix of panel radii** (22 / 20 / 14 / 12 / 999px) makes the right side feel like a stack of widgets rather than one cockpit.
- **Every element has a border, backdrop-blur and shadow**, so nothing feels quiet.
- **The theme system itself is good**: clear names, coherent story, and map sync. Its value will rise if each theme is reduced to one strong signature instead of a full colour wash of every accent.

### 7.4 Three possible tasteful directions (for future art exploration)

1. **Instrument Glass (evolves Crystal).** Engineered minimal: deep blue-black field, one ice arc, two giant white/ice numerals, no neon hot-zone; type-led hierarchy; map as a rich blue inset with minimal HUD. Closest to OEM night cockpits, feels premium and calm.
2. **Clay Horizon (evolves Clay).** Warm earth and turquoise, but flatter and more graphic: terracotta surfaces with subtle grain, no glass blur, one orange speed accent and one turquoise pace accent; map like a printed topographic expedition chart. Most distinctive; least "gamer".
3. **Paper Instrument (evolves Cream).** 1970s Italian industrial design: cream paper, espresso ink, mustard/red speed strip, one teal accent, thin rules, generous margins; dark espresso pace disc. Avoid "vintage wallpaper" clutter and keep contrast AA. Pair with a matching dark "Espresso Night" variant for after sunset.

All three can share **one layout** — Option B or C — so the theme switch changes the mood, not the spatial logic.

---

## 8. Recommendations for the Omni Pace redesign

Ordered by impact. The first four are P0 for a redesign; the rest are P1/P2.

| # | Recommendation | Why (evidence) | Acceptance check |
|---|---|---|---|
| 1 | **Replace the default landscape circular dial with a rectangular readout layout (Option B; or C if the arc concept must stay).** Keep the current dial as an optional "Classic" mode. | Circle wastes 21.5% of its square and 35.6% of all content pixels; speed is 31px vs pace 93px; market and HMI guidance favour large numeric readouts. | At 852×393: both speed and pace numerals ≥84px; map column is full height (≥44% width); no overlap among controls/data; at 852×330 both readouts still ≥72px. |
| 2 | **Move theme, reset and START/STOP into a reserved action rail; make every target ≥44×44px.** | Theme (36px), recenter (30px) and toast action (~25px) miss Apple's 44pt minimum [7]; floating controls caused the portrait overlap fix. | Tap tests at 44px minimum; no overlays over readouts; theme button stays bottom-left in its rail by request. |
| 3 | **Cut and enlarge the type ramp.** Remove most microcopy; set units 18–24px, essential labels 15–18px, heroes ≥84px; keep fine print only for attribution. | 7–9px labels are 5–10 arcmin at 40–70cm — below ISO 15008's 12′ minimum and far below 20′ recommended [2]. | At 400mm, all labels needed to interpret the readout reach the 12′ minimum with margin (target ≥16′); primary labels 15–18px, absolute floor 13px; no clipped text at 852×330. |
| 4 | **Fix colour roles and AA contrast.** Reserve teal for pace; neutralise system/map-tag icons; remove decorative warning-coloured hot zone; raise Cream muted/dim and Clay dim to ≥4.5:1. | Teal overload; Cream 4.00:1 and 2.52:1 failures; Clay 4.39:1; WCAG AA 4.5:1 [3]; redundant status coding already good. | Automated contrast audit of all text tokens; role table has one hue per meaning; status uses colour + text/icon. |
| 5 | **Add automatic day/night theme switching** (Cream by day, Crystal/Clay at night), with manual override. | Google: nighttime content must be light-on-dark to avoid glare/after-images [4]; Cream is a light theme that should not run at night. | Theme follows local sunset or a user-set schedule; manual selection persists until auto mode is re-enabled; no flash of wrong polarity. |
| 6 | **Simplify decoration and motion.** Remove the radar/loop pulses, reduce rings/glow, standardise radii and spacing. | Visual noise competes with data; continuous looping motion draws the eye away from the road; calm OEM references rely on restraint. | At most one subtle state animation; no infinite decorative loop on the main screen; one spacing scale (8px) and ≤2 radii plus pills. |
| 7 | **Give the map breathing room.** Full-height column; keep only map tag, status, compass and attribution persistent; coords/heading in a compact strip or details sheet; recenter only when following is paused. | Map currently shares 254px with a stack of HUD overlays; context is why the map exists. | Map visible area increases ≥50% in landscape; no persistent overlay taller than 48px except the status chip; gestures still work. |
| 8 | **Keep three themes, strengthen each as one clear idea.** No new themes until the layout and role system are settled. | Themes are already distinctive; overloading them with role drift weakens all three. | Theme review against shared tokens; each theme reads as the same instrument in a different material. |
| 9 | **Add optional modes rather than compromise the default:** Classic dial, Map focus (Option D), HUD night mirror. | These satisfy different contexts without forcing a circular dial on everyone. | Classic mode preserves current look; mode switch discoverable in settings; each mode tested at landscape/portrait. |
| 10 | **Run a small glance test.** | The research is desktop-based; glance performance is empirical. | 5–8 drivers read speed, pace and GPS state from 50–70cm in day/night; compare A, B, C; target ≤2s per read, ≥90% accuracy. |

**What not to do**

- Don't shrink fonts further to make things fit. Remove or relocate whole elements instead.
- Don't keep the pace hero at 93px and make speed a small pill; both are first-class or the layout will keep feeling backwards.
- Don't treat "adding another theme" as the answer to "the aesthetic is off"; the issue is composition and role discipline. The three themes are enough.
- Don't copy an OEM minimal cluster so literally that pace disappears — time-per-km is the product's differentiator and has a real basis in driver time-saving judgements [14].

---

## 9. Limitations and what to test next

- **Desk research, not user testing.** Recommendations on hierarchy and aesthetics are informed by guidelines and expert judgement, not measured glance behaviour on this specific app. The simulator study behind the typeface guidance used dashboard menus, not speedometers.
- **Thresholds are guidance.** ISO 15008 and NHTSA guidelines are not a compliance certificate for a web app; the ISO text itself was not accessed (thresholds are quoted from Reimer et al. [2]). The arcminute calculations use assumptions (0.182mm/CSS px, 0.70em cap height, flat screen, no magnification) and are indicative.
- **Store data is a snapshot.** Download/ratings counts change and reflect listing visibility, ads and regional differences; no app's UI was copied or benchmarked for usability. The two 10M+ figures and one 4.8★/52K rating are illustrative of the big-number segment, not a share estimate.
- **Images illustrate patterns.** OEM photos show particular trim/software versions and do not establish that the UI shown is good or representative of all their models.
- **Next test plan.**
  1. Build Option B and Option C as prototypes with the same data and themes; keep A as Classic.
  2. Measure glance time and error for speed, pace, units and GPS status at 400mm and 700mm, day and night, portrait and landscape, 852×393 and 852×330.
  3. Run a contrast/tap audit and a short colour-vision check (protan/deutan simulation).
  4. Ask 3–5 target drivers which theme feels like "their van" and which screen they trust at a glance.
  5. Only then polish visual artwork and motion.

---

## 10. References

All URLs accessed 24 December 2026.

1. National Highway Traffic Safety Administration (2013). *Visual-Manual NHTSA Driver Distraction Guidelines for In-Vehicle Electronic Devices*, 78 FR 24818. Federal Register. <https://www.federalregister.gov/documents/2013/04/26/2013-09883/visual-manual-nhtsa-driver-distraction-guidelines-for-in-vehicle-electronic-devices> — recommends task glances ≤2 s and cumulative eyes-off-road time ≤12 s.
2. Reimer, B., Mehler, B., Dobres, J., Coughlin, J. F., Matteson, S., Gould, D., Chahine, N., & Levantovsky, V. (2014). *Assessing the impact of typeface design in a text-rich automotive user interface*. Ergonomics, 57(11), 1643–1658. Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC4267594/> — typeface legibility, glance time, and ISO 15008 20′/16′/12′ thresholds.
3. W3C Web Accessibility Initiative (2026). *Understanding SC 1.4.3: Contrast (Minimum) (Level AA)*, WCAG 2.2. <https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html>
4. Google. *Design for Driving — Visual principles*. <https://developers.google.com/cars/design/design-foundations/visual-principles> — 4.5:1 contrast, negative polarity at night, 76×76dp targets, 23dp spacing.
5. Google. *Design for Driving — Typography*. <https://developers.google.com/cars/design/android-auto/design-system/typography> — 24dp minimum body size, subtext reserved for non-crucial information.
6. Google. *Design for Driving — Sizing*. <https://developers.google.com/cars/design/automotive-os/design-system/sizing> — minimum 76×76dp touch target.
7. Apple. *Human Interface Guidelines — Accessibility*. <https://developer.apple.com/design/human-interface-guidelines/accessibility> — 44×44 pt minimum controls/touch targets.
8. National Eye Institute. *Types of Color Vision Deficiency*. <https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness>
9. Tim O's Studios. *Speedometer» — App Store listing (US)*. <https://apps.apple.com/us/app/speedometer/id518469483> — 4.8★ from 52K ratings; "super-large, simple speed display"/"extra-large, high-contrast"; HUD and themes.
10. Tech 4 All Apps. *GPS Speedometer - Odometer App — Google Play listing*. <https://play.google.com/store/apps/details?id=gps.speedometer.digihud.odometer&hl=en_US> — 10M+ downloads, ~202K reviews; digital/analog modes, HUD, speed alerts, trip history, themes.
11. MrChops. *DigiHUD Speedometer — Google Play listing*. <https://play.google.com/store/apps/details?id=org.mrchops.android.digihud> — 10M+ downloads, 4.3★, ~78.6K reviews (listing figures seen in Google Play search results, 24 Dec 2026).
12. Speedometer PRO. *Digital speedometer: big numbers at a glance* and *Analog speedometer: a classic needle dial* (product feature pages). <https://gpsspeedometerapp.com/features/digital-speedometer> · <https://gpsspeedometerapp.com/features/analog-speedometer> — product examples of the digital-dial vs analog-dial framing; marketing source.
13. speedometer.app. *Best Free Speedometer Apps for iPhone (2026)*. <https://speedometer.app/blog/best-free-speedometer-apps-iphone/> — publisher of a competing app; useful for app-pattern descriptions (large number, analog dial, HUD, presets), not independent testing.
14. Eriksson, G., et al. (2014). *Debiasing time saving judgements by manipulation of speed display*. HFES Europe. <https://www.hfes-europe.org/wp-content/uploads/2014/06/Eriksson.pdf> — paceometer ("inverted speed") display used in time-saving research.
15. ISO. *ISO 15008:2017 Road vehicles — Ergonomic aspects of transport information and control systems — Specifications and test procedures for in-vehicle visual presentation*. <https://www.iso.org/standard/65297.html> — standard page (paywalled; thresholds quoted via [2]).

### Image credits

All reference photos are from Wikimedia Commons and are reused under the licences shown; images were resized and converted to WebP without changing their content. Figure 1–4 and the Omni Pace screenshot are original work created for this project.

- **Polestar 2** — *Cabin interior of a Polestar 2.jpg*, Oleg Yunakov, CC BY-SA 4.0. <https://commons.wikimedia.org/wiki/File:Cabin_interior_of_a_Polestar_2.jpg>
- **Audi Virtual Cockpit** — *2015 Audi A4 B9 2.0 TFSI quattro 185 kW S line virtual cockpit.jpg*, Kickaffe (Mario von Berg), CC BY-SA 4.0. <https://commons.wikimedia.org/wiki/File:2015_Audi_A4_B9_2.0_TFSI_quattro_185_kW_S_line_virtual_cockpit.jpg>
- **Tesla Model 3** — *Tesla Model 3 Screen Dec 2020.jpg*, SirAsdof, CC BY-SA 4.0. <https://commons.wikimedia.org/wiki/File:Tesla_Model_3_Screen_Dec_2020.jpg>
- **VFD cluster** — *Vfd car.jpg*, Ruben de Rijcke, CC BY-SA 3.0. <https://commons.wikimedia.org/wiki/File:Vfd_car.jpg>
- **Fiat Tempra** — *Digital dashboard of my 1992 Fiat Tempra.jpg*, Eldorado, CC BY-SA 4.0. <https://commons.wikimedia.org/wiki/File:Digital_dashboard_of_my_1992_Fiat_Tempra.jpg>
- **Figures** — `audit-current.webp`, `legibility-budget.webp`, `layout-concepts.webp`, `theme-palettes.webp`: author's original analysis and wireframes, based on the live Omni Pace build and the palette tokens.

Licence links: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
