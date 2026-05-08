# Claude Code — First Session Prompt

> Paste the following prompt verbatim into Claude Code when starting the first build session.
> Make sure you are in the project root directory with this init pack as context.

---

## PROMPT TO PASTE:

```
Read CLAUDE.md, SPEC.md, docs/COLOUR_SCIENCE.md, docs/DATA_SOURCES.md, and docs/ARCHITECTURE.md before doing anything else.

Then do the following in order — confirm each major step with me before proceeding to the next:

STEP 1 — PROJECT SCAFFOLDING
Set up a new Next.js 14 App Router project with TypeScript and Tailwind CSS. Install all dependencies listed in package.json. Configure Supabase (supabase/ssr) for cookie-based auth. Set up the full directory structure as defined in SPEC.md. Do not create any UI yet.

STEP 2 — COLOUR SCIENCE LAYER
Copy lib/ciede2000.ts and lib/colour-match.ts from the init pack. Write unit tests for ciede2000() using these known test pairs:
  - Lab(50,0,0) vs Lab(50,0,0) → ΔE = 0
  - Lab(50,25,0) vs Lab(50,0,0) → ΔE ≈ 24.2 (high chroma diff)
  - Lab(50,0,0) vs Lab(50,1,0) → ΔE ≈ 1 (just noticeable)
Confirm tests pass before continuing.

STEP 3 — DATASET BUILD
Run scripts/build-datasets.ts to download and build the Pantone and RAL JSON files into lib/colour-data/. Verify both files exist and contain entries with L, a, b values. Spot-check: PMS 032 C should have hex close to #EF3340 (red); RAL 5005 should have hex close to #1E2460 (dark blue).

STEP 4 — DATABASE
Apply the Supabase migration in supabase/migrations/001_initial_schema.sql. Verify the projects and palette_colours tables exist with correct columns and RLS policies enabled.

STEP 5 — CORE UI
Build the main page (app/page.tsx) with:
  - Image drop zone (react-dropzone) that renders to a <canvas>
  - Eyedropper tool that samples pixels on click
  - Magnifier loupe that shows zoomed pixel on mousemove
  - Zoom in/out and reset controls
  - Sampled colour chips panel

STEP 6 — MATCH PANEL
Build the MatchPanel component that shows:
  - Pantone Solid Coated: top 3 matches with swatch, code, name, ΔE badge
  - RAL Classic: top 3 matches, with powder coat warning if best ΔE > 5
  - Digital Print: exact HEX and RGB with copy button

STEP 7 — PROJECTS & AUTH
Build the projects list page and project detail page. Add Supabase auth (email/password). Enable saving sampled colours to a project with notes. Enable CSV export.

After each step, run npm run typecheck and fix any TypeScript errors before moving to the next step.
```

---

## TIPS FOR THE BUILD SESSION

- Use **Plan Mode** (Shift+Tab twice in Claude Code) before Step 1 to let Claude analyse the init pack and plan its approach
- Keep each session scoped to 1-2 steps — don't try to do all 7 in one go
- After Step 3, manually verify the JSON datasets look correct before proceeding
- After Step 4, check Supabase dashboard to confirm tables and RLS policies exist
- Commit after each step: `git add -A && git commit -m "Step N: description"`
