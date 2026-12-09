// ---------------------------------------------------------------
// featureEngine.js - Universal D&D 5e (2014) & Visions of Nirn
// Feature Assignment, Shared Resource Pools, Temporary Effects,
// Passive Integration & Rest Recovery Engine.
// ---------------------------------------------------------------
import { abilityMod, profBonus, num, clamp, uid } from './model.js'
import { evalFormula, resolveDiceFormula } from './formulaEval.js'

export const FEATURE_CATEGORIES = [
  'All',
  'Class Feature',
  'Subclass Feature',
  'Racial Ability',
  'Feat',
  'Combat Ability',
  'Magical Power',
  'Passive Feature',
  'Boons & Blessings',
  'Item-Granted',
  'Custom',
]

export const RESOURCE_POOL_DEFS = {
  bardic_inspiration: {
    id: 'bardic_inspiration', name: 'Bardic Inspiration', icon: 'lyre', tone: 'gold',
    unit: 'dice', recovery: 'long',
    maxFor: (char, ctx) => Math.max(1, ctx.chaMod),
    recoveryFor: (char, classes) => (getClassLevel(classes, 'Bard') >= 5 ? 'short' : 'long'),
    dieFor: (char, classes) => {
      const lv = getClassLevel(classes, 'Bard')
      return lv >= 15 ? '1d12' : lv >= 10 ? '1d10' : lv >= 5 ? '1d8' : '1d6'
    },
  },
  ki: {
    id: 'ki', name: 'Ki Points', icon: 'flame', tone: 'magicka',
    unit: 'points', recovery: 'short',
    maxFor: (char, ctx, classes) => getClassLevel(classes, 'Monk'),
  },
  sorcery_points: {
    id: 'sorcery_points', name: 'Sorcery Points', icon: 'magicka', tone: 'magicka',
    unit: 'points', recovery: 'long',
    maxFor: (char, ctx, classes, resolved) => {
      const sorc = getClassLevel(classes, 'Sorcerer')
      const featBonus = resolved.some((f) => f.id === '2014_feat_metamagic-adept') ? 2 : 0
      return (sorc >= 2 ? sorc : 0) + featBonus
    },
  },
  superiority_dice: {
    id: 'superiority_dice', name: 'Superiority Dice', icon: 'crossedSwords', tone: 'gold',
    unit: 'dice', recovery: 'short',
    maxFor: (char, ctx, classes, resolved) => {
      const fLv = getClassLevel(classes, 'Fighter')
      const isBm = hasSubclass(classes, 'Fighter', 'Battle Master')
      let count = 0
      if (isBm && fLv >= 3) count = fLv >= 15 ? 6 : fLv >= 7 ? 5 : 4
      if (resolved.some((f) => f.id === 'style_superior-technique')) count += 1
      if (resolved.some((f) => f.id === '2014_feat_martial-adept')) count += 1
      return count
    },
    dieFor: (char, classes) => {
      const fLv = getClassLevel(classes, 'Fighter')
      if (hasSubclass(classes, 'Fighter', 'Battle Master')) {
        return fLv >= 18 ? '1d12' : fLv >= 10 ? '1d10' : '1d8'
      }
      return '1d6'
    },
  },
  channel_divinity: {
    id: 'channel_divinity', name: 'Channel Divinity', icon: 'shrine', tone: 'gold',
    unit: 'uses', recovery: 'short',
    maxFor: (char, ctx, classes) => {
      const cLv = getClassLevel(classes, 'Cleric')
      const pLv = getClassLevel(classes, 'Paladin')
      const cUses = cLv >= 18 ? 3 : cLv >= 6 ? 2 : cLv >= 2 ? 1 : 0
      const pUses = pLv >= 3 ? 1 : 0
      // Under 2014 multiclassing, Cleric + Paladin Channel Divinity uses don't stack beyond highest;
      // if both exist, take max(cUses, pUses) or 1+ if only one.
      return Math.max(cUses, pUses)
    },
  },
  wild_shape: {
    id: 'wild_shape', name: 'Wild Shape', icon: 'paw', tone: 'good',
    unit: 'uses', recovery: 'short',
    unlimitedFor: (char, classes) => getClassLevel(classes, 'Druid') >= 20,
    maxFor: (char, ctx, classes) => (getClassLevel(classes, 'Druid') >= 2 ? 2 : 0),
  },
  lay_on_hands: {
    id: 'lay_on_hands', name: 'Lay on Hands Pool', icon: 'health', tone: 'good',
    unit: 'hp', recovery: 'long',
    maxFor: (char, ctx, classes) => getClassLevel(classes, 'Paladin') * 5,
  },
  rage: {
    id: 'rage', name: 'Rage', icon: 'flame', tone: 'danger',
    unit: 'uses', recovery: 'long',
    unlimitedFor: (char, classes) => getClassLevel(classes, 'Barbarian') >= 20,
    maxFor: (char, ctx, classes) => {
      const lv = getClassLevel(classes, 'Barbarian')
      if (lv <= 0) return 0
      if (lv >= 17) return 6
      if (lv >= 12) return 5
      if (lv >= 6) return 4
      if (lv >= 3) return 3
      return 2
    },
  },
  second_wind: {
    id: 'second_wind', name: 'Second Wind', icon: 'heart', tone: 'good',
    unit: 'uses', recovery: 'short',
    maxFor: (char, ctx, classes) => (getClassLevel(classes, 'Fighter') >= 1 ? 1 : 0),
  },
  action_surge: {
    id: 'action_surge', name: 'Action Surge', icon: 'lightning', tone: 'gold',
    unit: 'uses', recovery: 'short',
    maxFor: (char, ctx, classes) => {
      const lv = getClassLevel(classes, 'Fighter')
      return lv >= 17 ? 2 : lv >= 2 ? 1 : 0
    },
  },
  indomitable: {
    id: 'indomitable', name: 'Indomitable', icon: 'shield', tone: 'gold',
    unit: 'uses', recovery: 'long',
    maxFor: (char, ctx, classes) => {
      const lv = getClassLevel(classes, 'Fighter')
      return lv >= 17 ? 3 : lv >= 13 ? 2 : lv >= 9 ? 1 : 0
    },
  },
  flash_of_genius: {
    id: 'flash_of_genius', name: 'Flash of Genius', icon: 'sun', tone: 'magicka',
    unit: 'uses', recovery: 'long',
    maxFor: (char, ctx, classes) => (getClassLevel(classes, 'Artificer') >= 7 ? Math.max(1, ctx.intMod) : 0),
  },
  infusions_active: {
    id: 'infusions_active', name: 'Active Infusions', icon: 'rune', tone: 'magicka',
    unit: 'items', recovery: 'manual',
    maxFor: (char, ctx, classes) => {
      const lv = getClassLevel(classes, 'Artificer')
      if (lv < 2) return 0
      const base = lv >= 18 ? 6 : lv >= 14 ? 5 : lv >= 10 ? 4 : lv >= 6 ? 3 : 2
      const armorerBonus = hasSubclass(classes, 'Artificer', 'Armorer') && lv >= 9 ? 2 : 0
      return base + armorerBonus
    },
  },
  psionic_energy: {
    id: 'psionic_energy', name: 'Psionic Energy Dice', icon: 'rune', tone: 'magicka',
    unit: 'dice', recovery: 'long',
    maxFor: (char, ctx, classes) => {
      const hasPsi = (hasSubclass(classes, 'Fighter', 'Psi Knight') && getClassLevel(classes, 'Fighter') >= 3) ||
        (hasSubclass(classes, 'Rogue', 'Soulknife') && getClassLevel(classes, 'Rogue') >= 3)
      return hasPsi ? ctx.pb * 2 : 0
    },
    dieFor: (char, classes) => {
      const lv = Math.max(getClassLevel(classes, 'Fighter'), getClassLevel(classes, 'Rogue'))
      return lv >= 17 ? '1d12' : lv >= 11 ? '1d10' : lv >= 5 ? '1d8' : '1d6'
    },
  },
  arcane_ward: {
    id: 'arcane_ward', name: 'Arcane Ward HP', icon: 'shield', tone: 'magicka',
    unit: 'hp', recovery: 'long',
    maxFor: (char, ctx, classes) => {
      const wLv = getClassLevel(classes, 'Wizard')
      return hasSubclass(classes, 'Wizard', 'School of Abjuration') && wLv >= 2
        ? wLv * 2 + Math.max(0, ctx.intMod)
        : 0
    },
  },
  portent: {
    id: 'portent', name: 'Portent Dice', icon: 'eye', tone: 'magicka',
    unit: 'dice', recovery: 'long',
    maxFor: (char, ctx, classes) => {
      const wLv = getClassLevel(classes, 'Wizard')
      return hasSubclass(classes, 'Wizard', 'School of Divination') && wLv >= 2
        ? (wLv >= 14 ? 3 : 2)
        : 0
    },
  },
  bladesong: {
    id: 'bladesong', name: 'Bladesong', icon: 'crossedSwords', tone: 'magicka',
    unit: 'uses', recovery: 'long',
    maxFor: (char, ctx, classes) => {
      const wLv = getClassLevel(classes, 'Wizard')
      return hasSubclass(classes, 'Wizard', 'School of Bladesinging') && wLv >= 2 ? ctx.pb : 0
    },
  },
  arcane_recovery: {
    id: 'arcane_recovery', name: 'Arcane Recovery', icon: 'magicka', tone: 'magicka',
    unit: 'uses', recovery: 'long',
    maxFor: (char, ctx, classes) => (getClassLevel(classes, 'Wizard') >= 1 ? 1 : 0),
  },
}

// ---------- Class / Multiclass Parsing ----------

export function parseCharacterClasses(char) {
  const entries = []
  const multi = char?.magic?.multiclass
  if (Array.isArray(multi) && multi.length > 0) {
    for (const m of multi) {
      if (m?.class) {
        entries.push({
          class: normalizeClassName(m.class),
          subclass: normalizeSubclassName(m.class, m.subclass || ''),
          level: clamp(num(m.level, 1), 1, 20),
        })
      }
    }
  }
  if (entries.length === 0 && char?.class) {
    entries.push({
      class: normalizeClassName(char.class),
      subclass: normalizeSubclassName(char.class, char.subclass || ''),
      level: clamp(num(char.level, 1), 1, 20),
    })
  } else if (entries.length > 0 && char?.class) {
    // Ensure primary class is represented if not in multiclass array
    const primaryNorm = normalizeClassName(char.class)
    if (!entries.some((e) => e.class.toLowerCase() === primaryNorm.toLowerCase())) {
      entries.unshift({
        class: primaryNorm,
        subclass: normalizeSubclassName(char.class, char.subclass || ''),
        level: clamp(num(char.level, 1), 1, 20),
      })
    }
  }
  return entries
}

export function normalizeClassName(raw = '') {
  const s = raw.trim().toLowerCase()
  const map = {
    artificer: 'Artificer', barbarian: 'Barbarian', bard: 'Bard', cleric: 'Cleric',
    druid: 'Druid', fighter: 'Fighter', monk: 'Monk', paladin: 'Paladin',
    ranger: 'Ranger', rogue: 'Rogue', sorcerer: 'Sorcerer', warlock: 'Warlock', wizard: 'Wizard',
  }
  for (const [k, v] of Object.entries(map)) {
    if (s.includes(k)) return v
  }
  return raw.trim()
}

export function normalizeSubclassName(cls = '', sub = '') {
  const s = (sub || '').trim()
  if (!s) return ''
  const low = s.toLowerCase()
  const cLow = (cls || '').toLowerCase()
  // Elder Scrolls flavored aliases mapped cleanly to 2014 subclasses
  if (cLow.includes('wizard') && (low.includes('destruction') || low.includes('evocation'))) return 'School of Evocation'
  if (cLow.includes('wizard') && low.includes('restoration')) return 'School of Abjuration'
  if (cLow.includes('wizard') && low.includes('alteration')) return 'School of Transmutation'
  if (cLow.includes('wizard') && low.includes('conjuration')) return 'School of Conjuration'
  if (cLow.includes('wizard') && low.includes('illusion')) return 'School of Illusion'
  if (cLow.includes('wizard') && low.includes('bladesing')) return 'School of Bladesinging'
  if (cLow.includes('cleric') && low === 'life') return 'Life Domain'
  if (cLow.includes('cleric') && low === 'light') return 'Light Domain'
  if (cLow.includes('cleric') && low === 'tempest') return 'Tempest Domain'
  if (cLow.includes('cleric') && low === 'war') return 'War Domain'
  if (cLow.includes('cleric') && low === 'knowledge') return 'Knowledge Domain'
  if (cLow.includes('cleric') && low === 'nature') return 'Nature Domain'
  if (cLow.includes('cleric') && low === 'trickery') return 'Trickery Domain'
  if (cLow.includes('cleric') && low === 'forge') return 'Forge Domain'
  if (cLow.includes('cleric') && low === 'grave') return 'Grave Domain'
  if (cLow.includes('cleric') && low === 'twilight') return 'Twilight Domain'
  if (cLow.includes('cleric') && low === 'peace') return 'Peace Domain'
  if (cLow.includes('cleric') && low === 'order') return 'Order Domain'
  if (cLow.includes('bard') && low === 'swords') return 'College of Swords'
  if (cLow.includes('bard') && low === 'lore') return 'College of Lore'
  if (cLow.includes('bard') && low === 'valor') return 'College of Valor'
  if (cLow.includes('bard') && low === 'glamour') return 'College of Glamour'
  if (cLow.includes('bard') && low === 'eloquence') return 'College of Eloquence'
  return s
}

export function getClassLevel(classes, className) {
  return classes
    .filter((c) => c.class.toLowerCase() === className.toLowerCase())
    .reduce((sum, c) => sum + num(c.level, 0), 0)
}

export function hasSubclass(classes, className, subclassName) {
  return classes.some(
    (c) => c.class.toLowerCase() === className.toLowerCase() &&
      c.subclass.toLowerCase() === subclassName.toLowerCase()
  )
}

// ---------- Evaluation Context ----------

export function buildEvalContext(char, classLevel = null) {
  const classes = parseCharacterClasses(char)
  const totalLevel = clamp(num(char?.level, classes.reduce((s, c) => s + c.level, 0) || 1), 1, 20)
  const ab = char?.abilities || {}
  const strMod = abilityMod(ab.str)
  const dexMod = abilityMod(ab.dex)
  const conMod = abilityMod(ab.con)
  const intMod = abilityMod(ab.int)
  const wisMod = abilityMod(ab.wis)
  const chaMod = abilityMod(ab.cha)
  const barbLv = getClassLevel(classes, 'Barbarian')
  const bardLv = getClassLevel(classes, 'Bard')
  const monkLv = getClassLevel(classes, 'Monk')
  const rogueLv = getClassLevel(classes, 'Rogue')
  const fighterLv = getClassLevel(classes, 'Fighter')
  const psiLv = Math.max(fighterLv, rogueLv)

  return {
    level: totalLevel,
    classLevel: classLevel ?? totalLevel,
    pb: profBonus(totalLevel),
    str: num(ab.str, 10), dex: num(ab.dex, 10), con: num(ab.con, 10),
    int: num(ab.int, 10), wis: num(ab.wis, 10), cha: num(ab.cha, 10),
    strMod, dexMod, conMod, intMod, wisMod, chaMod,
    rageDamage: barbLv >= 16 ? 4 : barbLv >= 9 ? 3 : 2,
    bardicDie: bardLv >= 15 ? '1d12' : bardLv >= 10 ? '1d10' : bardLv >= 5 ? '1d8' : '1d6',
    martialArtsDie: monkLv >= 17 ? '1d10' : monkLv >= 11 ? '1d8' : monkLv >= 5 ? '1d6' : '1d4',
    sneakAttackDice: Math.ceil(Math.max(1, rogueLv) / 2),
    superiorityDie: hasSubclass(classes, 'Fighter', 'Battle Master')
      ? (fighterLv >= 18 ? '1d12' : fighterLv >= 10 ? '1d10' : '1d8')
      : '1d6',
    psionicDie: psiLv >= 17 ? '1d12' : psiLv >= 11 ? '1d10' : psiLv >= 5 ? '1d8' : '1d6',
  }
}

// ---------- Feature Resolution (Automatic + Manual + Overrides) ----------

const norm = (s) => (s || '').toLowerCase().trim()

export function resolveCharacterFeatures(char, catalog = [], { campaignOverrides = {}, isDm = false } = {}) {
  if (!char) return []
  const classes = parseCharacterClasses(char)
  const optConfig = char.featureConfig?.optionalFeatures || {}
  const choices = char.featureChoices || {}
  const charOverrides = char.featureOverrides || {}
  const pinnedSet = new Set(char.featurePinned || [])
  const personalNotes = char.featureNotes || {}
  const hiddenSet = new Set(char.featureConfig?.hiddenIds || [])

  const resolved = []
  const seenIds = new Set()
  const seenNormNames = new Set()

  const pushFeature = (raw, extra = {}) => {
    const id = raw.id
    if (seenIds.has(id)) return
    const ov = { ...(campaignOverrides[id] || {}), ...(charOverrides[id] || {}) }
    if (!isDm && (ov.hidden || hiddenSet.has(id))) return

    const classLv = raw.class ? getClassLevel(classes, raw.class) : num(char.level, 1)
    const ctx = buildEvalContext(char, classLv || num(char.level, 1))

    const merged = {
      ...raw,
      ...ov,
      ...extra,
      pinned: ov.pinned ?? pinnedSet.has(id),
      personalNotes: personalNotes[id] ?? raw.personalNotes ?? '',
      resolvedDice: resolveDiceFormula(ov.diceFormula ?? raw.diceFormula, ctx),
      resolvedMax: (ov.maxFormula ?? raw.maxFormula)
        ? Math.max(0, Number(evalFormula(ov.maxFormula ?? raw.maxFormula, ctx)) || 0)
        : 0,
      ctx,
    }
    if (merged.recoveryScale && classLv >= merged.recoveryScale.level) {
      merged.recovery = merged.recoveryScale.recovery
    }
    if (ov.recovery) merged.recovery = ov.recovery

    seenIds.add(id)
    seenNormNames.add(norm(merged.name))
    resolved.push(merged)
  }

  // 1. Auto-assign Class & Subclass features from 2014 catalog
  for (const ce of classes) {
    const classFeats = catalog.filter((f) => {
      if (f.origin === 'class' && norm(f.class) === norm(ce.class) && f.level <= ce.level) {
        if (f.optional && !optConfig[f.id]) return false
        // If an optional replacement is enabled that replaces this feature, skip base feature
        if (!f.optional) {
          const replacedByOpt = catalog.some(
            (opt) => opt.optional && optConfig[opt.id] &&
              norm(opt.class) === norm(ce.class) &&
              opt.level <= ce.level &&
              opt.replaces && norm(opt.replaces).includes(norm(f.name))
          )
          if (replacedByOpt) return false
        }
        return true
      }
      if (f.origin === 'subclass' && norm(f.class) === norm(ce.class) && ce.subclass &&
        norm(f.subclass) === norm(ce.subclass) && f.level <= ce.level) {
        return true
      }
      return false
    })
    for (const f of classFeats) {
      pushFeature(f, { autoAssigned: true, assignedClassLevel: ce.level })
    }
  }

  // 2. Selected Choices (Fighting Styles, Maneuvers, Invocations, Metamagic, Infusions)
  for (const [group, selectedIds] of Object.entries(choices)) {
    if (!Array.isArray(selectedIds)) continue
    for (const cid of selectedIds) {
      const opt = catalog.find((f) => f.id === cid)
      if (opt) pushFeature(opt, { autoAssigned: true, chosenInGroup: group })
    }
  }

  // 3. Racial & Birthsign Powers (Elder Scrolls + matching character race/birthsign)
  const raceL = norm(char.race)
  const birthL = norm(char.birthsign)
  for (const f of catalog) {
    if (f.origin === 'racial' && f.race && raceL.includes(norm(f.race))) {
      pushFeature(f, { autoAssigned: true })
    }
    if (f.origin === 'birthsign' && f.birthsign && birthL.includes(norm(f.birthsign))) {
      pushFeature(f, { autoAssigned: true })
    }
  }

  // 4. Existing character manual/legacy feature arrays (heritage, classFeatures, feats, tenets, blessings, afflictions)
  const bucketMap = [
    ['heritage', 'Racial Ability', 'constellation'],
    ['classFeatures', 'Class Feature', 'award'],
    ['feats', 'Feat', 'star'],
    ['tenets', 'Boons & Blessings', 'shrine'],
    ['blessings', 'Boons & Blessings', 'sun'],
    ['afflictions', 'Custom', 'skull'],
  ]

  for (const [bucket, defaultCat, defaultIcon] of bucketMap) {
    for (const item of char.features?.[bucket] || []) {
      const nName = norm(item.name)
      if (!nName) continue
      // Match against catalog if it's a known feat/ability and not yet added
      const catMatch = catalog.find((c) => norm(c.name) === nName || (item.catalogId && c.id === item.catalogId))
      if (catMatch && !seenIds.has(catMatch.id)) {
        pushFeature(catMatch, {
          legacyBucket: bucket,
          legacyId: item.id,
          personalNotes: item.personalNotes || '',
          desc: item.desc || catMatch.desc,
          source: item.source || catMatch.source,
        })
        continue
      }
      if (seenNormNames.has(nName)) continue
      // Preserve custom/legacy record as an interactive-capable custom feature
      pushFeature({
        id: item.catalogId || `custom_${bucket}_${item.id}`,
        name: item.name,
        origin: bucket === 'feats' ? 'feat' : bucket === 'blessings' || bucket === 'tenets' ? 'boon' : bucket === 'heritage' ? 'racial' : 'custom',
        category: item.category || defaultCat,
        behavior: item.behavior || (item.resourcePool || item.maxFormula ? ['resource', 'active'] : ['passive']),
        actionType: item.actionType || 'Passive',
        resourcePool: item.resourcePool || '',
        resourceCost: item.resourceCost ?? (item.resourcePool ? 1 : 0),
        maxFormula: item.maxFormula || '',
        recovery: item.recovery || 'none',
        diceFormula: item.diceFormula || '',
        duration: item.duration || '',
        icon: item.icon || defaultIcon,
        source: item.source || 'Custom',
        license: 'Custom',
        summary: item.summary || (item.desc ? item.desc.slice(0, 140) : ''),
        desc: item.desc || '',
        legacyBucket: bucket,
        legacyId: item.id,
        editable: true,
      })
    }
  }

  // 5. Item-granted abilities from equipped/attuned gear with charges or notes
  for (const relic of char.gear?.relics || []) {
    if (num(relic.charges?.max, 0) > 0) {
      const id = `item_relic_${relic.id}`
      pushFeature({
        id,
        name: `${relic.name} (Charges)`,
        origin: 'item',
        category: 'Item-Granted',
        behavior: ['resource', 'active'],
        actionType: 'Action',
        resourcePool: id,
        resourceCost: 1,
        maxFormula: String(num(relic.charges.max)),
        recovery: 'long',
        icon: 'relic',
        source: relic.attuned ? 'Attuned Relic' : 'Relic',
        summary: relic.notes || `${relic.charges.max} charges`,
        desc: relic.notes || `Magical charges for ${relic.name}.`,
      })
    }
  }

  return resolved
}

// ---------- Universal Shared Resource Pool Resolution ----------

export function resolveResourcePools(char, resolvedFeatures = []) {
  const classes = parseCharacterClasses(char)
  const ctx = buildEvalContext(char)
  const stateMap = char?.resources || {}
  const pools = {}

  const ensurePool = (poolId, def) => {
    if (pools[poolId]) return pools[poolId]
    const saved = stateMap[poolId] || {}
    const unlimited = typeof def.unlimitedFor === 'function' ? def.unlimitedFor(char, classes) : false
    let max = typeof def.maxFor === 'function' ? def.maxFor(char, ctx, classes, resolvedFeatures) : num(def.max, 0)
    if (saved.overrideMax !== undefined && saved.overrideMax !== null && saved.overrideMax !== '') {
      max = Math.max(0, num(saved.overrideMax, max))
    }
    const recovery = typeof def.recoveryFor === 'function' ? def.recoveryFor(char, classes) : (def.recovery || 'long')
    const die = typeof def.dieFor === 'function' ? def.dieFor(char, classes) : (def.die || '')
    const used = unlimited ? 0 : clamp(num(saved.used, 0), 0, Math.max(0, max))
    pools[poolId] = {
      id: poolId,
      name: def.name,
      icon: def.icon || 'award',
      tone: def.tone || 'gold',
      unit: def.unit || 'uses',
      recovery,
      die,
      unlimited,
      max,
      used,
      available: unlimited ? 999 : Math.max(0, max - used),
      overrideMax: saved.overrideMax ?? null,
      features: [],
    }
    return pools[poolId]
  }

  // Canonical shared pools
  for (const [poolId, def] of Object.entries(RESOURCE_POOL_DEFS)) {
    const p = ensurePool(poolId, def)
    if (p.max === 0 && !p.unlimited && !resolvedFeatures.some((f) => f.resourcePool === poolId)) {
      delete pools[poolId]
    }
  }

  // Feature-specific self-pools (e.g., Arcane Jolt, Healing Light, Flash of Genius, Luck Points, custom)
  for (const f of resolvedFeatures) {
    if (!f.resourcePool || f.resourcePool === 'spell_slot') continue
    if (!pools[f.resourcePool]) {
      const maxVal = f.resolvedMax || num(f.maxUses, 1)
      if (maxVal > 0) {
        ensurePool(f.resourcePool, {
          name: f.name,
          icon: f.icon || 'award',
          tone: f.origin === 'racial' || f.origin === 'boon' ? 'gold' : 'magicka',
          unit: 'uses',
          recovery: f.recovery || 'long',
          max: maxVal,
          die: f.resolvedDice || '',
        })
      }
    }
    if (pools[f.resourcePool]) {
      pools[f.resourcePool].features.push(f.id)
    }
  }

  return pools
}

// ---------- Safe Resource Mutations ----------

export function spendResource(draft, poolId, amount = 1, maxVal = null) {
  if (!draft.resources) draft.resources = {}
  const cur = draft.resources[poolId] || { used: 0 }
  const nextUsed = cur.used + Math.max(0, num(amount, 1))
  draft.resources[poolId] = {
    ...cur,
    used: maxVal !== null ? Math.min(maxVal, nextUsed) : nextUsed,
  }
}

export function restoreResource(draft, poolId, amount = null) {
  if (!draft.resources) draft.resources = {}
  const cur = draft.resources[poolId] || { used: 0 }
  const nextUsed = amount === null ? 0 : Math.max(0, cur.used - Math.max(0, num(amount, 1)))
  draft.resources[poolId] = { ...cur, used: nextUsed }
}

// ---------- Temporary Effects & Passive Modifiers ----------

export function computeCharacterModifiers(char, resolvedFeatures = []) {
  const ctx = buildEvalContext(char)
  const classes = parseCharacterClasses(char)
  const activeEffects = char?.activeEffects || []

  const mods = {
    acBonus: 0,
    unarmoredAcSuggestions: [],
    initBonus: 0,
    initAdvantage: false,
    walkSpeedBonus: 0,
    allSavesBonus: 0,
    concentrationBonus: 0,
    meleeStrDamageBonus: 0,
    rangedAttackBonus: 0,
    duelingDamageBonus: 0,
    saveProficiencies: new Set(),
    advantageSkills: new Set(),
    advantageChecks: new Set(),
    advantageSaves: new Set(),
    resistances: new Set(),
    jackOfAllTrades: false,
    remarkableAthlete: false,
    reliableTalent: false,
    auraOfProtection: 0,
    diamondSoul: false,
    maxAttunement: 3,
  }

  // Passive features
  for (const f of resolvedFeatures) {
    for (const pe of f.passiveEffects || []) {
      if (pe.type === 'jack_of_all_trades') mods.jackOfAllTrades = true
      if (pe.type === 'remarkable_athlete') mods.remarkableAthlete = true
      if (pe.type === 'reliable_talent') mods.reliableTalent = true
      if (pe.type === 'diamond_soul') mods.diamondSoul = true
      if (pe.type === 'save_proficiency' && pe.ability) mods.saveProficiencies.add(pe.ability)
      if (pe.type === 'aura_of_protection') {
        const bonus = Math.max(1, ctx.chaMod)
        mods.auraOfProtection = Math.max(mods.auraOfProtection, bonus)
        mods.allSavesBonus += bonus
      }
      if (pe.type === 'unarmored_defense_barbarian') {
        mods.unarmoredAcSuggestions.push({ label: 'Barbarian Unarmored', ac: 10 + ctx.dexMod + ctx.conMod })
      }
      if (pe.type === 'unarmored_defense_monk') {
        mods.unarmoredAcSuggestions.push({ label: 'Monk Unarmored', ac: 10 + ctx.dexMod + ctx.wisMod })
      }
      if (pe.type === 'draconic_resilience') {
        mods.unarmoredAcSuggestions.push({ label: 'Draconic Resilience', ac: 13 + ctx.dexMod })
      }
      if (pe.type === 'advantage_initiative') mods.initAdvantage = true
      if (pe.type === 'init_bonus') mods.initBonus += num(pe.value, 0)
      if (pe.type === 'dread_ambusher_init') mods.initBonus += ctx.wisMod
      if (pe.type === 'rakish_audacity_init') mods.initBonus += ctx.chaMod
      if (pe.type === 'tactical_wit_init') mods.initBonus += ctx.intMod
      if (pe.type === 'walk_speed_bonus') mods.walkSpeedBonus += num(pe.value, 0)
      if (pe.type === 'fast_movement') mods.walkSpeedBonus += num(pe.speed, 10)
      if (pe.type === 'unarmored_movement') {
        const mLv = getClassLevel(classes, 'Monk')
        const bonus = mLv >= 18 ? 30 : mLv >= 14 ? 25 : mLv >= 10 ? 20 : mLv >= 6 ? 15 : 10
        mods.walkSpeedBonus += bonus
      }
      if (pe.type === 'ranged_attack_bonus') mods.rangedAttackBonus += num(pe.value, 0)
      if (pe.type === 'dueling_damage_bonus') mods.duelingDamageBonus += num(pe.value, 0)
      if (pe.type === 'max_attunement') mods.maxAttunement = Math.max(mods.maxAttunement, num(pe.value, 3))
    }
  }

  // Active temporary effects
  for (const eff of activeEffects) {
    const m = eff.modifiers || {}
    if (eff.acBonus) mods.acBonus += num(eff.acBonus, 0)
    if (m.acBonusFormula) mods.acBonus += num(evalFormula(m.acBonusFormula, ctx), 0)
    if (m.walkSpeedBonus) mods.walkSpeedBonus += num(m.walkSpeedBonus, 0)
    if (m.concentrationBonusFormula) mods.concentrationBonus += num(evalFormula(m.concentrationBonusFormula, ctx), 0)
    if (m.meleeStrDamage) mods.meleeStrDamageBonus += num(evalFormula(m.meleeStrDamage, ctx), 0)
    for (const r of m.resistances || []) mods.resistances.add(r)
    for (const s of m.advantageSaves || []) mods.advantageSaves.add(s)
    for (const c of m.advantageChecks || []) mods.advantageChecks.add(c)
    for (const sk of m.advantageSkills || []) mods.advantageSkills.add(sk)
  }

  return mods
}

// ---------- Rest & Recovery Engine ----------

export function performRest(draft, restType = 'short', catalog = [], { customPoolIds = null } = {}) {
  const resolved = resolveCharacterFeatures(draft, catalog)
  const pools = resolveResourcePools(draft, resolved)
  const summary = {
    restType,
    restoredPools: [],
    pactSlotsRestored: 0,
    spellSlotsRestored: 0,
    hpRestored: 0,
    clearedEffects: [],
  }

  if (!draft.resources) draft.resources = {}

  for (const pool of Object.values(pools)) {
    const eligible = restType === 'custom'
      ? Array.isArray(customPoolIds) && customPoolIds.includes(pool.id)
      : restType === 'long'
        ? (pool.recovery === 'short' || pool.recovery === 'long')
        : pool.recovery === 'short'

    if (eligible && pool.used > 0) {
      summary.restoredPools.push({ id: pool.id, name: pool.name, restored: pool.used, max: pool.max })
      draft.resources[pool.id] = { ...(draft.resources[pool.id] || {}), used: 0 }
    }
  }

  // Pact Magic recharges on Short or Long Rest
  if (draft.magic?.pact && num(draft.magic.pact.used, 0) > 0 && (restType === 'short' || restType === 'long')) {
    summary.pactSlotsRestored = num(draft.magic.pact.used, 0)
    draft.magic.pact.used = 0
  }

  // Standard Spell Slots & Innate powers & HP recharge on Long Rest
  if (restType === 'long') {
    for (let i = 1; i <= 9; i++) {
      if (draft.magic?.slots?.[i]?.used > 0) {
        summary.spellSlotsRestored += num(draft.magic.slots[i].used, 0)
        draft.magic.slots[i].used = 0
      }
    }
    for (const inn of draft.magic?.innate || []) {
      inn.used = 0
    }
    if (draft.hp) {
      const missing = Math.max(0, num(draft.hp.max) - num(draft.hp.current))
      if (missing > 0) {
        draft.hp.current = num(draft.hp.max)
        summary.hpRestored = missing
      }
      draft.hp.temp = 0
    }
    if (draft.deathSaves) {
      draft.deathSaves = { successes: 0, failures: 0 }
    }
  }

  // Clear short-duration active effects on rest
  if (Array.isArray(draft.activeEffects) && draft.activeEffects.length > 0) {
    const kept = []
    for (const eff of draft.activeEffects) {
      if (restType === 'long' || eff.clearOnShortRest !== false) {
        summary.clearedEffects.push(eff.label || eff.id)
      } else {
        kept.push(eff)
      }
    }
    draft.activeEffects = kept
  }

  return summary
}

export function createActiveEffect(feature, { customAcBonus = 0, label = '' } = {}) {
  const te = feature.tempEffect || {}
  return {
    id: te.id || `eff_${feature.id}`,
    featureId: feature.id,
    label: label || te.label || feature.name,
    duration: te.duration || feature.duration || 'Active',
    modifiers: te.modifiers || {},
    acBonus: customAcBonus,
    startedAt: Date.now(),
    clearOnShortRest: true,
  }
}
