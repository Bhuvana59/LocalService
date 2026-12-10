---
name: "LocalFix"
description: "Clean, trustworthy, and friendly design system for the LocalFix local service booking web app."
---

## Overview

**LocalFix** is a local service booking web application connecting homeowners and renters with vetted plumbers, electricians, carpenters, and cleaners. The interface balances **warmth and dependability**: it feels approachable for someone dealing with an urgent home repair, while maintaining the clarity and structure of a modern booking platform.

The visual language follows a **Clean Modern Utility** style: generous whitespace, a calm light-grey canvas (`#F5F8FB`), crisp white cards with soft shadows and `12px` rounded corners, large readable Inter typography, and simple line icons. Deep blue (`#1F4E79`) anchors trust and navigation, while warm accent orange (`#F28C28`) highlights primary booking actions.

## Colors

The palette pairs a dependable **Deep Blue** (`#1F4E79`) primary with a high-visibility **Accent Orange** (`#F28C28`) reserved for primary calls to action such as booking a pro or confirming a request. Surfaces rest on a soft cool-grey canvas (`#F5F8FB`) with pure white (`#FFFFFF`) elevated cards.

- **Deep Blue (`#1F4E79`):** Brand anchor for headers, active navigation, links, and secondary outlines. Pairs with crisp white text.
- **Accent Orange (`#F28C28`):** Reserved for main action buttons ("Book a Pro", "Confirm Booking"). Paired with dark charcoal text (`#181C1E`) to guarantee WCAG AA contrast.
- **Semantic Status Badges:** Color-coded pills paired with icons and clear labels so status is never conveyed by color alone:
  - **Pending:** Warm yellow (`#FEF3C7` surface, `#713F12` text, `#EAB308` indicator).
  - **Confirmed:** Trustworthy blue (`#DBE1FF` surface, `#002A78` text, `#2563EB` indicator).
  - **In Progress:** Active purple (`#EADDFF` surface, `#3F008E` text, `#7C3AED` indicator).
  - **Completed:** Fresh green (`#DCFCE7` surface, `#003914` text, `#16A34A` indicator).
  - **Rejected / Cancelled:** Clear red (`#FFDAD6` surface, `#690005` text, `#DC2626` indicator).

```yaml
colors:
  deep-blue: "#1F4E79"
  on-deep-blue: "#FFFFFF"
  deep-blue-tint: "#E9F1FF"
  on-deep-blue-tint: "#003257"
  accent-orange: "#F28C28"
  on-accent-orange: "#181C1E"
  accent-orange-hover: "#D8780F"
  on-accent-orange-hover: "#181C1E"
  accent-orange-tint: "#FFEDE3"
  on-accent-orange-tint: "#6E3900"
  status-pending: "#FEF3C7"
  on-status-pending: "#713F12"
  status-pending-dot: "#EAB308"
  status-confirmed: "#DBE1FF"
  on-status-confirmed: "#002A78"
  status-confirmed-dot: "#2563EB"
  status-in-progress: "#EADDFF"
  on-status-in-progress: "#3F008E"
  status-in-progress-dot: "#7C3AED"
  status-completed: "#DCFCE7"
  on-status-completed: "#003914"
  status-completed-dot: "#16A34A"
  status-cancelled: "#FFDAD6"
  on-status-cancelled: "#690005"
  status-cancelled-dot: "#DC2626"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  light:
    primary: "#1F4E79"
    on-primary: "#FFFFFF"
    primary-container: "#E9F1FF"
    on-primary-container: "#003257"
    surface: "#F5F8FB"
    surface-card: "#FFFFFF"
    surface-subtle: "#EEF1F4"
    on-surface: "#181C1E"
    on-surface-variant: "#43474A"
    outline: "#74787A"
    outline-variant: "#DEE3EC"
  dark:
    primary: "#A0CAFC"
    on-primary: "#003257"
    primary-container: "#184974"
    on-primary-container: "#E9F1FF"
    surface: "#111417"
    surface-card: "#181C1E"
    surface-subtle: "#2C3138"
    on-surface: "#EEF1F4"
    on-surface-variant: "#C2C7D0"
    outline: "#8C9199"
    outline-variant: "#42474F"
```

## Typography

LocalFix uses **Inter** across all interface levels for its high x-height, open apertures, and exceptional legibility on both mobile and desktop screens. Text sizes are deliberately generous so homeowners can scan service details, pricing, and appointment times effortlessly.

Simple 1.5px–2px stroke line icons (Material Symbols Outlined) accompany navigation items, trade categories (plumbing, electrical, carpentry, cleaning), and status badges.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

LocalFix uses a **12-column responsive grid** that adapts cleanly across mobile (`< 640px`, 4 columns, `16px` page margins), tablet (`640px–1023px`, 8 columns, `24px` page margins), and desktop (`>= 1024px`, 12 columns capped at `1200px` max width).

All spacing adheres to an **8px base scale** (with a `4px` half-step for tight icon-to-label gaps). Touch targets for buttons, booking slots, and filter chips maintain a minimum height of `44px` on mobile.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through **clean surface contrast and soft ambient shadows** rather than heavy drop shadows:

- **Base Canvas (`#F5F8FB`):** Sits at level 0, providing a calm, low-glare backdrop.
- **Cards & Containers (`#FFFFFF`):** Sit at level 1 with a `1px` hairline border (`#DEE3EC`) and a soft blue-tinted shadow (`0 4px 16px -2px rgba(31, 78, 121, 0.08)`).
- **Interactive Hover & Popovers:** Lift subtly to level 2 (`0 10px 24px -4px rgba(31, 78, 121, 0.12)`) on desktop hover.

## Shapes

LocalFix uses **friendly, approachable rounded corners** anchored by a `12px` (`rounded-md`) radius on all service cards, booking panels, and modals. Form inputs and buttons use `8px` (`rounded`), while status badges and category chips use full pill radii (`9999px`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, reassuring, and purposeful. Button presses and hover states respond within `120ms`, while drawers, booking modals, and toast notifications enter smoothly over `240ms` with gentle deceleration. All animations respect `prefers-reduced-motion` and animate only `transform` and `opacity`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, reassuring, and plain-spoken. Write as a helpful neighbor who knows their craft—never robotic or overly technical.
- **Capitalisation:** Sentence case for headings, form labels, and body copy. Title Case for trade categories and primary action buttons ("Book a Plumber", "Confirm Booking").
- **Terminology:** Refer to service providers as **Pros** (never "contractors" or "vendors") and appointments as **Bookings** (never "tickets" or "orders").
- **Action Labels:** Use clear verb-noun phrases ("Schedule Visit", "View Details", "Cancel Booking") instead of generic "Submit" or "OK".
- **Empty & Error States:** Always pair an empty state or error message with a constructive next step (e.g., *"No pros available at that time — try another time slot or broaden your area."*).
- **Dates & Pricing:** Show clear hourly rates or upfront estimates (`$85/hr`) and human-friendly dates (`Tue, Dec 8 · 10:00 AM`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
