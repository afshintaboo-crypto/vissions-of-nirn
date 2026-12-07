// Deduplicates public/db/*.json by normalized name so the Dossier & Compendiums have zero duplicate entries.
import fs from 'node:fs/promises'
import path from 'node:path'

const DB_DIR = path.resolve('public/db')

const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function scoreItem(it) {
  let s = 0
  if ((it.source || '').includes('2024') || (it.id || '').startsWith('srd-2024')) s += 500
  else if ((it.id || '').startsWith('srd_')) s += 300
  if (it.kind === 'weapon' || it.kind === 'armor') s += 200
  if (it.magical) s += 50
  if (it.damage) s += 40
  if (it.acDisplay || it.acBase) s += 40
  if (it.classes?.length) s += it.classes.length * 10
  s += Math.min(300, (it.desc || '').length / 4)
  return s
}

function dedupe(list, keyFn) {
  const map = new Map()
  for (const item of list) {
    const k = keyFn(item)
    const prev = map.get(k)
    if (!prev || scoreItem(item) > scoreItem(prev)) {
      map.set(k, item)
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
}

async function run() {
  for (const [file, keyFn] of [
    ['spells.json', (s) => norm(s.name)],
    ['equipment.json', (e) => norm(e.name)],
    ['abilities.json', (a) => `${norm(a.name)}|${a.kind}`],
  ]) {
    const p = path.join(DB_DIR, file)
    const raw = JSON.parse(await fs.readFile(p, 'utf8'))
    const clean = dedupe(raw, keyFn)
    await fs.writeFile(p, JSON.stringify(clean))
    console.log(`${file}: ${raw.length} -> ${clean.length} (removed ${raw.length - clean.length} duplicates)`)
  }
}

run().catch((e) => { console.error(e); process.exit(1) })
