// ---------------------------------------------------------------
// model.js - the "rules" of the folio: constants and helper maths.
// Nothing in here draws anything on screen.
// ---------------------------------------------------------------

export const ABILITIES = [
  { key: 'str', label: 'STR', name: 'Strength' },
  { key: 'dex', label: 'DEX', name: 'Dexterity' },
  { key: 'con', label: 'CON', name: 'Constitution' },
  { key: 'int', label: 'INT', name: 'Intelligence' },
  { key: 'wis', label: 'WIS', name: 'Wisdom' },
  { key: 'cha', label: 'CHA', name: 'Charisma' },
]

export const SKILLS = [
  { key: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { key: 'animalHandling', name: 'Animal Handling', ability: 'wis' },
  { key: 'arcana', name: 'Arcana', ability: 'int' },
  { key: 'athletics', name: 'Athletics', ability: 'str' },
  { key: 'deception', name: 'Deception', ability: 'cha' },
  { key: 'history', name: 'History', ability: 'int' },
  { key: 'insight', name: 'Insight', ability: 'wis' },
  { key: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { key: 'investigation', name: 'Investigation', ability: 'int' },
  { key: 'medicine', name: 'Medicine', ability: 'wis' },
  { key: 'nature', name: 'Nature', ability: 'int' },
  { key: 'perception', name: 'Perception', ability: 'wis' },
  { key: 'performance', name: 'Performance', ability: 'cha' },
  { key: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { key: 'religion', name: 'Religion', ability: 'int' },
  { key: 'sleightOfHand', name: 'Sleight of Hand', ability: 'dex' },
  { key: 'stealth', name: 'Stealth', ability: 'dex' },
  { key: 'survival', name: 'Survival', ability: 'wis' },
]

export const CONDITIONS = [
  'Blinded', 'Charmed', 'Deafened', 'Exhausted', 'Frightened', 'Grappled',
  'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone',
  'Restrained', 'Stunned', 'Unconscious', 'Diseased', 'Bleeding',
]

export const AMMO_STATES = ['Sufficient', 'Low', 'Depleted']

export const STANDINGS = [
  { value: -2, label: 'Forsaken' },
  { value: -1, label: 'Disfavored' },
  { value: 0, label: 'Neutral' },
  { value: 1, label: 'Favored' },
  { value: 2, label: 'Blessed' },
]

export const STRESS_MAX = 10
export const RESOLVE_MAX = 6
export const STRESS_THRESHOLDS = [2, 4, 6, 8, 10]

export const ITEM_CONDITIONS = ['Pristine', 'Good', 'Worn', 'Damaged', 'Broken']
export const SOUL_GEM_SIZES = ['Petty', 'Lesser', 'Common', 'Greater', 'Grand', 'Black']
export const SPELL_SCHOOLS = [
  'Alteration', 'Conjuration', 'Destruction', 'Illusion', 'Restoration',
  'Abjuration', 'Divination', 'Enchantment', 'Evocation', 'Necromancy', 'Transmutation',
]

export const MAX_ATTUNEMENT = 3

// ---------- helpers ----------

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
export const num = (v, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

export const abilityMod = (score) => Math.floor((num(score, 10) - 10) / 2)
export const fmtMod = (n) => (n >= 0 ? `+${n}` : `${n}`)
export const profBonus = (level) => 2 + Math.floor((clamp(num(level, 1), 1, 20) - 1) / 4)

// skill proficiency: 0 = none, 1 = proficient, 2 = expertise
export function skillBonus(char, skill, mods = null) {
  const mod = abilityMod(char.abilities[skill.ability])
  const prof = num(char.skills?.[skill.key], 0)
  const pb = profBonus(char.level)
  let bonus = mod + prof * pb
  if (prof === 0 && mods) {
    if (mods.jackOfAllTrades) bonus += Math.floor(pb / 2)
    else if (mods.remarkableAthlete && ['str', 'dex', 'con'].includes(skill.ability)) {
      bonus += Math.ceil(pb / 2)
    }
  }
  return bonus
}

export function saveBonus(char, abilityKey, mods = null) {
  const mod = abilityMod(char.abilities[abilityKey])
  const pb = profBonus(char.level)
  const isProf = Boolean(char.saves?.[abilityKey]) || Boolean(mods?.diamondSoul) || Boolean(mods?.saveProficiencies?.has?.(abilityKey))
  return mod + (isProf ? pb : 0) + num(mods?.allSavesBonus, 0)
}

// ---------- HP ----------

export function hpStatus(hp) {
  const max = Math.max(1, num(hp.max, 1))
  const cur = num(hp.current, 0)
  if (cur <= 0) return { key: 'down', label: 'Down' }
  const pct = cur / max
  if (pct <= 0.25) return { key: 'critical', label: 'Critical' }
  if (pct <= 0.5) return { key: 'bloodied', label: 'Bloodied' }
  return { key: 'healthy', label: 'Healthy' }
}

export function applyDamage(hp, amount) {
  let dmg = Math.max(0, num(amount))
  let temp = num(hp.temp, 0)
  const absorbed = Math.min(temp, dmg)
  temp -= absorbed
  dmg -= absorbed
  return { ...hp, temp, current: Math.max(0, num(hp.current) - dmg) }
}

export function applyHealing(hp, amount) {
  return { ...hp, current: Math.min(num(hp.max), num(hp.current) + Math.max(0, num(amount))) }
}

// ---------- Stress & Resolve ----------
// Every time Stress climbs past 2, 4, 6, 8 or 10, the character loses 1 Resolve.
export function resolveLossForStress(oldStress, newStress) {
  return STRESS_THRESHOLDS.filter((t) => oldStress < t && newStress >= t).length
}

// Returns the new { stress, resolve } after setting stress to a new number.
export function setStress(char, wanted) {
  const old = num(char.stress, 0)
  const next = clamp(Math.round(num(wanted)), 0, STRESS_MAX)
  const lost = resolveLossForStress(old, next)
  return {
    stress: next,
    resolve: clamp(num(char.resolve, RESOLVE_MAX) - lost, 0, RESOLVE_MAX),
    resolveLost: lost,
  }
}

// ---------- Spellcasting Access ----------
export const CASTER_CLASSES = [
  'wizard', 'sorcerer', 'warlock', 'cleric', 'druid', 'bard',
  'paladin', 'ranger', 'artificer', 'battlemage', 'spellsword',
  'nightblade', 'necromancer', 'mystic', 'healer', 'witchhunter', 'shaman',
]

export function isCasterClass(char) {
  const txt = `${char?.class || ''} ${char?.subclass || ''}`.toLowerCase()
  return CASTER_CLASSES.some((c) => txt.includes(c))
}

export function hasSpellcasting(char) {
  const flag = char?.magic?.enabled
  if (flag === true) return true
  if (flag === false) return false
  return isCasterClass(char)
}

// ---------- Gear & Interconnections ----------

export const carryCapacity = (char) => 15 * num(char.abilities.str, 10)

export function carriedWeight(char) {
  const g = char.gear
  const sum = (list) => (list || []).reduce((t, it) => t + num(it.weight) * (it.qty === undefined ? 1 : num(it.qty, 1)), 0)
  const total =
    sum(g.armor) + sum(g.weapons) + sum(g.relics) + sum(g.backpack) + sum(g.consumables) + sum(g.soulGems) +
    num(g.septims) * 0.02 // coins weigh a little
  return Math.round(total * 10) / 10
}

export const attunedCount = (char) => (char.gear.relics || []).filter((r) => r.attuned).length

// Compute weapon To-Hit bonus from character stats + proficiency + magic bonus
export function weaponToHit(char, w) {
  const strMod = abilityMod(char.abilities.str)
  const dexMod = abilityMod(char.abilities.dex)
  const ab = w.attackAbility || (w.range > 0 && !(w.notes || '').toLowerCase().includes('thrown') ? 'dex' : 'str')
  const mod = ab === 'finesse' ? Math.max(strMod, dexMod) : ab === 'dex' ? dexMod : strMod
  const pb = w.proficient === false ? 0 : profBonus(char.level)
  return mod + pb + num(w.magicBonus, 0)
}

// Keep a weapon in gear.weapons synchronized with an attack in char.attacks
export function syncWeaponToAttacks(draft, weapon) {
  if (!draft.attacks) draft.attacks = []
  const idx = draft.attacks.findIndex((a) => a.linkedWeaponId === weapon.id)
  if (weapon.inCombat === false) {
    if (idx !== -1) draft.attacks.splice(idx, 1)
    return
  }
  const bonus = weaponToHit(draft, weapon)
  const payload = {
    id: idx !== -1 ? draft.attacks[idx].id : uid(),
    linkedWeaponId: weapon.id,
    name: weapon.name || 'Weapon',
    bonus,
    damage: weapon.damage || '1d6',
    type: weapon.damageType || '',
    usesAmmo: !!weapon.usesAmmo,
    ammo: weapon.ammo || 'Sufficient',
    notes: weapon.notes || '',
  }
  if (idx !== -1) draft.attacks[idx] = payload
  else draft.attacks.push(payload)
}

export function syncAllWeaponsToAttacks(draft) {
  const ids = new Set((draft.gear?.weapons || []).filter((w) => w.inCombat !== false).map((w) => w.id))
  draft.attacks = (draft.attacks || []).filter((a) => !a.linkedWeaponId || ids.has(a.linkedWeaponId))
  for (const w of draft.gear?.weapons || []) {
    if (w.inCombat !== false) syncWeaponToAttacks(draft, w)
  }
}

// Compute suggested AC from equipped armor + shield
export function suggestedArmorAc(char) {
  const dex = abilityMod(char.abilities.dex)
  let baseAc = 10 + dex
  let shieldBonus = 0
  let hasArmor = false
  for (const a of char.gear?.armor || []) {
    if (a.equipped === false) continue
    const nameL = (a.name || '').toLowerCase()
    const isShield = a.armorCategory === 'shield' || nameL.includes('shield')
    if (isShield) {
      shieldBonus += num(a.acBase, 2) + num(a.magicBonus, 0)
    } else if (num(a.acBase, 0) > 0) {
      hasArmor = true
      const cat = (a.armorCategory || '').toLowerCase()
      const cap = cat === 'heavy' ? 0 : cat === 'medium' ? 2 : 99
      baseAc = Math.max(baseAc, num(a.acBase) + Math.min(dex, cap) + num(a.magicBonus, 0))
    }
  }
  return { ac: baseAc + shieldBonus, hasArmor: hasArmor || shieldBonus > 0 }
}

// Add an entry from the Equipment Dossier into the character's inventory (and Combat if weapon)
export function addDbEquipmentToChar(draft, dbItem, target) {
  const dest = target || (
    dbItem.kind === 'weapon' ? 'weapons'
      : dbItem.kind === 'armor' ? 'armor'
        : dbItem.kind === 'potion' ? 'consumables'
          : dbItem.magical && dbItem.attunement ? 'relics'
            : 'backpack'
  )
  const rawDesc = (dbItem.desc || '').trim()
  const clippedDesc = rawDesc.length > 220 ? `${rawDesc.slice(0, 220).trimEnd()}…` : rawDesc
  const noteParts = [dbItem.rarity && dbItem.rarity !== 'Common' ? dbItem.rarity : '', dbItem.properties?.join(', '), clippedDesc].filter(Boolean)
  const shortNote = noteParts.join(' · ')
  const bonusMatch = (dbItem.name || '').match(/(?:^|\s|,)\+([1-3])\b/)
  const detectedBonus = bonusMatch ? Number(bonusMatch[1]) : 0

  if (dest === 'weapons') {
    const isRanged = num(dbItem.range, 0) > 0
    const isFinesse = (dbItem.properties || []).some((p) => p.toLowerCase().includes('finesse'))
    const w = {
      id: uid(),
      name: dbItem.name,
      material: dbItem.magical ? (dbItem.rarity || 'Enchanted') : 'Steel',
      condition: 'Good',
      weight: num(dbItem.weight, 2),
      notes: shortNote,
      charges: { current: 0, max: 0 },
      attuned: false,
      inCombat: true,
      damage: dbItem.damage || '1d8',
      damageType: (dbItem.damageType || '').toLowerCase(),
      attackAbility: isFinesse ? 'finesse' : isRanged ? 'dex' : 'str',
      magicBonus: detectedBonus,
      proficient: true,
      usesAmmo: isRanged,
      ammo: 'Sufficient',
      range: num(dbItem.range, 0),
    }
    draft.gear.weapons.push(w)
    syncWeaponToAttacks(draft, w)
  } else if (dest === 'armor') {
    const isShield = (dbItem.armorCategory || '').toLowerCase() === 'shield' || dbItem.name.toLowerCase().includes('shield')
    draft.gear.armor.push({
      id: uid(),
      name: dbItem.name,
      material: dbItem.magical ? (dbItem.rarity || 'Enchanted') : 'Leather/Steel',
      condition: 'Good',
      weight: num(dbItem.weight, isShield ? 6 : 20),
      notes: dbItem.acDisplay || shortNote,
      charges: { current: 0, max: 0 },
      attuned: false,
      equipped: true,
      acBase: num(dbItem.acBase, isShield ? 2 : 0),
      armorCategory: isShield ? 'shield' : (dbItem.armorCategory || ''),
      magicBonus: detectedBonus,
    })
  } else if (dest === 'relics') {
    draft.gear.relics.push({
      id: uid(),
      name: dbItem.name,
      material: dbItem.rarity || 'Magic',
      condition: 'Pristine',
      weight: num(dbItem.weight, 0.5),
      notes: shortNote,
      charges: { current: 0, max: 0 },
      attuned: false,
    })
  } else if (dest === 'consumables') {
    draft.gear.consumables.push({
      id: uid(),
      name: dbItem.name,
      qty: 1,
      weight: num(dbItem.weight, 0.5),
      notes: shortNote,
    })
  } else {
    draft.gear.backpack.push({
      id: uid(),
      name: dbItem.name,
      qty: 1,
      weight: num(dbItem.weight, 1),
      notes: shortNote,
    })
  }
}

// ---------- merging (fills in anything missing from older saves) ----------
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
export function deepMerge(base, over) {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over
  const out = { ...base }
  for (const k of Object.keys(over)) out[k] = k in base ? deepMerge(base[k], over[k]) : over[k]
  return out
}

// ---------- ids & blank records ----------

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const blank = {
  feature: () => ({ id: uid(), name: '', source: '', desc: '' }),
  attack: () => ({ id: uid(), name: 'New Attack', bonus: 0, damage: '1d6', type: '', usesAmmo: false, ammo: 'Sufficient', notes: '' }),
  weapon: () => ({ id: uid(), name: 'New Weapon', material: '', condition: 'Good', weight: 2, notes: '', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d8', damageType: 'slashing', attackAbility: 'str', magicBonus: 0, proficient: true, usesAmmo: false, ammo: 'Sufficient' }),
  armor: () => ({ id: uid(), name: 'New Armor', material: '', condition: 'Good', weight: 10, notes: '', charges: { current: 0, max: 0 }, attuned: false, equipped: true, acBase: 0, armorCategory: 'light', magicBonus: 0 }),
  equipment: () => ({ id: uid(), name: 'New Item', material: '', condition: 'Good', weight: 0, notes: '', charges: { current: 0, max: 0 }, attuned: false }),
  item: () => ({ id: uid(), name: 'New Item', qty: 1, weight: 0, notes: '' }),
  consumable: () => ({ id: uid(), name: 'New Consumable', qty: 1, weight: 0.5, notes: '' }),
  soulGem: () => ({ id: uid(), name: 'Common Soul Gem', size: 'Common', filled: false, soul: '', qty: 1, weight: 0.5 }),
  spell: () => ({
    id: uid(),
    spellId: '',
    name: 'New Spell',
    level: 0,
    school: 'Evocation',
    esSchools: ['Destruction'],
    castTime: '1 action',
    range: '',
    duration: '',
    components: '',
    concentration: false,
    ritual: false,
    prepared: true,
    alwaysPrepared: false,
    favorite: false,
    origin: 'class',
    source: 'Custom',
    personalNotes: '',
    desc: '',
    higherLevel: '',
  }),
  ally: () => ({ id: uid(), name: '', standing: '', notes: '' }),
  profession: () => ({ id: uid(), name: '', rank: '', specialization: '' }),
  affliction: () => ({ id: uid(), name: 'New Affliction', source: '', desc: '' }),
}

// A brand-new empty character (also the base the sample characters are merged onto)
export function emptyCharacter() {
  const skills = {}
  SKILLS.forEach((s) => (skills[s.key] = 0))
  const slots = {}
  for (let i = 1; i <= 9; i++) slots[i] = { max: 0, used: 0 }
  return {
    id: uid(),
    player: '',
    name: 'New Adventurer',
    race: '', subrace: '', class: '', subclass: '', level: 1,
    birthsign: '', deity: '',
    ac: 10,
    speeds: { walk: 30, swim: 0, climb: 0, fly: 0 },
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    saves: {},
    skills,
    hp: { current: 10, max: 10, temp: 0 },
    deathSaves: { successes: 0, failures: 0 },
    conditions: [],
    attacks: [],
    standing: 0,
    favorNote: '',
    stress: 0,
    resolve: RESOLVE_MAX,
    features: {
      heritage: [], classFeatures: [], feats: [],
      proficiencies: { armor: '', weapons: '', tools: '' },
      languages: [],
      professions: [], specializations: [],
      tenets: [], blessings: [],
      afflictions: [],
    },
    resources: {},
    activeEffects: [],
    featureChoices: {},
    featureConfig: { optionalFeatures: {}, hiddenIds: [] },
    featureOverrides: {},
    featurePinned: [],
    featureNotes: {},
    featureLog: [],
    gear: {
      septims: 0,
      armor: [], weapons: [], relics: [],
      backpack: [], consumables: [], soulGems: [],
    },
    magic: {
      enabled: null,
      ability: 'int',
      slots,
      pact: { max: 0, used: 0, level: 1 },
      innate: [],
      spells: [],
      concentration: null,
      presets: [],
      multiclass: [],
      useOptionalLists: true,
      ritualCasterFeat: false,
      castLog: [],
    },
    bio: {
      portrait: '',
      appearance: { age: '', height: '', weight: '', eyes: '', hair: '', skin: '', description: '' },
      traits: '', ideals: '', bonds: '', flaws: '',
      allies: [],
      notes: '',
    },
  }
}
