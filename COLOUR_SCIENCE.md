# Colour Science — Algorithm & Implementation Guide

> Read this before touching any code in /lib/ciede2000.ts or /lib/colour-match.ts

---

## Why CIEDE2000 (Not Euclidean RGB)

RGB distance is fast but perceptually wrong. A ΔE of 10 in RGB space might be invisible to the human eye in one part of the colour spectrum but glaringly obvious in another — particularly blues and purples, which are common in corporate logos.

**CIEDE2000** is the current international standard for perceptual colour difference (ISO/CIE 11664-6). It's what professional colour management software (Photoshop, RIP software, spectrophotometers) uses internally.

**Rule:** Never use `Math.sqrt((r1-r2)² + (g1-g2)² + (b1-b2)²)` for colour matching. Always use CIEDE2000.

---

## The Full Colour Pipeline

Every colour the user samples goes through this exact pipeline:

```
HEX string
    ↓ hexToRgb()
sRGB (0-255 integers)
    ↓ rgbToLinear()   [gamma expansion]
Linear RGB (0-1 floats)
    ↓ linearRgbToXyz()  [D65 illuminant matrix]
XYZ (relative to D65 white point)
    ↓ xyzToLab()
CIE L*a*b*
    ↓ ciede2000(lab1, lab2)
ΔE value (perceptual difference)
```

---

## Step 1: HEX → sRGB
```typescript
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '')
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}
```

---

## Step 2: sRGB → Linear RGB (gamma expansion)
```typescript
function srgbToLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}
```

---

## Step 3: Linear RGB → XYZ (D65 illuminant)
Use the standard IEC 61966-2-1 matrix:
```typescript
function linearRgbToXyz(r: number, g: number, b: number) {
  return {
    X: r * 0.4124564 + g * 0.3575761 + b * 0.1804375,
    Y: r * 0.2126729 + g * 0.7151522 + b * 0.0721750,
    Z: r * 0.0193339 + g * 0.1191920 + b * 0.9503041,
  }
}
// D65 white point: Xn=0.95047, Yn=1.00000, Zn=1.08883
```

---

## Step 4: XYZ → CIE L*a*b*
```typescript
function xyzToLab(X: number, Y: number, Z: number) {
  const Xn = 0.95047, Yn = 1.00000, Zn = 1.08883
  function f(t: number) {
    return t > 0.008856 ? Math.cbrt(t) : (7.787 * t) + (16 / 116)
  }
  const fx = f(X / Xn), fy = f(Y / Yn), fz = f(Z / Zn)
  return {
    L: (116 * fy) - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}
```

---

## Step 5: CIEDE2000

**Reference implementation**: `github.com/michel-leonard/ciede2000-color-matching`

This is the most rigorously validated open-source implementation — tested against Netflix VMAF and Fogra. Use it verbatim, do not simplify.

Key corrections CIEDE2000 makes over CIE94:
- Hue rotation term (RT) for blue region (hues ~275°)
- Lightness weighting (SL)
- Chroma weighting (SC)  
- Hue weighting (SH)
- Parametric factors kL=kC=kH=1

```typescript
// Full implementation in /lib/ciede2000.ts
// Input: two Lab objects { L, a, b }
// Output: ΔE value (0 = identical, 1 = just noticeable, 5+ = clearly different)
export function ciede2000(lab1: Lab, lab2: Lab): number { ... }
```

---

## Pre-computing Lab Values for Datasets

All colour dataset entries have their Lab values pre-computed at build time (not at query time). This means the matching loop only runs CIEDE2000, never the RGB→Lab pipeline.

**Dataset entry format:**
```typescript
interface ColourEntry {
  code: string      // "PMS 1655 C" or "RAL 2004"
  name: string      // "Orange" or "Pure Orange"
  hex: string       // "#FF6600"
  L: number         // Pre-computed L* (lightness 0-100)
  a: number         // Pre-computed a* (green-red axis)
  b: number         // Pre-computed b* (blue-yellow axis)
}
```

**Matching function:**
```typescript
export function findClosest(
  inputLab: Lab,
  dataset: ColourEntry[],
  topN: number = 3
): Array<ColourEntry & { deltaE: number }> {
  return dataset
    .map(entry => ({
      ...entry,
      deltaE: ciede2000(inputLab, { L: entry.L, a: entry.a, b: entry.b })
    }))
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, topN)
}
```

Matching 2,000 colours takes ~2-5ms in the browser. No server round-trip needed.

---

## ΔE Thresholds — Industry Standard Guidance

| ΔE    | Perceptual meaning               | UI treatment              |
|-------|----------------------------------|---------------------------|
| 0–1   | Imperceptible difference          | ✅ Excellent (green)       |
| 1–2   | Perceptible only to trained eye   | ✅ Very Good (green)       |
| 2–3.5 | Perceptible to most observers     | ⚠️ Good (amber)            |
| 3.5–5 | Clearly different colours         | ⚠️ Acceptable (amber)      |
| 5–10  | Related but distinctly different  | ❌ Poor (red) — warn user  |
| 10+   | Different colour family           | ❌ Very Poor               |

**Powder coat rule:** Show this warning at ΔE > 5:
> "This colour may not be achievable in powder coat. The closest RAL is [X] but it differs noticeably. Consider wet spray painting instead."

---

## Known Limitations

1. **Screen ≠ Paint**: HEX values for Pantone/RAL are sRGB approximations of physical pigments. No digital representation is truly accurate — physical fan decks are the authoritative reference.

2. **RAL hex variance**: Different sources publish different hex values for the same RAL code. We use the `lunohodov/1995178` dataset as it's the most community-corrected. Differences of 3-5 ΔE between sources are normal.

3. **Pantone C vs U**: Pantone Solid Coated (C) and Uncoated (U) are different physical inks. Our dataset covers Coated only — the relevant set for signage.

4. **Metamerism**: Two colours with ΔE < 1 on screen might look different under different light sources (daylight vs. fluorescent). For critical matches, always request a physical Pantone/RAL swatch from the paint supplier.

5. **Metallic & fluorescent Pantones**: Cannot be represented in sRGB. If a user needs a metallic, direct them to Pantone Metallics physical guide.
