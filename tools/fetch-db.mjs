// Fetches the full Open5e v2 compendium and writes compact JSON files to public/db/
// Run with: node tools/fetch-db.mjs
import fs from 'node:fs/promises'
import path from 'node:path'

const OUT_DIR = path.resolve('public/db')
const BASE = 'https://api.open5e.com/v2'

async function fetchAll(endpoint, limit = 100) {
  const items = []
  let url = `${BASE}/${endpoint}/?limit=${limit}`
  let page = 1
  while (url) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${endpoint} page ${page} failed: ${res.status}`)
    const data = await res.json()
    items.push(...(data.results || []))
    process.stdout.write(`\r${endpoint}: ${items.length} / ${data.count ?? '?'}   `)
    url = data.next
    page++
  }
  console.log(`\n${endpoint}: done (${items.length})`)
  return items
}

function cleanText(s) {
  return (s || '').replace(/\r\n/g, '\n').trim()
}

function buildSpells(raw) {
  return raw.map((s) => {
    const comps = [s.verbal && 'V', s.somatic && 'S', s.material && 'M'].filter(Boolean).join(', ')
    const cls = (s.classes || []).map((c) => c.name || c).filter(Boolean)
    return {
      id: s.key,
      name: s.name,
      level: s.level ?? 0,
      school: s.school?.name || 'Universal',
      classes: cls,
      castTime: s.casting_time || 'action',
      range: s.range_text || (s.range ? `${s.range} ft` : 'Self'),
      duration: s.duration || 'Instantaneous',
      components: comps + (s.material_specified ? ` (${s.material_specified})` : ''),
      concentration: !!s.concentration,
      ritual: !!s.ritual,
      damage: s.damage_roll || '',
      damageTypes: s.damage_types || [],
      save: s.saving_throw_ability || '',
      desc: cleanText(s.desc),
      higherLevel: cleanText(s.higher_level),
      source: s.document?.display_name || s.document?.name || '',
    }
  }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
}

function classifyEquipment(entry, origin) {
  const nameL = (entry.name || '').toLowerCase()
  const cat = (entry.category?.name || entry.category || '').toLowerCase()
  if (origin === 'weapon' || entry.weapon || cat.includes('weapon')) return 'weapon'
  if (origin === 'armor' || entry.armor || cat.includes('armor') || cat.includes('shield')) return 'armor'
  if (cat.includes('potion') || nameL.startsWith('potion of') || nameL.includes('elixir') || nameL.includes('philter')) return 'potion'
  if (origin === 'magic') return 'magicItem'
  return 'gear'
}

function buildEquipment({ magicitems, items, weapons, armor }) {
  const out = []
  const seen = new Set()

  // 1. Magic items (includes magic weapons, magic armor, potions, wondrous items, rings, staffs...)
  for (const m of magicitems) {
    const kind = classifyEquipment(m, 'magic')
    const w = m.weapon
    const a = m.armor
    const entry = {
      id: m.key,
      name: m.name,
      kind,
      category: m.category?.name || 'Magic Item',
      rarity: m.rarity?.name || 'Uncommon',
      attunement: !!m.requires_attunement,
      attunementDetail: m.attunement_detail || '',
      weight: parseFloat(m.weight) || 0,
      cost: m.cost && m.cost !== '0.00' ? m.cost : '',
      magical: true,
      desc: cleanText(m.desc),
      source: m.document?.display_name || m.document?.name || '',
    }
    if (w) {
      entry.damage = w.damage_dice || ''
      entry.damageType = w.damage_type?.name || ''
      entry.range = w.range || 0
      entry.longRange = w.long_range || 0
      entry.properties = (w.properties || []).map((p) => p.property?.name + (p.detail ? ` (${p.detail})` : '')).filter(Boolean)
    }
    if (a) {
      entry.acBase = a.ac_base ?? null
      entry.acDisplay = a.ac_display || ''
      entry.armorCategory = a.category || ''
      entry.stealthDisadv = !!a.grants_stealth_disadvantage
    }
    seen.add(`magic:${m.key}`)
    out.push(entry)
  }

  // 2. Mundane weapons
  for (const w of weapons) {
    if (seen.has(`w:${w.key}`)) continue
    out.push({
      id: w.key,
      name: w.name,
      kind: 'weapon',
      category: w.is_simple ? 'Simple Weapon' : 'Martial Weapon',
      rarity: 'Common',
      attunement: false,
      weight: 0,
      cost: '',
      magical: false,
      damage: w.damage_dice || '',
      damageType: w.damage_type?.name || '',
      range: w.range || 0,
      longRange: w.long_range || 0,
      properties: (w.properties || []).map((p) => p.property?.name + (p.detail ? ` (${p.detail})` : '')).filter(Boolean),
      desc: (w.properties || []).map((p) => p.property?.desc).filter(Boolean).join('\n\n'),
      source: w.document?.display_name || w.document?.name || '',
    })
  }

  // 3. Mundane armor
  for (const a of armor) {
    out.push({
      id: a.key,
      name: a.name,
      kind: 'armor',
      category: a.category ? `${a.category} armor` : 'Armor',
      rarity: 'Common',
      attunement: false,
      weight: 0,
      cost: '',
      magical: false,
      acBase: a.ac_base ?? null,
      acDisplay: a.ac_display || '',
      armorCategory: a.category || '',
      stealthDisadv: !!a.grants_stealth_disadvantage,
      desc: a.ac_display ? `Armor Class: ${a.ac_display}${a.grants_stealth_disadvantage ? ' (Stealth disadvantage)' : ''}` : '',
      source: a.document?.display_name || a.document?.name || '',
    })
  }

  // 4. Mundane items / gear / potions
  for (const it of items) {
    const kind = classifyEquipment(it, 'item')
    out.push({
      id: it.key,
      name: it.name,
      kind,
      category: it.category?.name || 'Adventuring Gear',
      rarity: 'Common',
      attunement: false,
      weight: parseFloat(it.weight) || 0,
      cost: it.cost && it.cost !== '0.00' ? it.cost : '',
      magical: false,
      desc: cleanText(it.desc),
      source: it.document?.display_name || it.document?.name || '',
    })
  }

  return out.sort((a, b) => a.name.localeCompare(b.name))
}

function buildAbilities({ feats, classes }) {
  const out = []
  for (const ft of feats) {
    const benefits = (ft.benefits || []).map((b) => `• ${b.desc}`).join('\n')
    out.push({
      id: ft.key,
      name: ft.name,
      kind: 'Feat',
      source: ft.document?.display_name || ft.document?.name || 'Feat',
      prereq: ft.prerequisite || '',
      desc: [cleanText(ft.desc), benefits].filter(Boolean).join('\n\n'),
    })
  }
  const seenFeat = new Set()
  for (const c of classes) {
    const clsName = c.name || 'Class'
    for (const f of c.features || []) {
      const dedupKey = `${f.name}|${clsName}`
      if (seenFeat.has(dedupKey)) continue
      seenFeat.add(dedupKey)
      const lvl = f.gained_at?.[0]?.level
      out.push({
        id: f.key,
        name: f.name,
        kind: 'Class Feature',
        source: lvl ? `${clsName} (Lv ${lvl})` : clsName,
        prereq: '',
        desc: cleanText(f.desc),
      })
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true })
  const [spells, magicitems, items, weapons, armor, feats, classes] = await Promise.all([
    fetchAll('spells', 100),
    fetchAll('magicitems', 100),
    fetchAll('items', 100),
    fetchAll('weapons', 100),
    fetchAll('armor', 100),
    fetchAll('feats', 100),
    fetchAll('classes', 50),
  ])

  const sDb = buildSpells(spells)
  const eDb = buildEquipment({ magicitems, items, weapons, armor })
  const aDb = buildAbilities({ feats, classes })

  await fs.writeFile(path.join(OUT_DIR, 'spells.json'), JSON.stringify(sDb))
  await fs.writeFile(path.join(OUT_DIR, 'equipment.json'), JSON.stringify(eDb))
  await fs.writeFile(path.join(OUT_DIR, 'abilities.json'), JSON.stringify(aDb))

  console.log(`Saved -> spells: ${sDb.length}, equipment: ${eDb.length}, abilities: ${aDb.length}`)
}

main().catch((e) => { console.error(e); process.exit(1) })
