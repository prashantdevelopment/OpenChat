# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** OpenChat
**Generated:** 2026-09-26 09:41:50
**Category:** Chat & Messaging App
**Design Dials:** Variance 3/10 (Centered / Minimal) | Motion 3/10 (Subtle) | Density 5/10 (Standard)

---

## OpenChat decisions — "Kolam" (2026-12-24; these override everything below)

All the features of the big chat apps, but a look that is recognisably OpenChat's. Not to do: a coloured header band over the list, filter chips, ticks, a patterned wallpaper by default, bubbles with the time inside. No yellow, red or blue as theme colours (red only for deleting and ending a call).

- **Mark:** one unbroken kolam line round a dot; its corner is repeated on avatars (round, bottom-left drawn out) and on the last bubble of a group. Groups are rounded squares.
- **Colour:** teal `#0F766E` (dark `#2DD4BF`), white page, tinted desk around the panels on wide screens. Tokens and themes (teal, neem, jamun, graphite) in `client/src/index.css`; text pairs pass WCAG AA.
- **Type:** Anek Latin and Anek Devanagari (one family for both scripts); wide and bold for titles, sentence case everywhere, no monospaced capitals.
- **List:** search and logo on top, who is online now, the title is the filter (Chats / Unread / Groups), the time follows the message, "Seen" in words.
- **Chat:** mine solid teal with white text, theirs grey, no shadows; time and "Seen" under the last message of a group; the composer is one piece.
- **Calls:** always on the dark `--stage`. Round 56px buttons with their names; white = switched on (muted, camera off, sharing), red only for ending. With a picture on, names and buttons fade after 4 s; a tap brings them back. The small picture and the minimised call can be dropped anywhere but never cover the buttons; minimised shows them large, me small.
- **Pages with parts (Settings, Discover):** the same two panels as the chats on wide screens, one page at a time with a back arrow on phones. Opened from its parent, the arrow does what the phone's back button does (`useBackTo`).
- **Info and settings:** parts with a bold title and space between them, no boxes, rules or numbers. Use `components/InfoParts.jsx`: action tiles (icon over one word) for the main things, full-width rows for the rest, red text only for what blocks, leaves, deletes or logs out, `SwitchRow` for on/off.
- **Dialogs:** a sheet from the bottom on phones with its buttons sharing the width; "Are you sure" is `ConfirmDialog`. Side sheets float beside the page as a panel.
- **Landing and login:** panels on the desk as in the app; the main one in `--bubble-own` with faint kolam lines and white buttons. Show pieces of the real app, not icons with claims. The mark may draw itself once (`Mark drawn`, `draw-line`, `rise`); nothing else moves by itself, scrolling stays the browser's own. Plain sentences: no slogans in italics, small capitals or numbered features.
- **Phones first:** places in a floating bar with "New chat" beside it, touch targets of 44px, swipe to reply, long press for the menu, double tap for a heart.

## Earlier: "Jade" (chosen 2026-10-01; replaced by Kolam)

"Ink & Paper" (below) read too much like Claude: warm cream paper, a serif for headings and a terracotta red. Two rounds of directions on a comparison page (https://claude.ai/artifact/5Ysyp3CDxBkvUP9Vf2bqT4); the user chose **Jade for light** and **J3 Black for dark**, with headings in the app's own sans.

### Themes: Jade light by default, Black dark by toggle
CSS variables in `client/src/index.css` (`:root` and `.dark`); every pair checked with the WCAG formula.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--background` | `#F5F8F7` cool white | `#000000` true black | page |
| `--foreground` | `#0E1A17` | `#ECEFEE` | text (16.7 / 18.1) |
| `--card` / `--popover` | `#FFFFFF` | `#111213` / `#161718` | raised surfaces |
| `--muted` / `--secondary` | `#E6EEEB` | `#1C1D1E` | the other person's bubble, panels, the open chat's row |
| `--muted-foreground` | `#4B5E58` | `#A1ABA7` | secondary text (6.5 / 8.9) |
| `--primary` / `-foreground` | `#0F766E` / white | `#2DD4BF` / `#052420` | buttons (5.5 / 8.8) |
| `--brand` / `-foreground` | `#0F766E` / white | `#2DD4BF` / `#052420` | the accent: unread, links, focus, voice notes (5.1 / 11.3 on the page) |
| `--bubble-own` / `-foreground` | `#0F766E` / white | `#0F766E` / white | my messages (5.5; 3.8 against black) |
| `--success` | `#15803D` | `#4ADE80` | online |
| `--destructive` / `-foreground` | `#B42318` / `#A61B0F` | `#B8321D` / `#FF8A70` | danger, End and Leave call |
| `--border` / `--input` | `#D6E2DE` / `#7B8F89` | `#232526` / `#5C6461` | rules / form borders (3.2 / 3.5) |
| `--ring` | `#0F766E` | `#2DD4BF` | focus |
| `--stage` | `#000000` | `#000000` | video calls, always black |

### Type, shape
- One family: **Hanken Grotesk** (variable, with its italic) for headings (bold) and text; **Noto Sans Devanagari** for Hindi; **JetBrains Mono** for times and numbers. DM Serif Display and Tiro Devanagari Hindi were removed.
- `font-heading` is bold unless it is italic: italic lines in it (call status, "writing…") stay regular.
- No paper grain. Shadows are a cool jade-black (`rgb(10 30 25 / …)`).
- "Button in button": a jade pill with its icon in a circle of the opposite colour (`bg-primary-foreground text-primary`).
- The open chat in the list: a soft tint (`--secondary`) with a 3px jade edge, in both themes.
- App icon: a white chat bubble (an "O" with a tail) on a jade tile; maskable version inside the 72% safe zone. Share image (`og-image.png`) in the same colours.

## History: "Ink & Paper" (chosen 2026-09-27, replaced 2026-10-01)

The first look (blue, Poppins) was replaced after user feedback ("generic, cheap"); Ink & Paper was replaced by Jade (above). Two rounds of directions on a design canvas; the user chose **E · Ink & Paper**: a luxury-magazine feel — warm paper, black ink, one sindoor-red accent, a big serif for names and headings, monospace for times and numbers. The generated sections below are kept only as history.

### Themes: light (paper) by default, dark ("ink night") by toggle
Implemented as CSS variables in `client/src/index.css`; the `dark` class on `<html>` switches them (inline script in `index.html` avoids a flash). Every pair checked with the WCAG formula.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--background` | `#F3EDE2` paper | `#15120F` | page |
| `--foreground` | `#1B1714` ink | `#EFE7DA` | text (15.3 / 15.2) |
| `--card` / `--popover` | `#FBF8F2` | `#1E1A16` | raised paper |
| `--muted` | `#E8E0D1` | `#221D18` | the other person's bubble, panels |
| `--muted-foreground` | `#5E554C` | `#A89E91` | secondary text (6.3 / 7.1) |
| `--primary` / `-foreground` | ink / paper | paper / ink | buttons (15.3) |
| `--brand` / `-foreground` | `#C8321A` / white | `#FF6A4A` / `#1A0C07` | the one accent: unread, voice play, key moments (4.6 on paper; 5.4 / 6.7 text on it) |
| `--bubble-own` / `-foreground` | ink / paper | paper / ink | my messages |
| `--success` | `#1F7A4C` | `#7FD9A0` | online (4.6 / 11) |
| `--destructive` / `-foreground` | `#B42318` / `#A61B0F` | `#B8321D` / `#FF8A70` | danger |
| `--border` | `#DCD2C1` | `#2E2822` | hairline rules, decorative |
| `--input` | `#8C8173` | `#7D7366` | form borders (3.3 / 4.0) |
| `--ring` | `#B42C16` | `#FF6A4A` | focus (5.4); line-style inputs without an outline use `focus-line` (the line turns ring red, 2px) |
| `--stage` / `-foreground` | `#15120F` / `#EFE7DA` | same | video calls, always dark (15.2); End call keeps the brand red |

### Typography (self-hosted with `@fontsource`, no Google requests)
- Headings, names: **DM Serif Display** (400 + italic; never fake-bold), Hindi: **Tiro Devanagari Hindi**.
- Text: **Hanken Grotesk** (variable), Hindi: **Noto Sans Devanagari** (variable).
- Times, counts, safety numbers, labels in small caps: **JetBrains Mono** (variable).
- **Size scale** (user feedback after the first deploy: everything felt too big): the root size is 15px on tablets and computers and 14px on phones (`html` in index.css, as percentages so a larger browser font still scales). Text sizes of 14px and up are written in rem (`text-[2.125rem]`, not `text-[34px]`) so they follow it; the small mono labels (10–13px) stay in px so they don't shrink further. Touch targets stay 44px (the Button's `::after`, in px), and on touch screens form fields stay 16px so iPhones don't zoom in.

### Shape, texture, motion
- Paper grain: one fixed, click-through overlay (`body::after`), lighter in dark.
- Hairline rules instead of boxes; small radii for bubbles (6–8px); pill buttons; "button-in-button" arrow on primary CTAs.
- Icons: lucide at `strokeWidth` 1.25–1.5 (thin), never emoji.
- App icon: a paper serif "O" (DM Serif Display outline) on an ink tile, made a speech bubble by a sindoor-red tail. Sources in `client/public/` (favicon.svg/.ico, apple-touch-icon, icon-192/512, maskable); keep the tail inside the O's stroke, never in its counter.
- Motion: `motion` in the app (messages, lists, overlays), custom ease `--ease-out-soft` (cubic-bezier(0.32, 0.72, 0, 1)); the landing page alone uses GSAP + Lenis (smooth scroll, reveals, a drifting glow). Everything respects reduced motion. No 3D anywhere (removed for speed).

### Canvas
Directions and the chosen screens: https://claude.ai/artifact/5eyH1UrWJYo1hu7pgZ4egK (page "Round 2", row E).

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#2563EB` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#6366F1` | `--color-secondary` |
| On Secondary | `#000000` | `--color-on-secondary` |
| Accent/CTA | `#059669` | `--color-accent` |
| On Accent/CTA | `#000000` | `--color-on-accent` |
| Background | `#FFFFFF` | `--color-background` |
| Foreground | `#0F172A` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#0F172A` | `--color-card-foreground` |
| Muted | `#F1F5FD` | `--color-muted` |
| Muted Foreground | `#475569` | `--color-muted-foreground` |
| Border | `#E4ECFC` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#2563EB` | `--color-ring` |

**Color Notes:** Messenger blue + online green

### Typography

- **Heading Font:** Poppins
- **Body Font:** Open Sans
- **Mood:** modern, professional, clean, corporate, friendly, approachable
- **Google Fonts:** [Poppins + Open Sans](https://fonts.googleapis.com/css2?family=Open+Sans:wght@300;400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Open+Sans:wght@300;400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap');
```

### Spacing Variables

*Density: 5/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #059669;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #2563EB;
  border: 2px solid #2563EB;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #FFFFFF;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #2563EB;
  outline: none;
  box-shadow: 0 0 0 3px #2563EB20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Minimalism & Swiss Style

**Keywords:** Clean, simple, spacious, functional, white space, high contrast, geometric, sans-serif, grid-based, essential

**Best For:** Enterprise apps, dashboards, documentation sites, SaaS platforms, professional tools

**Key Effects:** Subtle hover (200-250ms), smooth transitions, sharp shadows if any, clear type hierarchy, fast loading

### Page Pattern

**Pattern Name:** Product Demo + Features

- **Conversion Strategy:** Use an interactive demo only when it explains value better than static media. Provide captions, transcript, visible play/pause controls, and a non-video fallback; do not autoplay under reduced motion. Pause media when offscreen or hidden and keep the final product state available as static content.
- **CTA Placement:** Video center + CTA right/bottom
- **Section Order:** Hero > Product video/mockup (center) > Feature breakdown per section > Comparison (optional) > CTA

---

## Motion

**Scroll Reveal** (Subtle) — Trigger: scroll (viewport enter) | Duration: 300-400ms | Easing: `power1.out`

```js
gsap.from(el, { opacity: 0, y: 12, duration: 0.35, ease: 'power1.out', scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
```

**Framework notes:** Requires the ScrollTrigger plugin registered once via gsap.registerPlugin(ScrollTrigger); Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Keep the y offset small (8-16px) so it reads as a fade, not a slide
- ❌ Don't reveal below-the-fold content needed for SEO/crawlers as invisible-by-default without a no-JS fallback
- ⚡ toggleActions 'play none none reverse' avoids re-triggering on every scroll direction change

---

## Anti-Patterns (Do NOT Use)

- ❌ Excessive decoration

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
