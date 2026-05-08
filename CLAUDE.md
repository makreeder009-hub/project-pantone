# Sign Colour Matcher — Claude Code Context

## What This Is
A web app for a UK sign company to accurately match colours from customer logos/images to:
- **Pantone** codes (wet spray paint — any colour)
- **RAL Classic** codes (wet spray + powder coat)
- **HEX** (digital print — exact match, no conversion needed)

Users drag/drop a PNG or JPG of a logo, use an eyedropper to sample colours, and get the closest Pantone/RAL matches with perceptual accuracy scores (ΔE via CIEDE2000 algorithm).

## Stack
- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Backend/DB**: Supabase (Postgres + Auth + Storage)
- **Deployment**: Vercel
- **Repo**: GitHub

## Key Directories
```
/app                    # Next.js App Router pages & layouts
/app/api                # Route handlers (server-side colour matching)
/components             # Reusable UI components
/lib                    # Colour science utilities (CIEDE2000, RGB→Lab, etc.)
/lib/colour-data        # Pantone & RAL JSON datasets (pre-computed Lab values)
/supabase               # Migrations, seed scripts, types
/scripts                # One-time data processing scripts (seed colour DBs)
/docs                   # Research notes, architecture decisions
```

## Commands
```bash
npm run dev             # Start local dev server (localhost:3000)
npm run build           # Production build
npm run typecheck       # Run TypeScript checks
npx supabase start      # Start local Supabase
npx supabase db push    # Apply migrations to remote
npx supabase gen types  # Regenerate TypeScript types from DB schema
```

## Core Rules
- Always use CIEDE2000 (not CIE76 or Euclidean RGB) for colour difference — see /lib/ciede2000.ts
- Colour datasets live as static JSON in /lib/colour-data — never fetch them at runtime from external APIs
- Pre-compute Lab* values at build/seed time; never convert RGB→Lab on every user request
- RAL Classic (215 colours) is the powder coat dataset — flag clearly in UI when ΔE > 5
- Pantone Solid Coated (~1,750 colours) is the wet spray dataset
- All user colour palette data saved to Supabase `palettes` and `palette_colours` tables
- See /docs/COLOUR_SCIENCE.md for algorithm details before touching matching logic
- See /docs/DATA_SOURCES.md for dataset provenance and known accuracy limitations

## Environment Variables
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```
