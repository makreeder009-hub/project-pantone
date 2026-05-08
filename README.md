# Sign Colour Matcher — Claude Code Init Pack

This folder is a **jumpstart pack** for building the Sign Colour Matcher app using Claude Code + Vercel + Supabase + GitHub.

It contains everything Claude Code needs to hit the ground running: product spec, architecture decisions, colour science documentation, dataset build scripts, core algorithm implementations, and database migrations.

---

## What's In Here

```
CLAUDE.md                       ← Claude Code reads this every session (keep it lean)
SPEC.md                         ← Full product specification
PROMPT.md                       ← First prompt to paste into Claude Code
package.json                    ← All dependencies (no guessing)
.env.local.example              ← Environment variable template

docs/
  COLOUR_SCIENCE.md             ← CIEDE2000 algorithm detail — read before touching matching code
  DATA_SOURCES.md               ← Where datasets come from, download instructions, known issues
  ARCHITECTURE.md               ← 8 key architecture decisions with rationale

lib/
  ciede2000.ts                  ← Production CIEDE2000 implementation (copy into project)
  colour-match.ts               ← Colour conversion + matching utilities (copy into project)

scripts/
  build-datasets.ts             ← Downloads Pantone + RAL data, computes Lab values, outputs JSON

supabase/
  migrations/
    001_initial_schema.sql      ← Full DB schema with RLS policies
```

---

## How To Use This Pack

### Step 1: Create your GitHub repo
```bash
gh repo create sign-colour-matcher --private
cd sign-colour-matcher
```

### Step 2: Copy this init pack into the repo root
```bash
cp -r path/to/sign-colour-matcher-init/. .
```

### Step 3: Open Claude Code
```bash
claude
```

### Step 4: Paste the contents of PROMPT.md into Claude Code
Claude Code will read all the context files and begin the build step-by-step.

### Step 5: Set up Vercel & Supabase
- Connect your GitHub repo to Vercel
- Create a Supabase project and install the Vercel integration (auto-syncs env vars)
- Copy `.env.local.example` to `.env.local` and fill in your Supabase credentials

---

## Key Research Sources

All of these were consulted during planning and are documented in the docs/ folder:

| What | URL |
|------|-----|
| Pantone Solid Coated JSON | https://github.com/brettapeters/pantones |
| RAL Classic CSV (community-corrected) | https://gist.github.com/lunohodov/1995178 |
| RAL npm package (Classic + Design + Effect) | https://github.com/ieskudero/ral-colors |
| CIEDE2000 reference implementation | https://github.com/michel-leonard/ciede2000-color-matching |
| color-diff npm (CIEDE2000 wrapper) | https://www.npmjs.com/package/color-diff |
| nearest-pantone npm | https://github.com/uxfreak/nearest-pantone |
| RGB→RAL web converter (for verification) | https://hextoral.com/hex-to-ral/ |
| RGB→Lab→all systems (for verification) | https://www.e-paint.co.uk/convert-rgb.asp |
| Next.js + Supabase starter | https://vercel.com/templates/next.js/supabase |
| Supabase + Vercel integration docs | https://supabase.com/blog/using-supabase-with-vercel |
| CLAUDE.md best practices | https://www.humanlayer.dev/blog/writing-a-good-claude-md |
| Claude Code best practices | https://code.claude.com/docs/en/best-practices |

---

## Colour Accuracy Notes

Pantone and RAL colours are physical pigment standards — their HEX representations are **approximations** for screen display. The app will always find the closest match using CIEDE2000 (the best perceptual algorithm available), but:

- ΔE < 2 = very close (most people can't tell the difference)
- ΔE 2–5 = noticeable on careful inspection
- ΔE > 5 = clearly different (show a warning)

For critical work, always confirm with a physical Pantone/RAL fan deck and order a test swatch from the paint supplier.

---

## Tech Stack Summary

| Layer | Technology | Why |
|-------|-----------|-----|
| Framework | Next.js 14 (App Router) | Full-stack, Vercel-native, Server Components |
| Styling | Tailwind CSS | Fast, utility-first, works great with shadcn/ui |
| Database | Supabase (Postgres) | Auth + DB + Storage in one; free tier generous |
| Deployment | Vercel | Zero-config for Next.js; native Supabase integration |
| Colour matching | CIEDE2000 (custom impl) | Industry standard perceptual algorithm |
| Pantone dataset | brettapeters/pantones | Clean JSON, Solid Coated set, ~1,750 colours |
| RAL dataset | lunohodov/1995178 | Most community-corrected CSV, 215 Classic colours |
| File uploads | react-dropzone | Simple, well-maintained drag-and-drop |
| Canvas | Native Canvas 2D API | No canvas library needed — see ADR-008 |
