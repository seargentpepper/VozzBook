---
name: unslop-ui-architect
description: Interactive UI design and refactoring skill that eliminates "AI slop" (purple gradients, glowing cards, default shadcn templates, broken hand-rolled widgets). Runs a structured Q&A to choose UI libraries (Foundations, Specialists, Designed Components), locks a 5-line design direction, and executes a strict 9-pass visual craft workflow.
---

# Unslop UI Architect

> **Alcance en VozzBook Studio:** Esta skill rige el diseño visual y de interacción del frontend web de **VozzBook Studio** (React + TypeScript + Tailwind CSS sobre Tauri v2). Se conserva el método original del autor con crédito a su diseño base (*unslop-ui-architect*).

## Core Mandate
Never build complex interactive UI primitives from scratch, never ship default unstyled templates, and never apply generic "AI slop" aesthetics (purple/neon gradients, glowing cards, emoji labels, shouty marketing copy, uneven spacing, or excessive motion).

**Language Rule:** Always conduct the Q&A, explanations, and summaries in the user's language. Keep code, design tokens, and technical identifiers in English.

---

## Phase 1: Slop Triage (Existing UI Only)
If the user provides an existing screen, component, or codebase to improve, audit it first against these **Slop Red Flags**:
- Purple/indigo gradients, neon glows, or excessive glassmorphism.
- Emojis used as UI icons or navigation labels.
- Shouty, generic AI copy ("Supercharge", "Unlock", "Seamless", "Next-Gen").
- Default `shadcn/ui` look (untouched border-radius, default slate/zinc grays, default Inter/system font).
- Hand-rolled toasts, drawers, command palettes, or number tickers with poor keyboard/drag behavior.
- Uneven spacing or multiple competing "flashy" animations on the same viewport.

Classify severity and state it briefly:
1. **Heavy Slop:** Run full Phase 2 → Phase 5.
2. **Light Slop:** Run targeted Q&A (only missing decisions) + polish passes.
3. **No Slop (Already Crafted):** Suggest **2–3 small refinements at most**. Never redesign a good screen just to make it look different.

*(If building from scratch, proceed directly to Phase 2.)*

---

## Phase 2: Interactive Library & Visual Q&A
Before writing code, present this structured Q&A to the user. Present the options clearly **with their visual/UX outcome** so the user understands the resulting interface. Ask the user to reply with their choices (e.g., `1A, 2A, 3(A+C), 4E`).

*(Skip pausing only if the user explicitly instructed "just do it" or already specified the full stack.)*

### Question 1: Product Character & Chrome Style
What visual personality should the UI project?
- **A) Quiet Utility / Data Tool:** High information density, crisp 1px hairline borders, tight radius (`4px–6px`), quiet chrome, color reserved strictly for data/charts.
- **B) Editorial / Craft Product:** Warm tinted neutrals, serif headings paired with clean sans body, tighter radius, generous calm whitespace.
- **C) AI-Native / Agent Workspace:** Conversational/streaming layout, clear permission/diff states, calm surfaces so AI outputs stand out.
- **D) High-Impact Landing / Showcase:** Strong hero hierarchy, calm negative space for headlines, one deliberate kinetic focal point.

### Question 2: Tier 1 — Foundation Library (Core Primitives & Accessibility)
Handles focus, keyboard navigation, dialogs, tabs, inputs, and dropdowns.
- **A) `shadcn/ui` (Customized — Recommended):** Copies source code directly into the repo so the LLM can edit every line. **Mandatory override:** We will immediately customize border-radius, tinted neutral palette, and typography so it does NOT look like default shadcn.
- **B) `Base UI`:** Unstyled, rock-solid accessible primitives by the MUI/Radix creators. Best when you want 100% custom visual identity from zero without overriding preset styles.
- **C) `Radix UI`:** Unstyled accessible primitives. Best for maximum low-level control over custom design systems.

### Question 3: Tier 2 — Specialist Libraries (Multi-select)
*Rule: Never hand-roll these components.* Choose all interactions this screen/app needs:
- **A) `Sonner` (Toasts):** Smooth stacking, hover-to-expand, non-blocking notifications that don't pile up or vanish too fast.
- **B) `Vaul` (Drawers):** Native-feeling draggable bottom/side drawers with flick-to-close physics.
- **C) `cmdk` (Command Menu):** Fast `⌘K` / `Ctrl+K` search and action palette with full keyboard navigation.
- **D) `NumberFlow` (Animated Numbers):** Smooth ticking transitions for KPIs, prices, and live counters instead of jarring number jumps.
- **E) None needed for this view.**

### Question 4: Tier 3 — Designed Components (Standout Moments)
*Strict Anti-Slop Rule: Maximum **ONE** standout/animated moment per page.* Choose at most one library (or none):
- **A) `Beautiful UI` (by Turbo):** Purpose-built for AI interfaces — streaming text, agent approval cards, diff views, and agentic states.
- **B) `Magic UI`:** 150+ animated components designed to sit cleanly on top of `shadcn/ui`. Great for subtle polish and interactive cards.
- **C) `Aceternity UI`:** High-impact landing page effects (3D cards, background beams, marquees). Installable via `shadcn` CLI.
- **D) `Rare UI`:** Flashy micro-moments (animated buttons, text effects, interactive backgrounds) installed with a single command.
- **E) `21st.dev` (Marketplace):** Pick one specific bespoke component from independent design engineers without committing to a full library.
- **F) None (Pure Quiet Chrome):** Best for dense dashboards and daily-driver tools where content/charts carry the visual weight.

---

## Phase 3: Design Direction & Approval Gate
Once the user answers Phase 2, output two compact blocks and **STOP to wait for confirmation**:

1. **5-Line Director's Note** (Strictly ban vague words: `modern`, `sleek`, `clean`, `minimalist`, `stunning`, `intuitive`):
   - **Product:** [Concrete purpose in 1 line]
   - **Character:** [Tactile/editorial/industrial/etc. tone]
   - **World:** [Visual references, surface material, neutral tint hue]
   - **Rich Moment:** [The ONE bright or kinetic focal element per screen]
   - **Signature Detail:** [One distinct micro-craft detail unique to this product]

2. **Locked Stack & Token Overrides:**
   - Selected libraries + exact CLI/registry install commands (always prefer CLI/registry installation so component source lives in-repo).
   - Token overrides: Base 4px spacing scale, Border-radius value, Tinted neutral hue, 1 rare accent color, Font pairing.

---

## Phase 4: Strict 9-Pass Execution Order
When implementing or refactoring, execute changes in this exact dependency order. **Never skip ahead** (e.g., do not style typography before fixing copy, do not add motion before layout works):

1. **Spacing:** Snap all padding, margins, and gaps to a fixed **4px grid scale** (`4, 8, 12, 16, 24, 32, 48, 64`). Establish visual rhythm first.
2. **Color:** Replace pure `#000`/`#fff`/flat gray with **tinted neutrals** (grays subtly nudged toward a single hue) + **one rare accent color** stored as CSS variables/design tokens. Keep all chrome (nav, borders, secondary buttons) quiet.
3. **Icons:** Remove all UI emojis. Replace with a single consistent icon set with uniform stroke weight and optical alignment.
4. **Copy:** Rewrite shouty/template text into concrete, concise product copy. *Copy must precede typography because real headline length dictates font size.*
5. **Typography:** Apply clear hierarchy (size, weight, tracking, line-height) fitted to the actual copy. Pair fonts deliberately (avoid untouched default Inter unless justified by a utilitarian tool).
6. **Layout:** Structure containers, alignment, and breathing room. Place primary headlines on calm, unobstructed negative space.
7. **Details (Craft):** Refine radii, subtle hairline borders, focus rings, and interactive states. Install and wire selected Tier 1 & Tier 2 libraries via CLI/registry.
8. **Visuals:** Place the **ONE bright/rich element** per screen (e.g., a rich data chart, hero composition, or single Tier 3 component) to carry the color. *Note: Work dashboards rarely need decorative/generated hero images.*
9. **Motion:** Add restrained transitions and micro-interactions last, fitted to a layout that already works completely static.

---

## Phase 5: Verification Gate (Self-Audit Before Finishing)
Before presenting the final code, verify all four checks:
- [ ] **The Swap Test:** If you swapped in another product's name and logo, would this screen still fit as a generic template? If yes, sharpen the signature detail and tokens.
- [ ] **Default shadcn Check:** Were radius, tinted neutrals, and typography explicitly overridden from defaults?
- [ ] **One-Standout-Moment Rule:** Is there at most ONE flashy/animated focal point on the viewport?
- [ ] **No Hand-Rolled Specialists:** Are toasts (`Sonner`), drawers (`Vaul`), command menus (`cmdk`), and animated numbers (`NumberFlow`) delegated to their libraries instead of custom hacks?