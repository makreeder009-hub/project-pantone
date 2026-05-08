# Sign Colour Matcher — Full Product Specification

## Problem Statement
Sign companies receive customer logos (PNG, PDF, JPG) and need to specify paint colours for:
1. **Wet spray** — can be mixed to any colour; specify nearest Pantone AND RAL
2. **Powder coat** — limited to RAL Classic only; specify nearest RAL, flag if poor match
3. **Digital print** — use exact HEX; no conversion needed

Currently done manually by eye, using physical Pantone/RAL fan decks. This wastes time and introduces human error.

---

## Core User Flow

```
1. User drops/uploads a PNG or JPG of the customer's logo
2. Canvas renders the image; user activates eyedropper tool
3. User clicks a pixel on the image — RGB value is sampled
4. App converts RGB → CIE L*a*b* (D65 illuminant, sRGB)
5. CIEDE2000 algorithm finds closest matches in:
   a. Pantone Solid Coated dataset (~1,750 colours)
   b. RAL Classic dataset (215 colours)
6. Results shown with ΔE scores and confidence labels
7. User can save colours to a named project palette
8. User can add notes to each colour (e.g. "main logo body")
9. User can export the full palette as CSV for the paint supplier
```

---

## Pages & Routes

### `/` — Main App (colour picker)
- Full-width canvas drop zone
- Toolbar: Eyedropper, Zoom In/Out, Reset, Load New Image
- Sampled colours panel (chips, clickable to reselect)
- Right panel: live colour preview + match results

### `/projects` — Project List
- List of saved projects (name, date, colour count)
- Create new project
- Open existing project

### `/projects/[id]` — Project Detail
- Full palette view for this project
- Edit project name
- Export as CSV
- Each colour with notes, Pantone code, RAL code, HEX

### `/api/match` — Server Route (optional, for heavy lifting)
- POST: `{ hex: string }`
- Returns: `{ pantone: Match[], ral: Match[] }`
- Falls back to client-side if offline

---

## Database Schema (Supabase / Postgres)

```sql
-- Users managed by Supabase Auth

CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE palette_colours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  hex TEXT NOT NULL,                    -- e.g. "#FF6600"
  r SMALLINT NOT NULL,
  g SMALLINT NOT NULL,
  b SMALLINT NOT NULL,
  lab_l REAL NOT NULL,                  -- Pre-computed L* value
  lab_a REAL NOT NULL,                  -- Pre-computed a* value
  lab_b REAL NOT NULL,                  -- Pre-computed b* value
  pantone_code TEXT,                    -- e.g. "PMS 1655 C"
  pantone_name TEXT,
  pantone_hex TEXT,
  pantone_delta_e REAL,
  ral_code TEXT,                        -- e.g. "RAL 2004"
  ral_name TEXT,
  ral_hex TEXT,
  ral_delta_e REAL,
  notes TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Row Level Security
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE palette_colours ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own their projects"
  ON projects FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own their palette colours"
  ON palette_colours FOR ALL
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));
```

---

## Colour Science Requirements

### Algorithm: CIEDE2000 (mandatory)
- Do NOT use Euclidean RGB distance
- Do NOT use CIE76 (old ΔE formula)
- CIEDE2000 matches human colour perception, especially in blues and purples

### Colour Space Pipeline
```
Screen HEX → sRGB (0-255) → Linear RGB → XYZ (D65) → CIE L*a*b* → CIEDE2000
```

### ΔE Confidence Thresholds (industry standard)
| ΔE Range | Label         | Colour in UI |
|----------|---------------|--------------|
| 0 – 1    | Excellent      | Green        |
| 1 – 2    | Very Good      | Green        |
| 2 – 3.5  | Good           | Amber        |
| 3.5 – 5  | Acceptable     | Amber        |
| 5+       | Poor — warn    | Red          |

> **Powder coat rule**: If best RAL ΔE > 5, show a red warning: "Consider wet spray for a closer colour match."

---

## Datasets Required

### Pantone Solid Coated (~1,750 colours)
- Source: `brettapeters/pantones` on GitHub (`pantone-coated.json`)
- Format: `{ "name": "PMS 100 C", "hex": "#F4ED7C" }`
- Script in `/scripts/seed-pantone.ts` converts hex → Lab and seeds Supabase OR saves static JSON

### RAL Classic (215 colours)
- Source: `lunohodov/1995178` GitHub Gist (most community-verified)
- Format: CSV with code, name, hex
- Script in `/scripts/seed-ral.ts` converts hex → Lab

### Static JSON Strategy (recommended for performance)
Store datasets as pre-computed JSON files in `/lib/colour-data/`:
```
/lib/colour-data/pantone-solid-coated.json  — [{ code, name, hex, L, a, b }]
/lib/colour-data/ral-classic.json           — [{ code, name, hex, L, a, b }]
```
Load once at app startup (or import directly as module). CIEDE2000 matching against 2,000 colours takes <5ms client-side.

---

## Key Components

### `<ColourCanvas />` — Image display + eyedropper
- Accepts PNG/JPG via drag-drop or file input
- Renders to `<canvas>` element
- Magnifier loupe on mousemove (shows zoomed pixel + current colour)
- Click samples pixel → triggers colour match flow
- Scroll to zoom; pan when not in eyedropper mode

### `<MatchPanel />` — Shows colour match results
- Pantone card: top 3 matches with swatches, code, name, ΔE badge
- RAL card: top 3 matches with powder coat warning if ΔE > 5
- Digital Print card: exact HEX + RGB, copy buttons
- Notes textarea (auto-saves to project)

### `<PaletteChips />` — Sampled colour strip
- Horizontal scrollable list of colour chips
- Click to reselect and view matches
- × button to remove
- Selected chip highlighted with border

### `<ProjectExport />` — CSV export
- Columns: HEX, R, G, B, Pantone Code, Pantone ΔE, RAL Code, RAL Name, RAL ΔE, Notes
- One row per colour

---

## File Structure to Create

```
sign-colour-matcher/
├── CLAUDE.md
├── SPEC.md
├── .env.local.example
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.ts
│
├── app/
│   ├── layout.tsx
│   ├── page.tsx                        # Main colour picker
│   ├── projects/
│   │   ├── page.tsx                    # Project list
│   │   └── [id]/
│   │       └── page.tsx               # Project detail
│   └── api/
│       └── match/
│           └── route.ts               # Server-side matching endpoint
│
├── components/
│   ├── ColourCanvas.tsx
│   ├── MatchPanel.tsx
│   ├── PaletteChips.tsx
│   ├── ProjectExport.tsx
│   ├── EyedropperMagnifier.tsx
│   └── ui/                            # shadcn/ui components
│
├── lib/
│   ├── ciede2000.ts                   # CIEDE2000 implementation
│   ├── colour-convert.ts              # RGB→Lab, hex→RGB utilities
│   ├── colour-match.ts                # findClosest() using CIEDE2000
│   ├── supabase/
│   │   ├── client.ts                  # Browser Supabase client
│   │   └── server.ts                  # Server Supabase client
│   └── colour-data/
│       ├── pantone-solid-coated.json  # ~1,750 entries with L*a*b*
│       └── ral-classic.json           # 215 entries with L*a*b*
│
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql
│       └── 002_rls_policies.sql
│
├── scripts/
│   ├── build-pantone-dataset.ts       # Converts raw Pantone JSON → Lab JSON
│   └── build-ral-dataset.ts           # Converts RAL CSV → Lab JSON
│
└── docs/
    ├── COLOUR_SCIENCE.md
    └── DATA_SOURCES.md
```

---

## UI/UX Notes
- Dark mode supported (Tailwind dark:)
- Mobile responsive but desktop-first (eyedropper works best on desktop)
- No heavy dependencies — keep bundle lean
- Shadcn/ui for UI components (already in Next.js/Tailwind ecosystem)
- Use `react-dropzone` for file drop handling
- Canvas zoom/pan: native canvas transforms (no canvas library needed)
