# Data Sources — Research, Provenance & Download Instructions

> This document records where every colour dataset comes from, why it was chosen, and how to refresh it.

---

## Pantone Solid Coated Dataset

### What We Need
Pantone Solid Coated (PMS C) — the standard for graphic arts, signage, and paint mixing. Approximately 1,750–1,900 colours.

### Chosen Source: `brettapeters/pantones`
- **URL**: https://github.com/brettapeters/pantones
- **File**: `pantone-coated.json`
- **Format**: `[{ "name": "100 C", "hex": "#F4ED7C" }, ...]`
- **Licence**: No explicit licence — hex values are public domain; Pantone names are trademarked but widely published
- **Why**: Clean JSON, coated-only set, widely used in open-source colour tools

### Alternative / Cross-reference Sources
| Source | URL | Notes |
|--------|-----|-------|
| Margaret2/pantone-colors | https://github.com/Margaret2/pantone-colors | 2,310 Fashion/Home+Interiors (TCX/TPG) — NOT the PMS Solid Coated set |
| adonald/Pantone-CMYK-RGB-Hex | https://github.com/adonald/Pantone-CMYK-RGB-Hex | JSON with PMS code, CMYK, RGB, Hex — good cross-reference |
| rgb.to/pantone | https://rgb.to/pantone | Web scrape source (used by jaysobel) — good for verification |
| Pantone Official API | https://www.pantone.com/pantone-api | Paid GraphQL API — accurate but licensed; not worth cost at our scale |
| aj90909 2024 V5 | https://github.com/aj90909/unofficial-pantone-solid-coated-2024-v5 | 3,219 colours extracted via Photoshop Lab values — most accurate Lab values available but requires processing |

### Known Issues
- Pantone hex values are sRGB approximations — they are NOT exact representations of the physical ink
- Different sources list slightly different hex values for the same PMS code (variance of ΔE 1–3 is normal)
- Metallic, fluorescent, and pastel Pantones cannot be accurately represented in sRGB — flag these to users

### How to Download & Process
```bash
# Download raw dataset
curl -o scripts/raw/pantone-coated-raw.json \
  https://raw.githubusercontent.com/brettapeters/pantones/master/pantone-coated.json

# Run build script to compute Lab values
npx ts-node scripts/build-pantone-dataset.ts
# Output: lib/colour-data/pantone-solid-coated.json
```

---

## RAL Classic Dataset

### What We Need
RAL Classic — 215 standardised colours used for powder coating and wet spray in European/UK sign industry.

### Chosen Source: `lunohodov/1995178` GitHub Gist
- **URL**: https://gist.github.com/lunohodov/1995178
- **Format**: CSV with columns: HEX, RAL, German, English, French
- **Why**: Most community-corrected source — errors spotted and fixed over years in comments. Widely cited across colour tools.

### Alternative / Cross-reference Sources
| Source | URL | Notes |
|--------|-----|-------|
| ieskudero/ral-colors (npm) | https://github.com/ieskudero/ral-colors | NPM package: RAL Classic + Effect + Design as importable JS |
| pixelbrackets/ral-color-chart | https://github.com/pixelbrackets/ral-color-chart | PHP package, good clean data |
| Dezzpil/RAL-JSON | https://github.com/Dezzpil/RAL-JSON | JSON, parsed from ralcolor.com (2014) |
| ralcolor.com | https://www.ralcolor.com | Web reference — commonly used by paint suppliers |
| RAL official (paid) | https://www.ral-farben.de | Authoritative — official Lab values available via paid software |
| edwindj/ral (R package) | https://github.com/edwindj/ral | R data package — good hex values, includes German names |

### RAL Design Dataset (optional, future)
- 1,825 additional colours for architectural specification
- Source: `ieskudero/ral-colors` npm package (includes design system)
- Relevant for powder coat only if supplier stocks RAL Design — most UK sign suppliers stock Classic only

### Known Issues — IMPORTANT
RAL hex values vary between sources. This is a fundamental limitation:
- RAL colours are defined by physical pigment formulas, not digital values
- Multiple "valid" conversions to sRGB exist (from D50 vs D65 illuminants, different measurement conditions)
- For RAL 7039, authoritative sources disagree by up to ΔE 4 on the hex representation
- **Mitigation**: Our matching still finds the closest RAL, which is always correct relative to our dataset. The limitation is that the "correct" hex for that RAL may differ from what a supplier expects.
- **Recommendation for users**: Always order a physical RAL swatch card for critical jobs

### How to Download & Process
```bash
# Download raw CSV
curl -o scripts/raw/ral-classic-raw.csv \
  https://gist.githubusercontent.com/lunohodov/1995178/raw/ral-classic.csv

# Run build script
npx ts-node scripts/build-ral-dataset.ts
# Output: lib/colour-data/ral-classic.json
```

---

## CIEDE2000 Implementation

### Chosen Source: `michel-leonard/ciede2000-color-matching`
- **URL**: https://github.com/michel-leonard/ciede2000-color-matching
- **Language**: Available in JavaScript/TypeScript and 40+ other languages
- **Validation**: Tested against 80 trillion random colour pairs; validated against Netflix VMAF, Fogra, and CalTech ΔE00 calculations
- **Accuracy**: No deviation greater than 10⁻¹² detected

### Alternative
- `color-diff` npm package (https://www.npmjs.com/package/color-diff) — wraps CIEDE2000; BSD-3 licence; 50 dependants; good for production use
- `nearest-pantone` npm (https://github.com/uxfreak/nearest-pantone) — uses CIEDE2000 but bundles its own dataset (useful for cross-reference)

### Recommendation
Implement CIEDE2000 directly from `michel-leonard` reference in `/lib/ciede2000.ts`. This avoids a runtime dependency and keeps the function pure and testable. The implementation is ~60 lines of TypeScript.

---

## Other Useful References

### The Color API (free, online)
- URL: https://www.thecolorapi.com/
- Converts HEX to RGB, CMYK, HSL, HSV, XYZ, named colour
- Does NOT return Pantone or RAL — but useful for displaying human-readable colour names alongside matches

### rgb.to
- URL: https://rgb.to/ral
- Web tool for RGB → RAL conversion (good for manual verification during development)

### e-paint.co.uk converter
- URL: https://www.e-paint.co.uk/convert-rgb.asp
- Converts RGB to RAL, BS4800, NCS, Pantone, Dulux, and more
- Excellent for cross-checking our matches during QA

### hextoral.com
- URL: https://hextoral.com/hex-to-ral/
- Supports RAL Classic and RAL Design — good for verifying edge cases

---

## Dataset Size & Performance

| Dataset               | Entries | JSON size (with Lab) | Match time (CIEDE2000, browser) |
|-----------------------|---------|----------------------|----------------------------------|
| Pantone Solid Coated  | ~1,750  | ~180KB               | ~3ms                             |
| RAL Classic           | 215     | ~22KB                | <1ms                             |
| RAL Design (optional) | 1,825   | ~188KB               | ~3ms                             |

Total static JSON budget: ~200–400KB — acceptable to bundle or load once.

**Strategy**: Import JSON as ES modules at build time. Next.js will tree-shake unused entries in server components; on the client, load once into a module-scoped variable.

---

## Licence Considerations

- **Pantone hex values**: The actual hex numbers are published freely on Pantone's website and widely reproduced. Pantone trademarks the *names* (e.g. "Living Coral") but not the mathematical values. Using hex + code number is widely considered acceptable for tooling.
- **RAL hex values**: RAL codes and their approximate hex representations are public domain data. The official RAL Institute sells precise spectral data, but the community hex approximations have been freely published for 20+ years.
- **CIEDE2000 algorithm**: Published by CIE as an open standard. No patent restrictions. All implementations reviewed are MIT or BSD licensed.

**Recommendation**: Include a disclaimer in the app UI noting that colour matches are approximations and that physical Pantone/RAL fan decks should be used for final specification.
