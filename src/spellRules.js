// ---------------------------------------------------------------
// spellRules.js - D&D 5e (2014) Class-Aware Spellcasting Engine
// Covers all 2014 official classes, caster subclasses, multiclassing,
// Pact Magic, Mystic Arcanum, Ritual Casting, Domain/Oath/Circle
// auto-prepared spells, and Elder Scrolls classifications.
// ---------------------------------------------------------------
import { abilityMod, profBonus, num, clamp } from './model.js'

export const DND_SCHOOLS = [
  'Abjuration', 'Conjuration', 'Divination', 'Enchantment',
  'Evocation', 'Illusion', 'Necromancy', 'Transmutation',
]

export const ES_PRIMARY_SCHOOLS = [
  'Destruction', 'Restoration', 'Alteration', 'Illusion', 'Conjuration', 'Mysticism',
]

export const ES_TRADITIONS = [
  'Necromancy', 'Soul Magic', 'Blood Magic', 'Shadow Magic',
  'Divine Magic', 'Daedric Magic', 'Lunar Magic', 'Nature Magic',
]

export const ALL_ES_SCHOOLS = [...ES_PRIMARY_SCHOOLS, ...ES_TRADITIONS]

export const HOMEBREW_STATUSES = [
  'Approved',
  'Approved with Modifications',
  'Pending DM Review',
  'Campaign Exclusive',
  'Restricted',
  'Rejected',
]

export const SPELL_ORIGINS = [
  { key: 'class', label: 'Class Spell' },
  { key: 'spellbook', label: 'Spellbook' },
  { key: 'subclass', label: 'Subclass / Domain / Oath' },
  { key: 'magical_secrets', label: 'Magical Secrets' },
  { key: 'mystic_arcanum', label: 'Mystic Arcanum' },
  { key: 'invocation', label: 'Eldritch Invocation' },
  { key: 'racial', label: 'Racial Magic' },
  { key: 'feat', label: 'Feat-Granted' },
  { key: 'item', label: 'Magic Item' },
  { key: 'campaign', label: 'Campaign / DM Granted' },
]

// Standard 2014 Multiclass / Full Caster Spell Slot Table (levels 1..20)
export const MULTICLASS_SLOTS = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0], // 0
  [2, 0, 0, 0, 0, 0, 0, 0, 0], // 1
  [3, 0, 0, 0, 0, 0, 0, 0, 0], // 2
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 3
  [4, 3, 0, 0, 0, 0, 0, 0, 0], // 4
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 5
  [4, 3, 3, 0, 0, 0, 0, 0, 0], // 6
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 7
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 8
  [4, 3, 3, 3, 1, 0, 0, 0, 0], // 9
  [4, 3, 3, 3, 2, 0, 0, 0, 0], // 10
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 11
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 12
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 13
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 14
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 15
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 16
  [4, 3, 3, 3, 2, 1, 1, 1, 1], // 17
  [4, 3, 3, 3, 3, 1, 1, 1, 1], // 18
  [4, 3, 3, 3, 3, 2, 1, 1, 1], // 19
  [4, 3, 3, 3, 3, 2, 2, 1, 1], // 20
]

// Warlock Pact Magic table (2014 PHB p. 106): [slots, slotLevel, knownSpells]
export const WARLOCK_PACT_TABLE = [
  [0, 0, 0],
  [1, 1, 2], [2, 1, 3], [2, 2, 4], [2, 2, 5], [2, 3, 6],
  [2, 3, 7], [2, 4, 8], [2, 4, 9], [2, 5, 10], [2, 5, 10],
  [3, 5, 11], [3, 5, 11], [3, 5, 12], [3, 5, 12], [3, 5, 13],
  [3, 5, 13], [4, 5, 14], [4, 5, 14], [4, 5, 15], [4, 5, 15],
]

// Known Spells tables (2014 PHB)
export const KNOWN_TABLES = {
  Bard: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  Sorcerer: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
  Ranger: [0, 0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
  Warlock: WARLOCK_PACT_TABLE.map((r) => r[2]),
  'Eldritch Knight': [0, 0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
  'Arcane Trickster': [0, 0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
}

// Cantrips Known tables (2014 PHB + Tasha's Artificer)
export const CANTRIP_TABLES = {
  Bard: [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  Cleric: [0, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  Druid: [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  Sorcerer: [0, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
  Warlock: [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  Wizard: [0, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  Artificer: [0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4],
  'Eldritch Knight': [0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
  'Arcane Trickster': [0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
}

// Class Rules Definitions (2014 Edition)
export const CLASS_PROFILES = {
  Wizard: {
    name: 'Wizard', ability: 'int', mode: 'spellbook', progression: 'full', startLevel: 1,
    spellList: 'Wizard', ritualCasting: 'spellbook',
    prepFormula: (lvl, mod) => Math.max(1, lvl + mod),
    prepTiming: 'After a Long Rest (1 min/spell level)',
  },
  Cleric: {
    name: 'Cleric', ability: 'wis', mode: 'prepared_list', progression: 'full', startLevel: 1,
    spellList: 'Cleric', ritualCasting: 'prepared',
    prepFormula: (lvl, mod) => Math.max(1, lvl + mod),
    prepTiming: 'After a Long Rest (1 min/spell level)',
  },
  Druid: {
    name: 'Druid', ability: 'wis', mode: 'prepared_list', progression: 'full', startLevel: 1,
    spellList: 'Druid', ritualCasting: 'prepared',
    prepFormula: (lvl, mod) => Math.max(1, lvl + mod),
    prepTiming: 'After a Long Rest (1 min/spell level)',
  },
  Paladin: {
    name: 'Paladin', ability: 'cha', mode: 'prepared_list', progression: 'half', startLevel: 2,
    spellList: 'Paladin', ritualCasting: 'none',
    prepFormula: (lvl, mod) => (lvl < 2 ? 0 : Math.max(1, Math.floor(lvl / 2) + mod)),
    prepTiming: 'After a Long Rest (1 min/spell level)',
  },
  Artificer: {
    name: 'Artificer', ability: 'int', mode: 'prepared_list', progression: 'half_up', startLevel: 1,
    spellList: 'Artificer', ritualCasting: 'prepared',
    prepFormula: (lvl, mod) => Math.max(1, Math.floor(lvl / 2) + mod),
    prepTiming: 'After a Long Rest (1 min/spell level)',
  },
  Bard: {
    name: 'Bard', ability: 'cha', mode: 'known', progression: 'full', startLevel: 1,
    spellList: 'Bard', ritualCasting: 'known',
    prepFormula: () => 0,
    prepTiming: 'Known spells are always ready; replace 1 on level up',
  },
  Sorcerer: {
    name: 'Sorcerer', ability: 'cha', mode: 'known', progression: 'full', startLevel: 1,
    spellList: 'Sorcerer', ritualCasting: 'none',
    prepFormula: () => 0,
    prepTiming: 'Known spells are always ready; replace 1 on level up',
  },
  Ranger: {
    name: 'Ranger', ability: 'wis', mode: 'known', progression: 'half', startLevel: 2,
    spellList: 'Ranger', ritualCasting: 'none',
    prepFormula: () => 0,
    prepTiming: 'Known spells are always ready; replace 1 on level up',
  },
  Warlock: {
    name: 'Warlock', ability: 'cha', mode: 'pact', progression: 'pact', startLevel: 1,
    spellList: 'Warlock', ritualCasting: 'none',
    prepFormula: () => 0,
    prepTiming: 'Known spells are always ready; Pact slots recharge on Short Rest',
  },
  'Eldritch Knight': {
    name: 'Eldritch Knight', ability: 'int', mode: 'known', progression: 'third', startLevel: 3,
    spellList: 'Wizard', ritualCasting: 'none',
    restrictedSchools: ['Abjuration', 'Evocation'],
    freePickLevels: [3, 8, 14, 20],
    prepFormula: () => 0,
    prepTiming: 'Wizard Abjuration & Evocation spells (free picks at Lv 3, 8, 14, 20)',
  },
  'Arcane Trickster': {
    name: 'Arcane Trickster', ability: 'int', mode: 'known', progression: 'third', startLevel: 3,
    spellList: 'Wizard', ritualCasting: 'none',
    restrictedSchools: ['Enchantment', 'Illusion'],
    freePickLevels: [3, 8, 14, 20],
    prepFormula: () => 0,
    prepTiming: 'Wizard Enchantment & Illusion spells (free picks at Lv 3, 8, 14, 20)',
  },
}

// Auto-prepared / Expanded Subclass Spell Lists (2014 PHB & major supplements)
// type: 'auto_prepared' (Cleric Domain, Paladin Oath, Druid Circle, Artificer) | 'expanded_list' (Warlock Patron)
export const SUBCLASS_SPELLS = {
  // Cleric Domains
  life: { type: 'auto_prepared', spells: { 1: ['Bless', 'Cure Wounds'], 3: ['Lesser Restoration', 'Spiritual Weapon'], 5: ['Beacon of Hope', 'Revivify'], 7: ['Death Ward', 'Guardian of Faith'], 9: ['Mass Cure Wounds', 'Raise Dead'] } },
  light: { type: 'auto_prepared', spells: { 1: ['Burning Hands', 'Faerie Fire'], 3: ['Flaming Sphere', 'Scorching Ray'], 5: ['Daylight', 'Fireball'], 7: ['Guardian of Faith', 'Wall of Fire'], 9: ['Flame Strike', 'Scrying'] } },
  tempest: { type: 'auto_prepared', spells: { 1: ['Fog Cloud', 'Thunderwave'], 3: ['Gust of Wind', 'Shatter'], 5: ['Call Lightning', 'Sleet Storm'], 7: ['Control Water', 'Ice Storm'], 9: ['Destructive Wave', 'Insect Plague'] } },
  war: { type: 'auto_prepared', spells: { 1: ['Divine Favor', 'Shield of Faith'], 3: ['Magic Weapon', 'Spiritual Weapon'], 5: ["Crusader's Mantle", 'Spirit Guardians'], 7: ['Freedom of Movement', 'Stoneskin'], 9: ['Flame Strike', 'Hold Monster'] } },
  trickery: { type: 'auto_prepared', spells: { 1: ['Charm Person', 'Disguise Self'], 3: ['Mirror Image', 'Pass without Trace'], 5: ['Blink', 'Dispel Magic'], 7: ['Dimension Door', 'Polymorph'], 9: ['Dominate Person', 'Modify Memory'] } },
  knowledge: { type: 'auto_prepared', spells: { 1: ['Command', 'Identify'], 3: ['Augury', 'Suggestion'], 5: ['Nondetection', 'Speak with Dead'], 7: ['Arcane Eye', 'Confusion'], 9: ['Legend Lore', 'Scrying'] } },
  nature: { type: 'auto_prepared', spells: { 1: ['Animal Friendship', 'Speak with Animals'], 3: ['Barkskin', 'Spike Growth'], 5: ['Plant Growth', 'Wind Wall'], 7: ['Dominate Beast', 'Grasping Vine'], 9: ['Insect Plague', 'Tree Stride'] } },
  // Paladin Oaths
  devotion: { type: 'auto_prepared', spells: { 3: ['Protection from Evil and Good', 'Sanctuary'], 5: ['Lesser Restoration', 'Zone of Truth'], 9: ['Beacon of Hope', 'Dispel Magic'], 13: ['Freedom of Movement', 'Guardian of Faith'], 17: ['Commune', 'Flame Strike'] } },
  ancients: { type: 'auto_prepared', spells: { 3: ['Ensnaring Strike', 'Speak with Animals'], 5: ['Moonbeam', 'Misty Step'], 9: ['Plant Growth', 'Protection from Energy'], 13: ['Ice Storm', 'Stoneskin'], 17: ['Commune with Nature', 'Tree Stride'] } },
  vengeance: { type: 'auto_prepared', spells: { 3: ['Bane', "Hunter's Mark"], 5: ['Hold Person', 'Misty Step'], 9: ['Haste', 'Protection from Energy'], 13: ['Banishment', 'Dimension Door'], 17: ['Hold Monster', 'Scrying'] } },
  // Warlock Patrons (Expanded Spell List — adds to available list, NOT auto-known)
  fiend: { type: 'expanded_list', spells: { 1: ['Burning Hands', 'Command'], 3: ['Blindness/Deafness', 'Scorching Ray'], 5: ['Fireball', 'Stinking Cloud'], 7: ['Fire Shield', 'Wall of Fire'], 9: ['Flame Strike', 'Hallow'] } },
  archfey: { type: 'expanded_list', spells: { 1: ['Faerie Fire', 'Sleep'], 3: ['Calm Emotions', 'Phantasmal Force'], 5: ['Blink', 'Plant Growth'], 7: ['Dominate Beast', 'Greater Invisibility'], 9: ['Dominate Person', 'Seeming'] } },
  'great old one': { type: 'expanded_list', spells: { 1: ['Dissonant Whispers', 'Hideous Laughter'], 3: ['Detect Thoughts', 'Phantasmal Force'], 5: ['Clairvoyance', 'Sending'], 7: ['Dominate Beast', 'Black Tentacles'], 9: ['Dominate Person', 'Telekinesis'] } },
  hexblade: { type: 'expanded_list', spells: { 1: ['Shield', 'Wrathful Smite'], 3: ['Blur', 'Branding Smite'], 5: ['Blink', 'Elemental Weapon'], 7: ['Phantasmal Killer', 'Staggering Smite'], 9: ['Banishing Smite', 'Cone of Cold'] } },
}

export function normalizeClassKey(className = '', subclassName = '') {
  const txt = `${className} ${subclassName}`.toLowerCase()
  if (txt.includes('eldritch knight')) return 'Eldritch Knight'
  if (txt.includes('arcane trickster')) return 'Arcane Trickster'
  if (txt.includes('wizard') || txt.includes('battlemage') || txt.includes('necromancer') || txt.includes('mystic')) return 'Wizard'
  if (txt.includes('cleric') || txt.includes('healer')) return 'Cleric'
  if (txt.includes('druid') || txt.includes('shaman')) return 'Druid'
  if (txt.includes('paladin')) return 'Paladin'
  if (txt.includes('artificer')) return 'Artificer'
  if (txt.includes('bard') || txt.includes('skald')) return 'Bard'
  if (txt.includes('sorcerer')) return 'Sorcerer'
  if (txt.includes('ranger') || txt.includes('witchhunter')) return 'Ranger'
  if (txt.includes('warlock') || txt.includes('nightblade') || txt.includes('spellsword')) return 'Warlock'
  return null
}

export function maxSpellLevelForClass(profile, classLevel) {
  const lvl = clamp(num(classLevel, 0), 0, 20)
  if (!profile || lvl < profile.startLevel) return 0
  if (profile.progression === 'full') return Math.min(9, Math.ceil(lvl / 2))
  if (profile.progression === 'half' || profile.progression === 'half_up') return Math.min(5, Math.floor((lvl + 3) / 4))
  if (profile.progression === 'third') return Math.min(4, Math.floor((lvl + 5) / 6))
  if (profile.progression === 'pact') {
    if (lvl >= 17) return 9 // Mystic Arcanum 9th
    if (lvl >= 15) return 8
    if (lvl >= 13) return 7
    if (lvl >= 11) return 6
    return WARLOCK_PACT_TABLE[lvl][1]
  }
  return 0
}

export function getSubclassSpellInfo(subclassName = '', classLevel = 1) {
  const low = (subclassName || '').toLowerCase()
  for (const [key, def] of Object.entries(SUBCLASS_SPELLS)) {
    if (low.includes(key)) {
      const unlocked = []
      for (const [reqLvl, names] of Object.entries(def.spells)) {
        if (classLevel >= Number(reqLvl)) unlocked.push(...names)
      }
      return { key, type: def.type, spells: unlocked }
    }
  }
  return { key: null, type: null, spells: [] }
}

/**
 * Computes complete 2014 spellcasting rules profile for a character
 * (supporting both single-class and multiclass configurations).
 */
export function getCharacterSpellRules(char) {
  const rawClasses = Array.isArray(char?.magic?.multiclass) && char.magic.multiclass.length > 0
    ? char.magic.multiclass
    : [{ class: char?.class || '', subclass: char?.subclass || '', level: num(char?.level, 1) }]

  const classEntries = []
  let casterLevelSum = 0
  let pactLevel = 0

  for (const entry of rawClasses) {
    const key = normalizeClassKey(entry.class, entry.subclass)
    const profile = key ? CLASS_PROFILES[key] : null
    const lvl = clamp(num(entry.level, 1), 1, 20)
    if (!profile) continue

    const abMod = abilityMod(char?.abilities?.[profile.ability] ?? 10)
    const maxSpellLvl = maxSpellLevelForClass(profile, lvl)
    const prepLimit = profile.prepFormula(lvl, abMod)
    const knownLimit = KNOWN_TABLES[key]?.[lvl] || 0
    const cantripLimit = CANTRIP_TABLES[key]?.[lvl] || 0
    const subclassInfo = getSubclassSpellInfo(entry.subclass, lvl)

    if (profile.progression === 'full') casterLevelSum += lvl
    else if (profile.progression === 'half' && lvl >= 2) casterLevelSum += Math.floor(lvl / 2)
    else if (profile.progression === 'half_up') casterLevelSum += Math.ceil(lvl / 2)
    else if (profile.progression === 'third' && lvl >= 3) casterLevelSum += Math.floor(lvl / 3)
    else if (profile.progression === 'pact') pactLevel += lvl

    // Bard Magical Secrets allowances (2014 PHB)
    let magicalSecrets = 0
    if (key === 'Bard') {
      if ((entry.subclass || '').toLowerCase().includes('lore') && lvl >= 6) magicalSecrets += 2
      if (lvl >= 10) magicalSecrets += 2
      if (lvl >= 14) magicalSecrets += 2
      if (lvl >= 18) magicalSecrets += 2
    }

    // Warlock Mystic Arcanum levels
    const mysticArcanumLevels = []
    if (key === 'Warlock') {
      if (lvl >= 11) mysticArcanumLevels.push(6)
      if (lvl >= 13) mysticArcanumLevels.push(7)
      if (lvl >= 15) mysticArcanumLevels.push(8)
      if (lvl >= 17) mysticArcanumLevels.push(9)
    }

    classEntries.push({
      key,
      profile,
      level: lvl,
      subclass: entry.subclass || '',
      ability: profile.ability,
      abilityMod: abMod,
      maxSpellLevel: maxSpellLvl,
      prepLimit,
      knownLimit,
      cantripLimit,
      subclassInfo,
      magicalSecrets,
      mysticArcanumLevels,
    })
  }

  const primary = classEntries[0] || null
  const isMulticlass = classEntries.length > 1
  const pb = profBonus(char?.level || 1)
  const primaryAbility = char?.magic?.ability || primary?.ability || 'int'
  const primaryMod = abilityMod(char?.abilities?.[primaryAbility] ?? 10)

  // Recommended 2014 Spell Slots (Multiclass table if multiclass or single non-pact)
  const effCasterLevel = clamp(casterLevelSum, 0, 20)
  const recommendedSlots = {}
  const slotRow = MULTICLASS_SLOTS[effCasterLevel] || MULTICLASS_SLOTS[0]
  for (let i = 1; i <= 9; i++) recommendedSlots[i] = slotRow[i - 1] || 0

  const pactRow = WARLOCK_PACT_TABLE[clamp(pactLevel, 0, 20)] || [0, 0, 0]
  const recommendedPact = { max: pactRow[0], level: pactRow[1] || 1 }

  const usesPreparation = classEntries.some((c) => c.profile.mode === 'spellbook' || c.profile.mode === 'prepared_list')
  const usesSpellbook = classEntries.some((c) => c.profile.mode === 'spellbook')
  const preparesFromFullList = classEntries.some((c) => c.profile.mode === 'prepared_list')
  const isKnownCasterOnly = classEntries.length > 0 && !usesPreparation

  const totalPrepLimit = classEntries.reduce((t, c) => t + c.prepLimit, 0)
  const totalKnownLimit = classEntries.reduce((t, c) => t + c.knownLimit, 0)
  const totalCantripLimit = classEntries.reduce((t, c) => t + c.cantripLimit, 0)
  const maxAvailableSpellLevel = classEntries.reduce((m, c) => Math.max(m, c.maxSpellLevel), 0)

  const autoPreparedNames = new Set()
  const expandedListNames = new Set()
  for (const c of classEntries) {
    if (c.subclassInfo.type === 'auto_prepared') {
      c.subclassInfo.spells.forEach((n) => autoPreparedNames.add(n.toLowerCase()))
    } else if (c.subclassInfo.type === 'expanded_list') {
      c.subclassInfo.spells.forEach((n) => expandedListNames.add(n.toLowerCase()))
    }
  }

  const ritualModes = new Set(classEntries.map((c) => c.profile.ritualCasting))
  const canRitualFromSpellbook = ritualModes.has('spellbook')
  const canRitualFromPreparedOrKnown = ritualModes.has('prepared') || ritualModes.has('known') || !!char?.magic?.ritualCasterFeat

  return {
    classEntries,
    primary,
    isMulticlass,
    ability: primaryAbility,
    abilityMod: primaryMod,
    profBonus: pb,
    spellSaveDC: 8 + pb + primaryMod,
    spellAttackBonus: pb + primaryMod,
    usesPreparation,
    usesSpellbook,
    preparesFromFullList,
    isKnownCasterOnly,
    totalPrepLimit,
    totalKnownLimit,
    totalCantripLimit,
    maxAvailableSpellLevel,
    recommendedSlots,
    recommendedPact,
    hasPactMagic: pactLevel > 0,
    autoPreparedNames,
    expandedListNames,
    canRitualFromSpellbook,
    canRitualFromPreparedOrKnown,
    useOptionalLists: char?.magic?.useOptionalLists !== false,
  }
}

/**
 * Checks whether a spell from the library is eligible for a character,
 * and returns a clear human-readable reason if not.
 */
export function evaluateSpellEligibility(char, spell, rules = getCharacterSpellRules(char)) {
  const spellLvl = num(spell.level, 0)
  const nameL = (spell.name || '').toLowerCase()

  if (spell.dmRestricted || spell.approvalStatus === 'Restricted' || spell.approvalStatus === 'Rejected') {
    return { eligible: false, reason: 'Restricted by the Dungeon Master in this campaign.' }
  }
  if (spell.origin !== 'official' && !['Approved', 'Approved with Modifications', 'Campaign Exclusive'].includes(spell.approvalStatus)) {
    return { eligible: false, reason: `Awaiting DM approval (${spell.approvalStatus || 'Pending DM Review'}).` }
  }

  // No recognized caster class (e.g. DM-unlocked custom caster)
  if (rules.classEntries.length === 0) {
    return { eligible: true, viaClass: char.class || 'Custom', reason: 'DM-unlocked spellcasting.' }
  }

  // Check auto-prepared Domain/Oath/Circle spells first
  if (rules.autoPreparedNames.has(nameL)) {
    return { eligible: true, autoPrepared: true, viaSubclass: true, reason: 'Automatically prepared by your subclass.' }
  }

  let matchedClass = null
  let matchedLevelTooHigh = null
  let matchedSchoolRestricted = null
  let viaOptional = false

  for (const ce of rules.classEntries) {
    const listName = ce.profile.spellList
    const onBaseList = (spell.classes || []).includes(listName)
    const onOptionalList = rules.useOptionalLists && (spell.optionalClasses || []).includes(listName)
    const onExpandedPatron = ce.subclassInfo.type === 'expanded_list' && ce.subclassInfo.spells.some((n) => n.toLowerCase() === nameL)
    const hasMagicalSecrets = ce.magicalSecrets > 0

    if (!onBaseList && !onOptionalList && !onExpandedPatron && !hasMagicalSecrets) continue

    if (spellLvl > ce.maxSpellLevel) {
      matchedLevelTooHigh = `${ce.key} Lv ${ce.level} can cast up to Lv ${ce.maxSpellLevel} spells (requires higher class level).`
      continue
    }

    // Eldritch Knight / Arcane Trickster school restrictions
    if (ce.profile.restrictedSchools && spellLvl > 0 && !ce.profile.restrictedSchools.includes(spell.school)) {
      matchedSchoolRestricted = {
        ce,
        note: `${ce.key} normally restricts spells to ${ce.profile.restrictedSchools.join(' & ')} (only limited free-school picks allowed).`,
      }
      continue
    }

    matchedClass = ce.key
    viaOptional = !onBaseList && onOptionalList
    break
  }

  if (matchedClass) {
    return {
      eligible: true,
      viaClass: matchedClass,
      viaOptional,
      reason: viaOptional ? `Available via Tasha's optional ${matchedClass} spell list.` : `Available to ${matchedClass}.`,
    }
  }

  if (matchedSchoolRestricted) {
    return {
      eligible: true,
      restrictedSchool: true,
      viaClass: matchedSchoolRestricted.ce.key,
      reason: matchedSchoolRestricted.note,
    }
  }

  if (matchedLevelTooHigh) {
    return { eligible: false, reason: matchedLevelTooHigh }
  }

  const classNames = rules.classEntries.map((c) => c.key).join(' / ')
  return {
    eligible: false,
    reason: `Not on the ${classNames} spell list${spell.classes?.length ? ` (${spell.classes.join(', ')})` : ''}.`,
  }
}

/**
 * Computes current preparation usage for a character's Grimoire.
 */
export function computePreparationStats(char, rules = getCharacterSpellRules(char)) {
  const spells = char?.magic?.spells || []
  const cantrips = spells.filter((s) => num(s.level) === 0)
  const leveled = spells.filter((s) => num(s.level) > 0)

  const autoPrepared = leveled.filter(
    (s) => s.alwaysPrepared || s.origin === 'subclass' || rules.autoPreparedNames.has((s.name || '').toLowerCase())
  )
  const manualPrepared = leveled.filter(
    (s) => s.prepared && !autoPrepared.includes(s)
  )

  const maxPrepared = rules.totalPrepLimit
  const remaining = Math.max(0, maxPrepared - manualPrepared.length)
  const overLimit = rules.usesPreparation && maxPrepared > 0 && manualPrepared.length > maxPrepared

  return {
    cantripCount: cantrips.length,
    knownLeveledCount: leveled.length,
    preparedCount: manualPrepared.length,
    autoPreparedCount: autoPrepared.length,
    totalReadyCount: cantrips.length + manualPrepared.length + autoPrepared.length,
    maxPrepared,
    remaining,
    overLimit,
  }
}

/**
 * Checks if a spell can be cast as a ritual by this character.
 */
export function canCastAsRitual(spell, rules) {
  if (!spell?.ritual) return false
  if (rules.canRitualFromSpellbook) return true
  if (rules.canRitualFromPreparedOrKnown && (spell.prepared || spell.alwaysPrepared || rules.isKnownCasterOnly)) return true
  return false
}

/**
 * Computes available casting methods (slot levels, pact slot, ritual, at-will/cantrip)
 */
export function getAvailableCastOptions(char, spell, rules = getCharacterSpellRules(char)) {
  const baseLvl = num(spell.level, 0)
  if (baseLvl === 0) {
    return [{ kind: 'cantrip', level: 0, label: 'Cantrip (At Will)', free: true }]
  }

  const options = []
  if (canCastAsRitual(spell, rules)) {
    options.push({ kind: 'ritual', level: baseLvl, label: 'Cast as Ritual (+10 min, no slot)', free: true })
  }

  const slots = char?.magic?.slots || {}
  for (let lvl = baseLvl; lvl <= 9; lvl++) {
    const max = num(slots[lvl]?.max, 0)
    const used = num(slots[lvl]?.used, 0)
    const avail = Math.max(0, max - used)
    if (avail > 0) {
      options.push({
        kind: 'slot',
        level: lvl,
        avail,
        max,
        upcast: lvl > baseLvl,
        label: lvl === baseLvl ? `Level ${lvl} Slot (${avail}/${max})` : `Upcast · Level ${lvl} Slot (${avail}/${max})`,
      })
    }
  }

  const pact = char?.magic?.pact || { max: 0, used: 0, level: 1 }
  const pactAvail = Math.max(0, num(pact.max, 0) - num(pact.used, 0))
  const pactLvl = num(pact.level, 1)
  if (pactAvail > 0 && pactLvl >= baseLvl) {
    options.push({
      kind: 'pact',
      level: pactLvl,
      avail: pactAvail,
      max: num(pact.max, 0),
      upcast: pactLvl > baseLvl,
      label: `Pact Magic · Lv ${pactLvl} (${pactAvail}/${pact.max})`,
    })
  }

  return options
}

/**
 * Validates a saved Preparation Preset against current character limits and eligibility.
 */
export function validatePreset(char, preset, allSpells, rules = getCharacterSpellRules(char)) {
  const spellMap = new Map((allSpells || []).map((s) => [s.name.toLowerCase(), s]))
  const charSpellMap = new Map((char?.magic?.spells || []).map((s) => [s.name.toLowerCase(), s]))

  const valid = []
  const invalid = []
  let counted = 0

  for (const name of preset.spellNames || []) {
    const key = name.toLowerCase()
    const owned = charSpellMap.get(key)
    const dbSpell = spellMap.get(key) || owned
    if (!dbSpell) {
      invalid.push({ name, reason: 'Spell no longer exists in the database.' })
      continue
    }
    if (num(dbSpell.level) === 0) continue
    if (rules.usesSpellbook && !owned) {
      invalid.push({ name: dbSpell.name, reason: 'Not scribed in your Wizard Spellbook.' })
      continue
    }
    const elig = evaluateSpellEligibility(char, dbSpell, rules)
    if (!elig.eligible) {
      invalid.push({ name: dbSpell.name, reason: elig.reason })
      continue
    }
    const isAuto = elig.autoPrepared || owned?.alwaysPrepared || owned?.origin === 'subclass'
    if (!isAuto && rules.totalPrepLimit > 0 && counted + 1 > rules.totalPrepLimit) {
      invalid.push({ name: dbSpell.name, reason: `Exceeds preparation limit (${rules.totalPrepLimit}).` })
      continue
    }
    if (!isAuto) counted++
    valid.push(dbSpell)
  }

  return { valid, invalid }
}

/**
 * Wizard spellbook transcription helper (2014 PHB p. 114).
 */
export function transcriptionCost(spell, isSavantSchool = false) {
  const lvl = Math.max(1, num(spell?.level, 1))
  const factor = isSavantSchool ? 0.5 : 1
  return {
    gold: Math.round(lvl * 50 * factor),
    hours: Math.round(lvl * 2 * factor),
  }
}

/**
 * Applies DM overrides and filters hidden/unapproved spells for players.
 */
export function resolveSpellCatalog(baseSpells = [], { customSpells = [], overrides = {}, isDm = false } = {}) {
  const merged = []
  const seen = new Set()

  const applyOne = (sp) => {
    const ov = overrides[sp.id]
    const resolved = ov ? { ...sp, ...ov, _hasOverride: true, _original: sp } : sp
    if (!isDm) {
      if (resolved.hidden) return null
      if (resolved.dmRestricted) return { ...resolved, _playerRestricted: true }
    }
    return resolved
  }

  for (const cs of customSpells) {
    const r = applyOne(cs)
    if (r && !seen.has(r.id)) {
      seen.add(r.id)
      merged.push(r)
    }
  }
  for (const bs of baseSpells) {
    const r = applyOne(bs)
    if (r && !seen.has(r.id)) {
      seen.add(r.id)
      merged.push(r)
    }
  }
  return merged
}
