// ---------------------------------------------------------------
// tools/build-features-db.mjs
// Idempotent builder for Nirn Adventurer's Folio 2014 Feature Database:
// - All 13 official D&D 5e (2014) classes (levels 1-20)
// - All 118 official 2014 subclasses
// - Tasha's optional class features (explicit opt-in)
// - Fighting Styles, Maneuvers, Invocations, Metamagic, Infusions
// - Core 2014 Feats & Elder Scrolls (Visions of Nirn) Powers
// Outputs:
//   public/db/features_2014.json
//   public/db/features_manifest.json
// ---------------------------------------------------------------
import fs from 'node:fs'
import path from 'node:path'
import { CLASSES_PART1 } from './data/classes-part1.mjs'
import { CLASSES_PART2 } from './data/classes-part2.mjs'
import { CLASSES_PART3 } from './data/classes-part3.mjs'
import {
  FIGHTING_STYLES,
  MANEUVERS,
  ELDRITCH_INVOCATIONS,
  METAMAGIC_OPTIONS,
  ARTIFICER_INFUSIONS,
  FEATS_2014,
  ELDER_SCROLLS_POWERS,
} from './data/options-and-feats.mjs'

const ROOT = process.cwd()
const OUT_DB = path.join(ROOT, 'public', 'db', 'features_2014.json')
const OUT_MANIFEST = path.join(ROOT, 'public', 'db', 'features_manifest.json')

export const OFFICIAL_2014_CLASSES_AND_SUBCLASSES = {
  Artificer: ['Alchemist', 'Armorer', 'Artillerist', 'Battle Smith'],
  Barbarian: [
    'Path of the Ancestral Guardian', 'Path of the Battlerager', 'Path of the Beast',
    'Path of the Berserker', 'Path of the Giant', 'Path of the Storm Herald',
    'Path of the Totem Warrior', 'Path of Wild Magic', 'Path of the Zealot',
  ],
  Bard: [
    'College of Creation', 'College of Eloquence', 'College of Glamour',
    'College of Lore', 'College of Spirits', 'College of Swords',
    'College of Valor', 'College of Whispers',
  ],
  Cleric: [
    'Arcana Domain', 'Death Domain', 'Forge Domain', 'Grave Domain',
    'Knowledge Domain', 'Life Domain', 'Light Domain', 'Nature Domain',
    'Order Domain', 'Peace Domain', 'Tempest Domain', 'Trickery Domain',
    'Twilight Domain', 'War Domain',
  ],
  Druid: [
    'Circle of Dreams', 'Circle of the Land', 'Circle of the Moon',
    'Circle of the Shepherd', 'Circle of Spores', 'Circle of Stars',
    'Circle of Wildfire',
  ],
  Fighter: [
    'Arcane Archer', 'Battle Master', 'Cavalier', 'Champion', 'Echo Knight',
    'Eldritch Knight', 'Psi Knight', 'Purple Dragon Knight (Banneret)',
    'Rune Knight', 'Samurai',
  ],
  Monk: [
    'Way of the Ascendant Dragon', 'Way of the Astral Self', 'Way of the Drunken Master',
    'Way of the Four Elements', 'Way of the Kensei', 'Way of the Long Death',
    'Way of Mercy', 'Way of the Open Hand', 'Way of Shadow', 'Way of the Sun Soul',
  ],
  Paladin: [
    'Oath of the Ancients', 'Oath of Conquest', 'Oath of the Crown',
    'Oath of Devotion', 'Oath of Glory', 'Oathbreaker',
    'Oath of Redemption', 'Oath of Vengeance', 'Oath of the Watchers',
  ],
  Ranger: [
    'Beast Master', 'Drakewarden', 'Fey Wanderer', 'Gloom Stalker',
    'Horizon Walker', 'Hunter', 'Monster Slayer', 'Swarmkeeper',
  ],
  Rogue: [
    'Arcane Trickster', 'Assassin', 'Inquisitive', 'Mastermind',
    'Phantom', 'Scout', 'Soulknife', 'Swashbuckler', 'Thief',
  ],
  Sorcerer: [
    'Aberrant Mind', 'Clockwork Soul', 'Divine Soul', 'Draconic Bloodline',
    'Lunar Sorcery', 'Shadow Magic', 'Storm Sorcery', 'Wild Magic',
  ],
  Warlock: [
    'The Archfey', 'The Celestial', 'The Fathomless', 'The Fiend',
    'The Genie', 'The Great Old One', 'The Hexblade', 'The Undead', 'The Undying',
  ],
  Wizard: [
    'School of Abjuration', 'School of Bladesinging', 'Chronurgy Magic',
    'School of Conjuration', 'School of Divination', 'School of Enchantment',
    'School of Evocation', 'Graviturgy Magic', 'School of Illusion',
    'School of Necromancy', 'Order of Scribes', 'School of Transmutation', 'War Magic',
  ],
}

function normalizeFeature(f) {
  return {
    id: f.id,
    name: f.name,
    origin: f.origin || 'class',
    class: f.class || '',
    subclass: f.subclass || '',
    race: f.race || '',
    birthsign: f.birthsign || '',
    level: Number(f.level || 0),
    category: f.category || 'Class Feature',
    behavior: Array.isArray(f.behavior) ? f.behavior : ['passive'],
    actionType: f.actionType || 'Passive',
    resourcePool: f.resourcePool || '',
    resourceCost: f.resourceCost ?? (f.resourcePool ? 1 : 0),
    maxFormula: f.maxFormula || '',
    recovery: f.recovery || 'none',
    recoveryScale: f.recoveryScale || null,
    diceFormula: f.diceFormula || '',
    scalingSummary: f.scalingSummary || '',
    duration: f.duration || '',
    prereq: f.prereq || '',
    optional: !!f.optional,
    replaces: f.replaces || '',
    choiceGroup: f.choiceGroup || '',
    choiceCount: f.choiceCount || 0,
    options: f.options || [],
    passiveEffects: f.passiveEffects || [],
    tempEffect: f.tempEffect || null,
    icon: f.icon || 'award',
    source: f.source || 'PHB (2014)',
    license: f.license || '2014-Reference',
    summary: f.summary || '',
    desc: f.desc || f.summary || '',
  }
}

function expandOptions() {
  const out = []
  for (const s of FIGHTING_STYLES) {
    out.push(normalizeFeature({
      id: s.id,
      name: s.name,
      origin: 'option',
      choiceGroup: 'fighting_style',
      category: 'Combat Ability',
      behavior: s.passiveEffects ? ['passive'] : ['conditional'],
      actionType: s.actionType || 'Passive',
      diceFormula: s.diceFormula || '',
      passiveEffects: s.passiveEffects || [],
      icon: 'crossedSwords',
      source: s.source || 'PHB (2014)',
      license: (s.source || '').includes('SRD') ? 'SRD-5.1' : '2014-Reference',
      summary: s.summary,
      desc: s.summary,
    }))
  }
  for (const m of MANEUVERS) {
    out.push(normalizeFeature({
      id: m.id,
      name: m.name,
      origin: 'option',
      choiceGroup: 'maneuver',
      class: 'Fighter',
      subclass: 'Battle Master',
      category: 'Combat Ability',
      behavior: ['resource', 'active'],
      actionType: m.actionType || 'Free',
      resourcePool: 'superiority_dice',
      resourceCost: 1,
      recovery: 'short',
      diceFormula: 'superiorityDie',
      icon: 'crossedSwords',
      source: 'PHB (2014)',
      license: '2014-Reference',
      summary: m.summary,
      desc: m.summary,
    }))
  }
  for (const inv of ELDRITCH_INVOCATIONS) {
    out.push(normalizeFeature({
      id: inv.id,
      name: inv.name,
      origin: 'option',
      choiceGroup: 'invocation',
      class: 'Warlock',
      category: 'Magical Power',
      behavior: inv.mode === 'limited' ? ['resource', 'active'] : inv.mode === 'at_will' ? ['active'] : inv.mode === 'conditional' ? ['conditional'] : ['passive'],
      actionType: inv.mode === 'passive' ? 'Passive' : inv.mode === 'conditional' ? 'Free' : 'Action',
      resourcePool: inv.mode === 'limited' ? inv.id : '',
      maxFormula: inv.maxFormula || '',
      recovery: inv.recovery || 'none',
      prereq: inv.prereq || '',
      icon: 'rune',
      source: 'PHB (2014) / XGE / TCE',
      license: '2014-Reference',
      summary: inv.summary,
      desc: inv.summary,
    }))
  }
  for (const mm of METAMAGIC_OPTIONS) {
    out.push(normalizeFeature({
      id: mm.id,
      name: mm.name,
      origin: 'option',
      choiceGroup: 'metamagic',
      class: 'Sorcerer',
      category: 'Magical Power',
      behavior: ['resource', 'conditional'],
      actionType: 'Free',
      resourcePool: 'sorcery_points',
      resourceCost: mm.cost,
      recovery: 'long',
      icon: 'wand',
      source: 'PHB (2014) / TCE',
      license: '2014-Reference',
      summary: mm.summary,
      desc: mm.summary,
    }))
  }
  for (const inf of ARTIFICER_INFUSIONS) {
    out.push(normalizeFeature({
      id: inf.id,
      name: inf.name,
      origin: 'option',
      choiceGroup: 'infusion',
      class: 'Artificer',
      category: 'Class Feature',
      behavior: ['active', 'resource'],
      actionType: 'Special',
      resourcePool: 'infusions_active',
      resourceCost: 1,
      recovery: 'manual',
      prereq: inf.prereq || '',
      icon: 'rune',
      source: 'TCE / ERLW',
      license: '2014-Reference',
      summary: inf.summary,
      desc: inf.summary,
    }))
  }
  for (const ft of FEATS_2014) {
    out.push(normalizeFeature({
      id: ft.id,
      name: ft.name,
      origin: 'feat',
      category: 'Feat',
      behavior: ft.resourcePool ? ['resource', 'active'] : ft.passiveEffects ? ['passive'] : ['conditional'],
      actionType: ft.actionType || 'Passive',
      resourcePool: ft.resourcePool || '',
      maxFormula: ft.maxFormula || '',
      recovery: ft.recovery || 'none',
      diceFormula: ft.diceFormula || '',
      passiveEffects: ft.passiveEffects || [],
      icon: 'star',
      source: ft.source || 'PHB (2014)',
      license: '2014-Reference',
      summary: ft.summary,
      desc: ft.summary,
    }))
  }
  for (const es of ELDER_SCROLLS_POWERS) {
    out.push(normalizeFeature({
      ...es,
      license: 'Elder-Scrolls-Homebrew',
    }))
  }
  return out
}

function build() {
  const raw = [
    ...CLASSES_PART1,
    ...CLASSES_PART2,
    ...CLASSES_PART3,
    ...expandOptions(),
  ].map(normalizeFeature)

  // Deduplicate check
  const seenIds = new Set()
  const records = []
  for (const r of raw) {
    if (seenIds.has(r.id)) {
      throw new Error(`Duplicate feature ID: ${r.id}`)
    }
    seenIds.add(r.id)
    records.push(r)
  }

  // Build manifest
  const byClass = {}
  for (const [cls, subs] of Object.entries(OFFICIAL_2014_CLASSES_AND_SUBCLASSES)) {
    const classFeatures = records.filter((r) => r.class === cls && r.origin === 'class')
    const subEntries = {}
    for (const sub of subs) {
      const sf = records.filter((r) => r.class === cls && r.subclass === sub)
      subEntries[sub] = {
        featureCount: sf.length,
        status: sf.length > 0 ? 'catalogued_and_interactive' : 'missing',
        features: sf.map((x) => ({
          id: x.id,
          name: x.name,
          level: x.level,
          source: x.source,
          behavior: x.behavior,
          resourcePool: x.resourcePool || null,
          implementationStatus: x.resourcePool || x.tempEffect || x.passiveEffects.length > 0 || x.options.length > 0 || x.diceFormula
            ? 'automated'
            : 'manual_or_descriptive',
        })),
      }
    }
    byClass[cls] = {
      classFeatureCount: classFeatures.length,
      subclassCount: subs.length,
      subclassesCovered: Object.values(subEntries).filter((s) => s.featureCount > 0).length,
      classFeatures: classFeatures.map((x) => ({
        id: x.id,
        name: x.name,
        level: x.level,
        source: x.source,
        optional: x.optional,
        behavior: x.behavior,
        resourcePool: x.resourcePool || null,
        implementationStatus: x.resourcePool || x.tempEffect || x.passiveEffects.length > 0 || x.choiceGroup || x.diceFormula
          ? 'automated'
          : 'manual_or_descriptive',
      })),
      subclasses: subEntries,
    }
  }

  const totalSubclasses = Object.values(OFFICIAL_2014_CLASSES_AND_SUBCLASSES).reduce((a, b) => a + b.length, 0)
  const manifest = {
    generatedAt: new Date().toISOString(),
    ruleset: 'D&D 5e (2014) + Visions of Nirn',
    totals: {
      classes: Object.keys(OFFICIAL_2014_CLASSES_AND_SUBCLASSES).length,
      subclasses: totalSubclasses,
      totalRecords: records.length,
      classFeatures: records.filter((r) => r.origin === 'class').length,
      subclassFeatures: records.filter((r) => r.origin === 'subclass').length,
      choiceOptions: records.filter((r) => r.origin === 'option').length,
      feats: records.filter((r) => r.origin === 'feat').length,
      elderScrollsPowers: records.filter((r) => r.origin === 'racial' || r.origin === 'birthsign').length,
      automatedInteractiveOrPassive: records.filter((r) => r.resourcePool || r.tempEffect || r.passiveEffects.length > 0 || r.options.length > 0 || r.choiceGroup || r.diceFormula).length,
    },
    classes: byClass,
  }

  fs.mkdirSync(path.dirname(OUT_DB), { recursive: true })
  fs.writeFileSync(OUT_DB, JSON.stringify(records, null, 2))
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2))

  console.log(`Built ${OUT_DB} (${records.length} records)`)
  console.log(`Built ${OUT_MANIFEST} (${manifest.totals.classes} classes, ${manifest.totals.subclasses} subclasses)`)
}

build()
