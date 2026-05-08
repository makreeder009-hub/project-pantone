/**
 * lib/colour-match.ts
 *
 * Core colour conversion and matching utilities.
 * Used both client-side (browser canvas sampling) and server-side (API route).
 */

import { ciede2000, type Lab, type ConfidenceLevel, deltaEToConfidence } from './ciede2000'

// ============================================================
// TYPES
// ============================================================

export interface RGB {
  r: number  // 0-255
  g: number  // 0-255
  b: number  // 0-255
}

export interface ColourEntry {
  code: string    // "PMS 1655 C" or "RAL 2004"
  name: string    // "Orange" or "Pure Orange"
  hex: string     // "#FF6600"
  L: number       // Pre-computed L* (lightness)
  a: number       // Pre-computed a* (green-red)
  b: number       // Pre-computed b* (blue-yellow)
}

export interface ColourMatch extends ColourEntry {
  deltaE: number
  confidence: ConfidenceLevel
}

export interface SampledColour {
  hex: string
  rgb: RGB
  lab: Lab
  pantoneMatches: ColourMatch[]
  ralMatches: ColourMatch[]
}

// ============================================================
// HEX / RGB UTILITIES
// ============================================================

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').toLowerCase().padStart(6, '0')
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b]
    .map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

export function isValidHex(hex: string): boolean {
  return /^#?[0-9A-Fa-f]{6}$/.test(hex)
}

// ============================================================
// COLOUR SPACE CONVERSION: sRGB → CIE L*a*b*
// Uses D65 illuminant (standard for sRGB)
// ============================================================

function srgbChannelToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

export function rgbToLab(r: number, g: number, b: number): Lab {
  // Step 1: sRGB → Linear RGB (gamma expansion)
  const lr = srgbChannelToLinear(r)
  const lg = srgbChannelToLinear(g)
  const lb = srgbChannelToLinear(b)

  // Step 2: Linear RGB → XYZ (D65 illuminant, IEC 61966-2-1 matrix)
  const X = lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375
  const Y = lr * 0.2126729 + lg * 0.7151522 + lb * 0.0721750
  const Z = lr * 0.0193339 + lg * 0.1191920 + lb * 0.9503041

  // Step 3: XYZ → CIE L*a*b* (D65 white point)
  const Xn = 0.95047, Yn = 1.00000, Zn = 1.08883
  function f(t: number): number {
    return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  }
  const fx = f(X / Xn), fy = f(Y / Yn), fz = f(Z / Zn)

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}

export function hexToLab(hex: string): Lab {
  const { r, g, b } = hexToRgb(hex)
  return rgbToLab(r, g, b)
}

// ============================================================
// COLOUR MATCHING — CIEDE2000
// ============================================================

/**
 * Find the N closest colours from a dataset using CIEDE2000.
 *
 * @param inputLab - The sampled colour in L*a*b* space
 * @param dataset  - Array of ColourEntry with pre-computed L, a, b values
 * @param topN     - Number of results to return (default: 3)
 */
export function findClosestColours(
  inputLab: Lab,
  dataset: ColourEntry[],
  topN: number = 3
): ColourMatch[] {
  return dataset
    .map(entry => ({
      ...entry,
      deltaE: ciede2000(inputLab, { L: entry.L, a: entry.a, b: entry.b }),
      confidence: deltaEToConfidence(
        ciede2000(inputLab, { L: entry.L, a: entry.a, b: entry.b })
      ),
    }))
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, topN)
    // Deduplicate deltaE calculation (optimise by computing once)
    .map(entry => ({
      ...entry,
      confidence: deltaEToConfidence(entry.deltaE),
    }))
}

/**
 * Optimised version that computes deltaE once per entry.
 */
export function findClosest(
  inputLab: Lab,
  dataset: ColourEntry[],
  topN: number = 3
): ColourMatch[] {
  const scored = dataset.map(entry => ({
    ...entry,
    deltaE: ciede2000(inputLab, { L: entry.L, a: entry.a, b: entry.b }),
  }))

  scored.sort((a, b) => a.deltaE - b.deltaE)

  return scored.slice(0, topN).map(entry => ({
    ...entry,
    confidence: deltaEToConfidence(entry.deltaE),
  }))
}

// ============================================================
// FULL COLOUR ANALYSIS — main entry point
// ============================================================

/**
 * Given a HEX string, return full colour analysis including
 * Pantone and RAL matches.
 *
 * Datasets are passed in as parameters so this function works
 * both on the server and in the browser.
 */
export function analyseColour(
  hex: string,
  pantoneDataset: ColourEntry[],
  ralDataset: ColourEntry[],
  topN: number = 3
): SampledColour {
  const normalised = hex.startsWith('#') ? hex : `#${hex}`
  const rgb = hexToRgb(normalised)
  const lab = rgbToLab(rgb.r, rgb.g, rgb.b)

  return {
    hex: normalised.toUpperCase(),
    rgb,
    lab,
    pantoneMatches: findClosest(lab, pantoneDataset, topN),
    ralMatches: findClosest(lab, ralDataset, topN),
  }
}

// ============================================================
// POWDER COAT WARNING
// ============================================================

/**
 * Returns true if the best RAL match is too poor for powder coat.
 * Threshold: ΔE > 5 (clearly perceptible difference).
 */
export function shouldWarnPowderCoat(bestRalDeltaE: number): boolean {
  return bestRalDeltaE > 5
}

export function getPowderCoatWarning(bestRalDeltaE: number, bestRalCode: string): string | null {
  if (!shouldWarnPowderCoat(bestRalDeltaE)) return null
  return `This colour cannot be closely matched in powder coat. The nearest option is ${bestRalCode} (ΔE ${bestRalDeltaE.toFixed(1)}), which differs noticeably. Consider wet spray for a better match.`
}
