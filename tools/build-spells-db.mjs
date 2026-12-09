// ---------------------------------------------------------------
// tools/build-spells-db.mjs
// Idempotent builder for Nirn Adventurer's Folio Spell Database:
// 1. Official 5e 2014 SRD 5.1 (CC-BY-4.0) full-text spells
// 2. Official 5e 2014 Non-SRD reference entries (metadata + concise summaries)
// 3. Curated, balanced Elder Scrolls 5e Homebrew spells
// 4. Existing Third-Party OGL spells (preserved as Pending DM Review)
// Outputs: public/db/spells.json & public/db/spells_manifest.json
// ---------------------------------------------------------------
import fs from 'node:fs'
import path from 'node:path'
import { OFFICIAL_2014_NON_SRD, SRD_PHB_ALIASES, TASHAS_OPTIONAL_CLASSES } from './official-2014-non-srd.mjs'
import { ELDER_SCROLLS_HOMEBREW } from './elder-scrolls-homebrew.mjs'

const ROOT = process.cwd()
const SPELLS_PATH = path.join(ROOT, 'public', 'db', 'spells.json')
const MANIFEST_PATH = path.join(ROOT, 'public', 'db', 'spells_manifest.json')
const LEGACY_BACKUP = path.join(ROOT, 'tools', 'legacy-spells-backup.json')

const normName = (s) => (s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9]+/g, ' ').trim()
const slugify = (s) => (s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function normalizeCastTime(raw) {
  const s = (raw || '1 action').trim()
  if (/^action$/i.test(s)) return '1 action'
  if (/^bonus action$/i.test(s)) return '1 bonus action'
  if (/^reaction$/i.test(s)) return '1 reaction'
  if (/^1minute$/i.test(s)) return '1 minute'
  if (/^10minutes$/i.test(s)) return '10 minutes'
  if (/^1hour$/i.test(s)) return '1 hour'
  if (/^8hours$/i.test(s)) return '8 hours'
  if (/^12hours$/i.test(s)) return '12 hours'
  if (/^24hours$/i.test(s)) return '24 hours'
  return s
}

function normalizeDuration(raw) {
  const s = (raw || 'Instantaneous').trim()
  if (/^instantaneous$/i.test(s)) return 'Instantaneous'
  return s
}

function parseMaterialMeta(compStr = '', materialText = '') {
  const full = `${compStr} ${materialText}`
  const costMatch = full.match(/(\d[\d,]*\s*(?:gp|sp|cp|pp))/i)
  const consumed = /consumes|consumed/i.test(full)
  return {
    materialCost: costMatch ? costMatch[1] : '',
    materialConsumed: consumed,
  }
}

function inferMechanics(desc = '', existing = {}) {
  const low = desc.toLowerCase()
  const dmgTypes = new Set((existing.damageTypes || []).map((x) => x.toLowerCase()))
  const TYPES = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder']
  for (const t of TYPES) {
    if (new RegExp(`\\b${t}\\s+damage\\b`, 'i').test(desc)) dmgTypes.add(t)
  }

  let damage = existing.damage || ''
  if (!damage && dmgTypes.size > 0) {
    const m = desc.match(/(\d+d\d+(?:\s*\+\s*\d+)?)\s+(?:acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)\s+damage/i)
    if (m) damage = m[1].replace(/\s+/g, '')
  }

  let healing = existing.healing || ''
  if (!healing && /regains?\s+hit\s+points|regains?\s+\d+d\d+/i.test(desc)) {
    const hm = desc.match(/regains?\s+(?:hit\s+points\s+equal\s+to\s+)?(\d+d\d+(?:\s*\+\s*(?:your\s+spellcasting\s+ability\s+modifier|\d+))?)/i)
    if (hm) healing = hm[1].replace(/your spellcasting ability modifier/i, 'MOD').replace(/\s+/g, '')
  }

  let save = (existing.save || '').toUpperCase()
  if (!save) {
    const sm = desc.match(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+saving\s+throw/i)
    if (sm) save = sm[1].slice(0, 3).toUpperCase()
  } else if (save.length > 3) {
    save = save.slice(0, 3).toUpperCase()
  }

  let attackType = existing.attackType || ''
  if (!attackType) {
    if (/ranged\s+spell\s+attack/i.test(low)) attackType = 'ranged'
    else if (/melee\s+spell\s+attack/i.test(low)) attackType = 'melee'
  }

  return {
    damage,
    damageTypes: [...dmgTypes],
    healing,
    save,
    attackType,
  }
}

// Deterministic Elder Scrolls Magical Classification mapper (never replaces D&D 5e school)
export function classifyElderScrolls(spell) {
  if (Array.isArray(spell.esSchools) && spell.esSchools.length > 0) return spell.esSchools
  const set = new Set()
  const school = (spell.school || '').toLowerCase()
  const text = `${spell.name} ${spell.desc || ''}`.toLowerCase()
  const dmg = (spell.damageTypes || []).map((x) => x.toLowerCase())
  const classes = (spell.classes || []).map((x) => x.toLowerCase())

  const isHealing = !!spell.healing || /\b(heal|regain|hit points|restore|cure|reviv|resurrect|stabilize|lesser restoration|greater restoration)\b/.test(text)
  const isElementalDmg = dmg.some((d) => ['fire', 'cold', 'lightning', 'thunder', 'acid'].includes(d))

  // Primary Tamrielic Schools
  if (school === 'evocation') {
    if (isHealing) set.add('Restoration')
    else set.add('Destruction')
  } else if (school === 'abjuration') {
    if (/\b(ward|shield|armor|protect|sanctuary|aid|aura|death ward|banish)\b/.test(text)) set.add('Restoration')
    if (/\b(dispel|counterspell|antimagic|globe|nondetection|glyph|alarm|seal)\b/.test(text)) set.add('Mysticism')
    if (set.size === 0) set.add('Alteration')
  } else if (school === 'transmutation') {
    set.add('Alteration')
  } else if (school === 'illusion' || school === 'enchantment') {
    set.add('Illusion')
  } else if (school === 'conjuration') {
    set.add('Conjuration')
    if (/\b(teleport|misty step|dimension door|plane shift|gate|vortex|scatter|far step)\b/.test(text)) set.add('Mysticism')
  } else if (school === 'divination') {
    set.add('Mysticism')
  } else if (school === 'necromancy') {
    set.add('Conjuration')
    set.add('Necromancy')
  }

  if (isElementalDmg) set.add('Destruction')
  if (isHealing) set.add('Restoration')

  // Secondary Tamrielic Traditions
  if (/\b(soul|spirit|astral|ethereal|ghost|wraith|specter)\b/.test(text)) set.add('Soul Magic')
  if (/\b(blood|crimson|bleed|vampir|hemorrhage)\b/.test(text)) set.add('Blood Magic')
  if (/\b(shadow|darkness|gloom|umbral|night|invisible|stealth|muffle)\b/.test(text)) set.add('Shadow Magic')
  if (/\b(radiant|divine|holy|sacred|bless|smite|angel|celestial|hallow|ceremony)\b/.test(text) || classes.includes('paladin') && school === 'abjuration') {
    set.add('Divine Magic')
  }
  if (/\b(demon|devil|fiend|abyss|infernal|hell|oblivion|daedr|hadar|eldritch|hex)\b/.test(text)) set.add('Daedric Magic')
  if (/\b(moon|lunar|star|cosmos|astral|constellation)\b/.test(text)) set.add('Lunar Magic')
  if (/\b(beast|animal|plant|tree|vine|thorn|nature|weather|wind|earth|water|druid|wild|entangle)\b/.test(text) || (classes.includes('druid') && !classes.includes('wizard'))) {
    set.add('Nature Magic')
  }

  if (set.size === 0) set.add('Mysticism')
  return [...set]
}

async function fetchSrd51Spells() {
  const results = []
  let url = 'https://api.open5e.com/v1/spells/?document__slug=wotc-srd&limit=100'
  while (url) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Open5e fetch failed (${res.status}) for ${url}`)
    const json = await res.json()
    results.push(...(json.results || []))
    url = json.next
  }
  return results
}

async function main() {
  // 1. Preserve legacy backup once so script is 100% idempotent on repeated runs
  if (!fs.existsSync(LEGACY_BACKUP) && fs.existsSync(SPELLS_PATH)) {
    fs.copyFileSync(SPELLS_PATH, LEGACY_BACKUP)
  }
  const legacyRaw = fs.existsSync(LEGACY_BACKUP)
    ? JSON.parse(fs.readFileSync(LEGACY_BACKUP, 'utf8'))
    : []

  console.log('Fetching official D&D 5e (2014) SRD 5.1 spells (CC-BY-4.0)...')
  const srdRaw = await fetchSrd51Spells()
  console.log(`Fetched ${srdRaw.length} SRD 5.1 spells.`)

  const byKey = new Map()
  const aliasToKey = new Map()
  let duplicatesResolved = 0

  const registerSpell = (sp) => {
    const k = normName(sp.name)
    if (byKey.has(k) || aliasToKey.has(k)) {
      duplicatesResolved++
      return false
    }
    byKey.set(k, sp)
    for (const alt of sp.altNames || []) {
      aliasToKey.set(normName(alt), k)
    }
    return true
  }

  // 2. Process SRD 5.1 (2014) Full-Text Spells
  for (const r of srdRaw) {
    const name = (r.name || '').trim()
    const altNames = SRD_PHB_ALIASES[name] || []
    const classes = (r.dnd_class || '')
      .split(',')
      .map((c) => c.trim())
      .filter((c) => c && c.toLowerCase() !== 'ritual caster')
    const optionalClasses = TASHAS_OPTIONAL_CLASSES[name]
      ? TASHAS_OPTIONAL_CLASSES[name].filter((c) => !classes.includes(c))
      : []

    const compParts = [r.components || '']
    if (r.material) compParts.push(`(${r.material.replace(/\.$/, '')})`)
    const components = compParts.filter(Boolean).join(' ')
    const matMeta = parseMaterialMeta(components, r.material || '')
    const mech = inferMechanics(r.desc || '')

    const entry = {
      id: `srd2014_${slugify(name)}`,
      name,
      altNames,
      ruleset: '5e-2014',
      level: Number(r.level_int ?? 0),
      school: r.school || 'Evocation',
      classes,
      optionalClasses,
      castTime: normalizeCastTime(r.casting_time),
      range: r.range || 'Self',
      duration: normalizeDuration(r.duration),
      components,
      materialCost: matMeta.materialCost,
      materialConsumed: matMeta.materialConsumed,
      concentration: String(r.requires_concentration || r.concentration || '').toLowerCase() === 'yes' || r.requires_concentration === true,
      ritual: String(r.can_be_cast_as_ritual || r.ritual || '').toLowerCase() === 'yes' || r.can_be_cast_as_ritual === true,
      damage: mech.damage,
      damageTypes: mech.damageTypes,
      healing: mech.healing,
      save: mech.save,
      attackType: mech.attackType,
      desc: (r.desc || '').trim(),
      higherLevel: (r.higher_level || '').trim(),
      source: "Player's Handbook (2014) · SRD 5.1",
      sourceUrl: 'https://www.dndbeyond.com/spells',
      author: 'Wizards of the Coast',
      license: 'CC-BY-4.0 (SRD 5.1)',
      origin: 'official',
      contentStatus: 'full',
      approvalStatus: 'Approved',
      balanceNotes: '',
    }
    entry.esSchools = classifyElderScrolls(entry)
    registerSpell(entry)
  }

  // 3. Process Official 2014 Non-SRD Reference Spells
  for (const r of OFFICIAL_2014_NON_SRD) {
    const optionalClasses = TASHAS_OPTIONAL_CLASSES[r.name]
      ? TASHAS_OPTIONAL_CLASSES[r.name].filter((c) => !r.classes.includes(c))
      : []
    const matMeta = parseMaterialMeta(r.components, '')
    const mech = inferMechanics(r.desc, { damageTypes: r.damageTypes, save: r.save })

    const entry = {
      id: `wotc2014_${slugify(r.name)}`,
      name: r.name,
      altNames: [],
      ruleset: '5e-2014',
      level: r.level,
      school: r.school,
      classes: r.classes,
      optionalClasses,
      castTime: normalizeCastTime(r.castTime),
      range: r.range,
      duration: normalizeDuration(r.duration),
      components: r.components,
      materialCost: matMeta.materialCost,
      materialConsumed: matMeta.materialConsumed,
      concentration: r.concentration,
      ritual: r.ritual,
      damage: mech.damage,
      damageTypes: mech.damageTypes,
      healing: mech.healing,
      save: mech.save,
      attackType: mech.attackType,
      desc: r.desc,
      higherLevel: '',
      source: r.source,
      sourceUrl: 'https://www.dndbeyond.com/spells',
      author: 'Wizards of the Coast',
      license: 'Official 5e (2014) Reference Entry (Non-SRD Summary)',
      origin: 'official',
      contentStatus: 'reference',
      approvalStatus: 'Approved',
      balanceNotes: '',
    }
    entry.esSchools = classifyElderScrolls(entry)
    registerSpell(entry)
  }

  // 4. Process Curated Elder Scrolls Homebrew Spells
  for (const hb of ELDER_SCROLLS_HOMEBREW) {
    const matMeta = parseMaterialMeta(hb.components, '')
    const entry = {
      ...hb,
      ruleset: '5e-2014',
      optionalClasses: [],
      materialCost: matMeta.materialCost,
      materialConsumed: matMeta.materialConsumed,
      healing: hb.healing || '',
      sourceUrl: '',
      contentStatus: 'full',
      esSchools: classifyElderScrolls(hb),
    }
    registerSpell(entry)
  }

  // 5. Preserve Legacy Third-Party OGL Spells (exclude 2024 rules & duplicates of official spells)
  let legacy2024Removed = 0
  let thirdPartyPreserved = 0
  for (const leg of legacyRaw) {
    if ((leg.source || '').includes('2024') || (leg.id || '').startsWith('srd-2024')) {
      legacy2024Removed++
      continue
    }
    const k = normName(leg.name)
    if (byKey.has(k) || aliasToKey.has(k)) {
      duplicatesResolved++
      continue
    }
    const matMeta = parseMaterialMeta(leg.components || '', '')
    const mech = inferMechanics(leg.desc || '', {
      damage: leg.damage || '',
      damageTypes: leg.damageTypes || [],
      save: leg.save || '',
    })
    const entry = {
      id: leg.id || `tp_${slugify(leg.name)}`,
      name: (leg.name || '').trim(),
      altNames: [],
      ruleset: '5e-2014',
      level: Number(leg.level ?? 0),
      school: leg.school || 'Evocation',
      classes: Array.isArray(leg.classes) ? leg.classes : [],
      optionalClasses: [],
      castTime: normalizeCastTime(leg.castTime),
      range: leg.range || 'Self',
      duration: normalizeDuration(leg.duration),
      components: leg.components || '',
      materialCost: matMeta.materialCost,
      materialConsumed: matMeta.materialConsumed,
      concentration: !!leg.concentration,
      ritual: !!leg.ritual,
      damage: mech.damage,
      damageTypes: mech.damageTypes,
      healing: mech.healing,
      save: mech.save,
      attackType: mech.attackType,
      desc: (leg.desc || '').trim(),
      higherLevel: (leg.higherLevel || '').trim(),
      source: leg.source || 'Third-Party OGL',
      sourceUrl: 'https://open5e.com/',
      author: leg.source || 'Third-Party Publisher',
      license: 'OGL 1.0a (Third-Party)',
      origin: 'third_party',
      contentStatus: 'full',
      approvalStatus: 'Pending DM Review',
      balanceNotes: 'Imported from legacy OGL third-party supplement; awaiting DM review before player availability.',
    }
    entry.esSchools = classifyElderScrolls(entry)
    if (registerSpell(entry)) thirdPartyPreserved++
  }

  // Sort cleanly: Official -> Homebrew -> Third-Party, then level, then name
  const originRank = { official: 0, homebrew: 1, third_party: 2 }
  const finalSpells = [...byKey.values()].sort(
    (a, b) => (originRank[a.origin] ?? 9) - (originRank[b.origin] ?? 9) || a.level - b.level || a.name.localeCompare(b.name)
  )

  // Build Machine-Readable Completeness Manifest
  const official = finalSpells.filter((s) => s.origin === 'official')
  const homebrew = finalSpells.filter((s) => s.origin === 'homebrew')
  const thirdParty = finalSpells.filter((s) => s.origin === 'third_party')

  const countBy = (arr, fn) => {
    const out = {}
    for (const item of arr) {
      const keys = fn(item)
      for (const k of Array.isArray(keys) ? keys : [keys]) {
        out[k] = (out[k] || 0) + 1
      }
    }
    return out
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    ruleset: 'D&D 5e (2014 Edition)',
    totals: {
      allEntries: finalSpells.length,
      officialUnique: official.length,
      officialFullText: official.filter((s) => s.contentStatus === 'full').length,
      officialReferenceOnly: official.filter((s) => s.contentStatus === 'reference').length,
      homebrewTotal: homebrew.length,
      homebrewApproved: homebrew.filter((s) => s.approvalStatus === 'Approved' || s.approvalStatus === 'Approved with Modifications').length,
      homebrewCampaignExclusive: homebrew.filter((s) => s.approvalStatus === 'Campaign Exclusive').length,
      homebrewPendingDmReview: homebrew.filter((s) => s.approvalStatus === 'Pending DM Review').length,
      thirdPartyPreserved,
      thirdPartyPendingDmReview: thirdParty.filter((s) => s.approvalStatus === 'Pending DM Review').length,
      legacy2024Removed,
      duplicatesResolved,
    },
    officialByLevel: countBy(official, (s) => String(s.level)),
    officialByClass: countBy(official, (s) => s.classes),
    officialByPublication: countBy(official, (s) => s.source),
    officialBySchool: countBy(official, (s) => s.school),
    allByElderScrollsSchool: countBy(finalSpells, (s) => s.esSchools),
    sourcesResearched: [
      { name: 'System Reference Document 5.1 (Wizards of the Coast)', license: 'CC-BY-4.0', url: 'https://api.open5e.com/v1/spells/?document__slug=wotc-srd', status: 'Full text imported' },
      { name: "Player's Handbook (2014)", license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'SRD full text + non-SRD reference entries' },
      { name: "Xanathar's Guide to Everything / Elemental Evil Player's Companion", license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries (metadata + concise summaries)' },
      { name: "Sword Coast Adventurer's Guide", license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries (with Tasha errata)' },
      { name: "Tasha's Cauldron of Everything", license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries + optional class spell list expansions' },
      { name: "Fizban's Treasury of Dragons", license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries' },
      { name: 'Strixhaven: A Curriculum of Chaos', license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries' },
      { name: "Explorer's Guide to Wildemount", license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries (Dunamancy)' },
      { name: 'Acquisitions Incorporated', license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries' },
      { name: "Guildmasters' Guide to Ravnica", license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries (Encode Thoughts; Chaos Bolt deduplicated to XGE)' },
      { name: 'Icewind Dale: Rime of the Frostmaiden', license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries (Create Magen, Frost Fingers; Blade of Disaster deduplicated to TCE)' },
      { name: 'Spelljammer: Adventures in Space', license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries' },
      { name: 'Lost Laboratory of Kwalish', license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries' },
      { name: 'Planescape: Adventures in the Multiverse', license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries' },
      { name: 'The Book of Many Things', license: 'Proprietary (WotC)', url: 'https://www.dndbeyond.com/spells', status: 'Reference entries' },
      { name: 'DMG (2014) / Lost Mine of Phandelver / Waterdeep / Eberron / Bigby Presents', license: 'Proprietary (WotC)', status: 'Audited: introduce 0 unique player spells (reference PHB/XGE spells or class/dragonmark lists)' },
      { name: 'Tamrielic Arcana (Nirn Homebrew)', license: 'Campaign Original', status: '20 balanced Elder Scrolls 5e spells authored & audited' },
      { name: 'Legacy Third-Party OGL Supplements (Open5e)', license: 'OGL 1.0a', url: 'https://open5e.com/', status: 'Preserved separately as Pending DM Review' },
    ],
    referenceOnlyEntries: official
      .filter((s) => s.contentStatus === 'reference')
      .map((s) => ({ id: s.id, name: s.name, level: s.level, source: s.source, reason: 'Non-SRD WotC copyrighted prose; contains factual metadata and original concise summary awaiting authorized user/DM text if desired.' })),
    knownLimitations: [
      'Non-SRD official WotC spells use factual metadata and original concise summaries rather than verbatim copyrighted sourcebook text to strictly respect copyright and licensing.',
      'Unearthed Arcana playtest spells are intentionally excluded from the official 2014 catalogue.',
      'D&D 2024 (5.5e) spells and 2024 class-list revisions were purged from the previous database to enforce strict 2014 ruleset integrity.',
    ],
  }

  fs.writeFileSync(SPELLS_PATH, JSON.stringify(finalSpells), 'utf8')
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8')

  console.log('\n=== SPELL DATABASE BUILD COMPLETE ===')
  console.log(JSON.stringify(manifest.totals, null, 2))
  console.log('Official by level:', JSON.stringify(manifest.officialByLevel))
  console.log('Official by publication:', JSON.stringify(manifest.officialByPublication, null, 2))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
