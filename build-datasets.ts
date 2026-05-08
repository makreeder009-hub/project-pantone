#!/usr/bin/env ts-node
/**
 * build-datasets.ts
 *
 * Downloads raw Pantone and RAL colour data, computes CIE L*a*b* values
 * for every entry, and writes optimised JSON files to /lib/colour-data/
 *
 * Run once during project setup, or whenever datasets need refreshing.
 *
 * Usage:
 *   npx ts-node scripts/build-datasets.ts
 *
 * Requirements:
 *   npm install -D ts-node @types/node node-fetch
 */

import fs from 'fs'
import path from 'path'

// ============================================================
// COLOUR SCIENCE UTILITIES
// (duplicated here to keep script self-contained)
// ============================================================

interface RGB { r: number; g: number; b: number }
interface Lab { L: number; a: number; b: number }

interface ColourEntry {
  code: string
  name: string
  hex: string
  L: number
  a: number
  b: number
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').toLowerCase()
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

function srgbChannelToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

function hexToLab(hex: string): Lab {
  const { r, g, b } = hexToRgb(hex)

  // sRGB → Linear RGB
  const lr = srgbChannelToLinear(r)
  const lg = srgbChannelToLinear(g)
  const lb = srgbChannelToLinear(b)

  // Linear RGB → XYZ (D65, sRGB matrix)
  const X = lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375
  const Y = lr * 0.2126729 + lg * 0.7151522 + lb * 0.0721750
  const Z = lr * 0.0193339 + lg * 0.1191920 + lb * 0.9503041

  // XYZ → Lab (D65 white point)
  const Xn = 0.95047, Yn = 1.00000, Zn = 1.08883
  function f(t: number): number {
    return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  }
  const fx = f(X / Xn), fy = f(Y / Yn), fz = f(Z / Zn)

  return {
    L: parseFloat((116 * fy - 16).toFixed(4)),
    a: parseFloat((500 * (fx - fy)).toFixed(4)),
    b: parseFloat((200 * (fy - fz)).toFixed(4)),
  }
}

// ============================================================
// PANTONE SOLID COATED
// Source: github.com/brettapeters/pantones
// ============================================================

async function buildPantoneDataset(): Promise<void> {
  console.log('📦 Building Pantone Solid Coated dataset...')

  const url = 'https://raw.githubusercontent.com/brettapeters/pantones/master/pantone-coated.json'

  let raw: Array<{ name: string; hex: string }>

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    raw = await res.json()
    console.log(`   Downloaded ${raw.length} Pantone entries`)
  } catch (err) {
    console.error('   ❌ Download failed. Trying local fallback...')
    const localPath = path.join(__dirname, 'raw', 'pantone-coated-raw.json')
    if (!fs.existsSync(localPath)) {
      throw new Error(`No local fallback found at ${localPath}. Run:\ncurl -o scripts/raw/pantone-coated-raw.json https://raw.githubusercontent.com/brettapeters/pantones/master/pantone-coated.json`)
    }
    raw = JSON.parse(fs.readFileSync(localPath, 'utf8'))
    console.log(`   Using local file: ${raw.length} entries`)
  }

  const entries: ColourEntry[] = raw
    .filter(c => c.hex && c.hex.length >= 6)
    .map(c => {
      const hex = c.hex.startsWith('#') ? c.hex : `#${c.hex}`
      const lab = hexToLab(hex)
      return {
        code: c.name.startsWith('PMS') ? c.name : `PMS ${c.name}`,
        name: c.name.replace(/^PMS\s*/i, '').replace(/\s+C$/, '').trim(),
        hex: hex.toUpperCase(),
        L: lab.L,
        a: lab.a,
        b: lab.b,
      }
    })

  const outPath = path.join(__dirname, '..', 'lib', 'colour-data', 'pantone-solid-coated.json')
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, JSON.stringify(entries, null, 2))
  console.log(`   ✅ Written ${entries.length} entries to ${outPath}`)
  console.log(`   📊 File size: ${(fs.statSync(outPath).size / 1024).toFixed(1)}KB`)
}

// ============================================================
// RAL CLASSIC
// Source: gist.github.com/lunohodov/1995178
// ============================================================

async function buildRalDataset(): Promise<void> {
  console.log('\n📦 Building RAL Classic dataset...')

  // The gist is a CSV: HEX, RAL, German, English, French
  const url = 'https://gist.githubusercontent.com/lunohodov/1995178/raw/ral-classic.csv'

  let csvText: string

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    csvText = await res.text()
    console.log('   Downloaded RAL CSV')
  } catch (err) {
    console.error('   ❌ Download failed. Trying local fallback...')
    const localPath = path.join(__dirname, 'raw', 'ral-classic-raw.csv')
    if (!fs.existsSync(localPath)) {
      throw new Error(`No local fallback. Run:\ncurl -o scripts/raw/ral-classic-raw.csv https://gist.githubusercontent.com/lunohodov/1995178/raw/ral-classic.csv`)
    }
    csvText = fs.readFileSync(localPath, 'utf8')
  }

  // Parse CSV (skip header row)
  const lines = csvText.trim().split('\n').slice(1)
  const entries: ColourEntry[] = []

  for (const line of lines) {
    // Handle quoted fields
    const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''))
    if (cols.length < 4) continue

    const [hex, ralNumber, , englishName] = cols
    if (!hex || !ralNumber || !englishName) continue

    const cleanHex = hex.startsWith('#') ? hex : `#${hex}`
    const lab = hexToLab(cleanHex)

    entries.push({
      code: `RAL ${ralNumber}`,
      name: englishName.trim(),
      hex: cleanHex.toUpperCase(),
      L: lab.L,
      a: lab.a,
      b: lab.b,
    })
  }

  const outPath = path.join(__dirname, '..', 'lib', 'colour-data', 'ral-classic.json')
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, JSON.stringify(entries, null, 2))
  console.log(`   ✅ Written ${entries.length} RAL Classic entries to ${outPath}`)
  console.log(`   📊 File size: ${(fs.statSync(outPath).size / 1024).toFixed(1)}KB`)
}

// ============================================================
// MAIN
// ============================================================

async function main() {
  console.log('🎨 Sign Colour Matcher — Dataset Builder')
  console.log('=========================================\n')

  const rawDir = path.join(__dirname, 'raw')
  fs.mkdirSync(rawDir, { recursive: true })

  await buildPantoneDataset()
  await buildRalDataset()

  console.log('\n✅ All datasets built successfully.')
  console.log('   Files written to: lib/colour-data/')
  console.log('   Next step: import these in lib/colour-match.ts')
}

main().catch(err => {
  console.error('\n❌ Build failed:', err.message)
  process.exit(1)
})
