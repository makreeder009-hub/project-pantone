# Architecture Decisions

> Key decisions made during planning. Read this before proposing changes to the approach.

---

## ADR-001: Client-side colour matching (no API round-trip)

**Decision**: Run CIEDE2000 matching entirely in the browser against a pre-loaded JSON dataset.

**Rationale**:
- 2,000 colour comparisons take ~3ms in the browser — imperceptible latency
- No API round-trip = instant results, works offline
- Simplifies deployment (no API route needed for matching)
- Static JSON can be cached by the browser on first load

**Trade-off**: ~200KB JSON payload on first load (acceptable; compresses to ~40KB gzip).

**Implementation**: Import datasets as ES modules. Next.js handles code splitting.

---

## ADR-002: Pre-compute Lab* values at build time

**Decision**: Store CIE L*a*b* values alongside hex/RGB in the colour dataset JSON files.

**Rationale**:
- Avoids running the 7-step RGB→Lab pipeline for every colour on every match
- Makes the matching loop a pure CIEDE2000 calculation against pre-computed values
- Lab values are deterministic — no reason to recompute at runtime

**Implementation**: `/scripts/build-datasets.ts` computes and embeds Lab values. Run once.

---

## ADR-003: Pantone Solid Coated only (not Fashion/Home)

**Decision**: Use the Pantone Solid Coated (PMS C) set, not the Fashion Home + Interiors (TCX/TPG) set.

**Rationale**:
- PMS Solid Coated is the relevant set for signage, print, and paint mixing
- TCX/TPG is for fabric/textile matching — different physical inks
- Mixing the two datasets would produce incorrect suggestions for sign work

**Dataset**: `brettapeters/pantones` (`pantone-coated.json`) — ~1,750 colours.

---

## ADR-004: RAL Classic as primary powder coat reference

**Decision**: Use RAL Classic (215 colours) as the powder coat dataset. RAL Design (1,825 colours) is optional/future.

**Rationale**:
- Most UK powder coat suppliers stock RAL Classic; RAL Design is less common
- 215 colours is small enough that ΔE > 5 is a meaningful "no good match" signal
- Adding RAL Design in future is simple — same pipeline, larger JSON

**Warning threshold**: If best RAL Classic ΔE > 5, display a warning recommending wet spray.

---

## ADR-005: Supabase for user data only

**Decision**: Supabase stores user projects and palette colours. Colour datasets are NOT in Supabase.

**Rationale**:
- Colour datasets are static reference data — no reason to query a database for them
- Putting them in Supabase would add latency, cost, and complexity
- Static JSON is faster, cheaper, and works offline

**What IS in Supabase**: User accounts (Auth), saved projects, palette colours with notes, computed match results.

---

## ADR-006: Save match results to DB, don't recompute on load

**Decision**: When a user saves a colour to a project, save the Pantone code, RAL code, and ΔE values directly to the `palette_colours` table.

**Rationale**:
- Recomputing matches on every project load is wasteful
- Dataset may be updated — saving the result at the time of selection preserves the user's intent
- Enables CSV export without needing the matching algorithm

---

## ADR-007: Next.js App Router + Server Components

**Decision**: Use Next.js 14 App Router with Server Components for project pages, Client Components for the canvas/eyedropper.

**Rationale**:
- Project list and project detail pages are good Server Component candidates (data fetching)
- Canvas interaction (eyedropper, zoom, mousemove) requires Client Components
- Aligns with official Vercel/Supabase starter kit patterns

---

## ADR-008: No external canvas library

**Decision**: Use native Canvas 2D API for image rendering, zoom, and pixel sampling.

**Rationale**:
- Pixel sampling (`getImageData`) is built into the Canvas API — no library needed
- Zoom/pan is simple affine transforms on a 2D context
- Avoids bundle bloat (fabric.js, konva.js etc. are 200-400KB each)
- Full control over magnifier loupe rendering

**The only canvas-related npm package needed**: None. Native `HTMLCanvasElement` + `CanvasRenderingContext2D` is sufficient.

---

## Future Considerations (not in v1)

- **RAL Design dataset**: Add as optional toggle for architects/designers
- **NCS colour system**: Used in Scandinavian/UK interior architecture — could be added same way
- **BS4800 British Standard**: UK government/infrastructure standard — relevant for some sign clients
- **Pantone Metallics**: Cannot be represented in sRGB — would require special handling and a user warning
- **PDF support**: Needs server-side PDF-to-image conversion (PDF.js or sharp) before canvas rendering
- **Multi-user teams**: Supabase RLS already supports this — add org/team table when needed
- **Supplier integration**: Export directly to supplier's order system (future API integration)
