#!/usr/bin/env node
/**
 * Генерирует .webp рядом с исходниками (jpg/jpeg/png).
 * Исходники не трогает. Повторный запуск перезаписывает только webp.
 *
 * Usage: node scripts/optimize-images.mjs
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, statSync, existsSync } from 'node:fs'
import { join, extname, basename, dirname } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname
const DIRS = ['public/img', 'public/themes', 'public/pilots']
const SKIP = new Set(['icon.svg', 'placeholder-logo.svg', 'placeholder.svg'])

const CWEBP = process.env.CWEBP || 'cwebp'

function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

function maxWidthFor(rel) {
  if (rel.includes('/pilots/')) return 640
  if (rel.includes('/teams/')) return 512
  if (/splash|poster|team\.|quote|Неонов|Катар|Абу-Даби|podium|sunset|night|car\.jpg|poster\.jpg/i.test(rel)) {
    return 1400
  }
  return 1100
}

function qualityFor(rel, ext) {
  if (rel.includes('/teams/') && ext === '.png') return 92
  if (rel.includes('/pilots/')) return 82
  if (/\.png$/i.test(rel) && /Неонов|Катар|Абу-Даби/.test(rel)) return 84
  return 82
}

function optimize(src) {
  const ext = extname(src).toLowerCase()
  if (!['.jpg', '.jpeg', '.png'].includes(ext)) return null
  if (SKIP.has(basename(src))) return null

  const rel = src.slice(ROOT.length).replace(/^\//, '')
  const out = join(dirname(src), `${basename(src, ext)}.webp`)
  const q = qualityFor(rel, ext)
  const w = maxWidthFor(rel)

  const args = [
    '-quiet',
    '-q',
    String(q),
    '-m',
    '6',
    '-mt',
    '-resize',
    String(w),
    '0',
    src,
    '-o',
    out,
  ]

  const res = spawnSync(CWEBP, args, { encoding: 'utf8' })
  if (res.status !== 0) {
    // fallback without resize if image smaller / cwebp resize quirk
    const retry = spawnSync(CWEBP, ['-quiet', '-q', String(q), '-m', '6', '-mt', src, '-o', out], {
      encoding: 'utf8',
    })
    if (retry.status !== 0) {
      console.error('FAIL', rel, retry.stderr || res.stderr)
      return null
    }
  }

  const before = statSync(src).size
  const after = statSync(out).size
  return { rel, before, after, out: out.slice(ROOT.length).replace(/^\//, '') }
}

let saved = 0
let count = 0
const rows = []

for (const dir of DIRS) {
  for (const file of walk(join(ROOT, dir))) {
    const r = optimize(file)
    if (!r) continue
    count += 1
    saved += Math.max(0, r.before - r.after)
    rows.push(r)
    const pct = r.before ? Math.round((1 - r.after / r.before) * 100) : 0
    console.log(
      `${(r.before / 1024).toFixed(0).padStart(5)}K → ${(r.after / 1024).toFixed(0).padStart(4)}K (${String(pct).padStart(2)}%)  ${r.rel}`,
    )
  }
}

console.log(`\nDone: ${count} webp, saved ~${(saved / 1024 / 1024).toFixed(1)} MB`)
