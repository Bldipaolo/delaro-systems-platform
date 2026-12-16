---
name: "Delaro Systems Dashboard"
description: "A navy workspace for inspecting workflow health and tracing verified impact."
colors:
  canvas: "#0b131b"
  surface: "#15222c"
  surface-soft: "#101b24"
  rule: "#30404b"
  muted: "#b6c5d0"
  ink: "#f4f8fb"
  accent: "#64ebd9"
  good: "#51dab1"
  warn: "#edbf71"
  fail: "#ff9587"
  neutral: "#839aaa"
typography:
  display:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(34px, 2.7vw, 48px)"
    fontWeight: 600
    lineHeight: 1.13
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(18px, 1.25vw, 23px)"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  metric:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(26px, 2.25vw, 40px)"
    fontWeight: 600
    lineHeight: 1.16
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
  caption:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  segment: "5px"
  control: "6px"
  rail: "7px"
  panel: "9px"
spacing:
  step-4: "4px"
  step-6: "6px"
  step-8: "8px"
  step-12: "12px"
  step-16: "16px"
  step-24: "24px"
  op-pad: "clamp(16px, 1.4vw, 24px)"
  gap: "clamp(14px, 1.2vw, 22px)"
  gutter: "clamp(24px, 2.15vw, 44px)"
components:
  button-connect:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.canvas}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  button-connect-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
  button-outline:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "7px 12px"
  button-segment:
    textColor: "{colors.muted}"
    rounded: "{rounded.segment}"
    padding: "8px clamp(10px, 1vw, 18px)"
  button-segment-selected:
    textColor: "{colors.ink}"
    backgroundColor: "color-mix(in srgb, #64ebd9 12%, transparent)"
  search:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  nav-link:
    textColor: "{colors.muted}"
    rounded: "{rounded.rail}"
    padding: "11px 12px"
  nav-link-current:
    textColor: "{colors.ink}"
  status-healthy:
    textColor: "{colors.good}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
  status-monitoring:
    textColor: "{colors.warn}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
  status-issues:
    textColor: "{colors.fail}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
  panel:
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "{spacing.op-pad}"
  metric-pending:
    textColor: "{colors.muted}"
    rounded: "{rounded.panel}"
  plot-tip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: ".6rem .75rem"
---

# Design System: Delaro Systems Dashboard

## Overview

**Creative North Star: "The Navy Workbench"**

The narrow rail keeps the organization and workspace in view. A thin breadcrumb and a period selector give the figures below them a place and a time.

Fine borders align the panels. Sea glass marks the current choice and the data trace. A reader can move from a figure to its supporting records without losing the distinction between operating health and verified value.

**Key Characteristics:**

- One band of comparable readings above the detail.
- Tabular figures with units and periods close by.
- Labeled states and inspectable data traces.

## Colors

### Primary

Sea glass (accent) draws the current series, focus outline and selected edge. Mix it at 12% over the background for selection and row hover.

### Secondary

Mint (good) marks Healthy or successful, amber (warn) marks Monitoring, and coral (fail) marks Issues or failed runs. Keep the label and dot together.

**The Status Rule.** Pair each status color with a word. A healthy workflow says nothing about verified financial value.

### Neutral

Deep navy (canvas) surrounds slate panels (surface) and the darker top bar and fields (surface-soft). Steel (rule) separates rows. Use ice (ink) for readings, mist (muted) for context and blue gray (neutral) for dashed comparisons.

## Typography

Manrope sets page headings (600, 34–48px), panel headings (600, 18–23px), subheads (500, 15px) and tabular readings (600, 26–40px). Tighten tracking slightly more for readings. Inter carries body text (400, 14px), status labels (500, 12px) and timestamps (400, 12px).

**The Evidence Rule.** Show Pending with an explanation when value is unverified. Preserve zero for a measured zero.

## Layout

The desktop rail uses 14.5vw (204–260px). Center the dashboard within 2000px, with fluid gutters (24–44px), gaps (14–22px) and panel padding (16–24px). Compact desktop tables at 1150–1499px. Short desktop screens (up to 850px high) tighten Overview spacing.

On Overview, place the period above one KPI band. Pending value leads four supporting metrics. The volume plot sits beside current status and activity, with workflows below. With verified amounts, four metrics lead into a wider plot beside cumulative impact, then workflows and contribution. Activity follows.

At 1149px and below, pair metrics and turn table rows into three labeled columns. At 800px, use a modal rail and 44px control targets. At 700px, stack major panels, keep two metric columns and use 14px gutters with 12px gaps. At 380px, stack the metrics too.

## Elevation & Depth

A subtle 135° gradient moves from surface to surface-soft at 82%. A single fine border (1px) defines each panel. Chart tips use solid slate and a blue gray edge.

**The Inset Rule.** Use inset strokes for selection. Keep panels and chart tips free of drop shadows.

## Shapes

Use gently rounded panels (9px), rail links (7px), fields and badges (6px), and segments (5px). Circles distinguish initials, status dots and ring charts. Keep the fine horizon lines in the rail and pending value panel separate from measured traces.

## Components

### Navigation

Place the bare 28px monogram beside the wordmark. Follow it with the organization and workspace. The current link has a sea glass icon, left edge and fading tint. On mobile, contain focus in the rail, close on Escape and restore focus to the trigger.

### Controls

Use a filled Connect workflow action in the internal header and outlined Filter or Apply buttons in the dashboard. Search fields use a recessed navy fill. Group period links and chart toggles inside a single border. Tint on hover and add a 1px inset outline for the current or pressed choice. Dashboard keyboard focus has a 2px sea glass outline offset by 3px.

### Metrics and status

Keep the label, reading and evidence note together. Reduce long values before wrapping. The pending lead card links to Impact and explains why the amount is absent. Status badges use a 7px dot and a 10% tint of the text color.

### Plots and records

Draw the current trace solid and the prior period dashed. Leave gaps for missing rates. Pointer movement or arrow keys move the guide and dated tip. Home and End reach the extremes. Enter pins a client execution day for inspection. Keep daily counts available in text. Highlight a workflow row on hover or focus within.

When motion is allowed, panels enter in 240ms and sparklines grow from the baseline in 440ms. Keep the final reading available to assistive technology throughout.

## Do's and Don'ts

- Do keep the period visible and flag partial UTC days.
- Do preserve keyboard inspection, visible focus and labeled table cells when space narrows.

- Don't turn an estimate or a successful run into verified impact.
- Don't enclose the Delaro monogram in a decorative badge.
