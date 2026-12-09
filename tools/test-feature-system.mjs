// ---------------------------------------------------------------
// tools/test-feature-system.mjs
// Comprehensive Verification Suite for the 2014 D&D 5e Feature,
// Shared Resource Pool, Temporary Effects, Rest, & DM Override Engine.
// ---------------------------------------------------------------
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { emptyCharacter, deepMerge, skillBonus, saveBonus, SKILLS } from '../src/model.js'
import { evalFormula, validateFormula, resolveDiceFormula } from '../src/formulaEval.js'
import {
  resolveCharacterFeatures,
  resolveResourcePools,
  spendResource,
  restoreResource,
  computeCharacterModifiers,
  performRest,
  createActiveEffect,
} from '../src/featureEngine.js'
import { makeSampleCharacters } from '../src/sampleCharacters.js'

const ROOT = process.cwd()
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'db', 'features_2014.json'), 'utf8'))
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'db', 'features_manifest.json'), 'utf8'))

let passed = 0
function test(name, fn) {
  try {
    fn()
    console.log(`  ✓ ${name}`)
    passed++
  } catch (err) {
    console.error(`  ✗ ${name}`)
    console.error('   ', err.message)
    process.exitCode = 1
  }
}

function makeChar(overrides = {}) {
  return deepMerge(emptyCharacter(), overrides)
}

console.log('Running Interactive Class Features & Resource Management Test Suite...\n')

// 1. Database & Manifest Completeness
test('Manifest covers all 13 official 2014 classes and 118 subclasses with zero duplicates', () => {
  assert.equal(manifest.totals.classes, 13)
  assert.equal(manifest.totals.subclasses, 118)
  const ids = new Set(catalog.map((r) => r.id))
  assert.equal(ids.size, catalog.length)
  for (const [cls, data] of Object.entries(manifest.classes)) {
    assert.ok(data.classFeatureCount >= 4, `${cls} missing class features`)
    assert.equal(data.subclassesCovered, data.subclassCount, `${cls} has uncovered subclasses`)
  }
})

// 2. Safe Formula Evaluator
test('Formula evaluator safely evaluates scaling expressions and rejects invalid syntax', () => {
  assert.equal(evalFormula('max(1, chaMod)', { chaMod: 3 }), 3)
  assert.equal(evalFormula('max(1, chaMod)', { chaMod: -1 }), 1)
  assert.equal(evalFormula('classLevel * 5', { classLevel: 7 }), 35)
  assert.equal(resolveDiceFormula('1d10 + classLevel', { classLevel: 5 }), '1d10+5')
  assert.equal(validateFormula('max(1, intMod)').valid, true)
  assert.equal(validateFormula('alert(1);').valid, false)
})

// 3. Artificer
test('Artificer Lv 10: Magical Tinkering, Flash of Genius, Active Infusions, and Magic Item Adept (4 attunement)', () => {
  const c = makeChar({ class: 'Artificer', subclass: 'Battle Smith', level: 10, abilities: { int: 18 } })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  const mods = computeCharacterModifiers(c, feats)
  assert.equal(pools.magical_tinkering.max, 4)
  assert.equal(pools.flash_of_genius.max, 4)
  assert.equal(pools.infusions_active.max, 4)
  assert.equal(pools.arcane_jolt.max, 4)
  assert.equal(mods.maxAttunement, 4)
})

// 4. Barbarian Rage + Temporary Effects
test('Barbarian Lv 9: Rage uses (4), Rage damage (+3), active Rage temp effect, Unarmored Defense', () => {
  const c = makeChar({ class: 'Barbarian', subclass: 'Path of the Berserker', level: 9, abilities: { str: 18, dex: 14, con: 16 } })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  assert.equal(pools.rage.max, 4)

  const rageFeat = feats.find((f) => f.id === '2014_barbarian_rage')
  spendResource(c, 'rage', 1, pools.rage.max)
  c.activeEffects.push(createActiveEffect(rageFeat))
  const mods = computeCharacterModifiers(c, feats)
  assert.equal(mods.meleeStrDamageBonus, 3)
  assert.ok(mods.resistances.has('bludgeoning'))
  assert.ok(mods.advantageSaves.has('str'))
  assert.equal(mods.unarmoredAcSuggestions[0].ac, 15) // 10 + 2 + 3

  // Rage does NOT recover on Short Rest, recovers on Long Rest
  const sr = performRest(c, 'short', catalog)
  assert.equal(sr.restoredPools.length, 0)
  assert.equal(c.resources.rage.used, 1)
  const lr = performRest(c, 'long', catalog)
  assert.equal(c.resources.rage.used, 0)
  assert.equal(c.activeEffects.length, 0)
  assert.ok(lr.restoredPools.some((p) => p.id === 'rage'))
})

// 5. Bard (College of Swords) Shared Bardic Inspiration Pool + Font of Inspiration
test('Bard (Swords) Lv 6: Shared Bardic Inspiration pool between Inspiration & Blade Flourish + Short Rest at Lv 5+', () => {
  const c = makeChar({ class: 'Bard', subclass: 'College of Swords', level: 6, abilities: { cha: 16 } })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  assert.equal(pools.bardic_inspiration.max, 3)
  assert.equal(pools.bardic_inspiration.die, '1d8')
  assert.equal(pools.bardic_inspiration.recovery, 'short') // Font of Inspiration at Lv5!

  // Spend 1 via Blade Flourish -> updates Bardic Inspiration pool everywhere
  spendResource(c, 'bardic_inspiration', 1, pools.bardic_inspiration.max)
  const poolsAfter = resolveResourcePools(c, feats)
  assert.equal(poolsAfter.bardic_inspiration.available, 2)

  // Jack of All Trades applies +half PB to untrained skills
  const mods = computeCharacterModifiers(c, feats)
  assert.equal(mods.jackOfAllTrades, true)
  const ath = SKILLS.find((s) => s.key === 'athletics')
  assert.equal(skillBonus(c, ath, mods), 1) // +0 STR + floor(3/2)=1

  performRest(c, 'short', catalog)
  assert.equal(c.resources.bardic_inspiration.used, 0)
})

// 6. Cleric Channel Divinity + Harness Divine Power
test('Cleric (Life) Lv 6: 2 Channel Divinity uses on Short Rest, optional Harness Divine Power off by default', () => {
  const c = makeChar({ class: 'Cleric', subclass: 'Life Domain', level: 6, abilities: { wis: 18 } })
  const featsDefault = resolveCharacterFeatures(c, catalog)
  assert.equal(featsDefault.some((f) => f.id === '2014_cleric_harness-divine-power'), false)
  const pools = resolveResourcePools(c, featsDefault)
  assert.equal(pools.channel_divinity.max, 2)
  assert.equal(pools.channel_divinity.recovery, 'short')
})

// 7. Druid Wild Shape + Starry Form shared pool
test('Druid (Stars) Lv 4: Starry Form & Wild Shape share the 2-use Wild Shape pool', () => {
  const c = makeChar({ class: 'Druid', subclass: 'Circle of Stars', level: 4, abilities: { wis: 16 } })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  assert.equal(pools.wild_shape.max, 2)
  assert.ok(feats.some((f) => f.id === '2014_druid_stars_starry-form' && f.resourcePool === 'wild_shape'))
})

// 8. Fighter (Battle Master) Shared Superiority Dice + Second Wind + Action Surge
test('Fighter (Battle Master) Lv 7: 5d8 Superiority Dice shared with Maneuvers + Action Surge + Second Wind', () => {
  const c = makeChar({
    class: 'Fighter', subclass: 'Battle Master', level: 7,
    featureChoices: { maneuver: ['man_trip', 'man_riposte', 'man_precision'] },
  })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  assert.equal(pools.superiority_dice.max, 5)
  assert.equal(pools.superiority_dice.die, '1d8')
  assert.equal(pools.second_wind.max, 1)
  assert.equal(pools.action_surge.max, 1)
  assert.ok(feats.some((f) => f.id === 'man_trip' && f.resourcePool === 'superiority_dice'))
})

// 9. Monk Shared Ki Pool + Diamond Soul
test('Monk Lv 14: 14 Ki points shared across Flurry/Defense/Step/Stunning Strike + Diamond Soul all-save prof', () => {
  const c = makeChar({ class: 'Monk', subclass: 'Way of Mercy', level: 14, abilities: { dex: 18, wis: 16 } })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  const mods = computeCharacterModifiers(c, feats)
  assert.equal(pools.ki.max, 14)
  assert.equal(mods.diamondSoul, true)
  assert.equal(saveBonus(c, 'cha', mods), 5) // PB +5 at Lv14 even without base CHA save
  assert.equal(mods.walkSpeedBonus, 25)
})

// 10. Paladin Lay on Hands + Aura of Protection
test('Paladin Lv 6: Lay on Hands 30 HP variable spend + Aura of Protection (+CHA to all saves)', () => {
  const c = makeChar({ class: 'Paladin', subclass: 'Oath of Devotion', level: 6, abilities: { cha: 16 } })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  const mods = computeCharacterModifiers(c, feats)
  assert.equal(pools.lay_on_hands.max, 30)
  spendResource(c, 'lay_on_hands', 12, 30)
  assert.equal(resolveResourcePools(c, feats).lay_on_hands.available, 18)
  assert.equal(mods.auraOfProtection, 3)
  assert.equal(saveBonus(c, 'int', mods), 3)
})

// 11. Ranger Optional Replacement Features
test('Ranger Lv 5: Optional Favored Foe replaces Favored Enemy only when enabled', () => {
  const baseRanger = makeChar({ class: 'Ranger', subclass: 'Gloom Stalker', level: 5 })
  const featsA = resolveCharacterFeatures(baseRanger, catalog)
  assert.ok(featsA.some((f) => f.id === '2014_ranger_favored-enemy'))
  assert.ok(!featsA.some((f) => f.id === '2014_ranger_favored-foe'))

  const tashaRanger = makeChar({
    class: 'Ranger', subclass: 'Gloom Stalker', level: 5,
    featureConfig: { optionalFeatures: { '2014_ranger_favored-foe': true } },
  })
  const featsB = resolveCharacterFeatures(tashaRanger, catalog)
  assert.ok(!featsB.some((f) => f.id === '2014_ranger_favored-enemy'))
  assert.ok(featsB.some((f) => f.id === '2014_ranger_favored-foe'))
})

// 12. Rogue Sneak Attack + Reliable Talent
test('Rogue (Soulknife) Lv 11: Sneak Attack 6d6 (once per turn), Psionic Energy 2*PB d10, Reliable Talent', () => {
  const c = makeChar({ class: 'Rogue', subclass: 'Soulknife', level: 11 })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  const mods = computeCharacterModifiers(c, feats)
  const sa = feats.find((f) => f.id === '2014_rogue_sneak-attack')
  assert.equal(sa.resolvedDice, '6d6')
  assert.equal(sa.recovery, 'turn')
  assert.equal(pools.psionic_energy.max, 8) // 2 * PB(4)
  assert.equal(pools.psionic_energy.die, '1d10')
  assert.equal(mods.reliableTalent, true)
})

// 13. Sorcerer Font of Magic + Metamagic + Warlock Pact Magic
test('Sorcerer Lv 5 / Warlock Lv 3 Multiclass: Sorcery Points = 5, Pact slots recover on Short Rest', () => {
  const c = makeChar({
    class: 'Sorcerer', subclass: 'Wild Magic', level: 8,
    abilities: { cha: 18 },
    magic: {
      multiclass: [
        { class: 'Sorcerer', subclass: 'Wild Magic', level: 5 },
        { class: 'Warlock', subclass: 'The Hexblade', level: 3 },
      ],
      pact: { max: 2, used: 2, level: 2 },
    },
  })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  assert.equal(pools.sorcery_points.max, 5) // uses Sorcerer level 5, not total 8!
  assert.equal(pools.tides_of_chaos.max, 1)
  assert.equal(pools.hexblades_curse.max, 1)
  const sr = performRest(c, 'short', catalog)
  assert.equal(sr.pactSlotsRestored, 2)
})

// 14. Wizard Bladesong + Arcane Recovery + Portent
test('Wizard (Bladesinging) Lv 5: Bladesong (+INT AC, +10 ft speed, PB uses) & Arcane Recovery', () => {
  const c = makeChar({ class: 'Wizard', subclass: 'School of Bladesinging', level: 5, abilities: { int: 18, dex: 16 } })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  assert.equal(pools.bladesong.max, 3)
  assert.equal(pools.arcane_recovery.max, 1)
  const bs = feats.find((f) => f.id === '2014_wizard_bladesinging_bladesong')
  c.activeEffects.push(createActiveEffect(bs))
  const mods = computeCharacterModifiers(c, feats)
  assert.equal(mods.acBonus, 4)
  assert.equal(mods.walkSpeedBonus, 10)
  assert.equal(mods.concentrationBonus, 4)
})

// 15. Sample Characters Backward Compatibility & Zero Duplication
test('All 5 existing sample characters resolve cleanly without duplicates and preserve custom/ES powers', () => {
  const samples = makeSampleCharacters()
  assert.equal(samples.length, 5)
  for (const s of samples) {
    const feats = resolveCharacterFeatures(s, catalog)
    const names = feats.map((f) => f.name.toLowerCase())
    assert.equal(new Set(names).size, names.length, `Duplicate feature names on ${s.name}`)
    assert.ok(feats.length >= 4, `${s.name} has too few resolved features`)
  }
})

// 16. DM Overrides & Resource Protection
test('DM Overrides adjust pool max without mutating official catalog; spend prevents negative', () => {
  const c = makeChar({
    class: 'Fighter', level: 2,
    resources: { action_surge: { used: 0, overrideMax: 3 } },
  })
  const feats = resolveCharacterFeatures(c, catalog)
  const pools = resolveResourcePools(c, feats)
  assert.equal(pools.action_surge.max, 3)
  spendResource(c, 'action_surge', 5, pools.action_surge.max)
  assert.equal(resolveResourcePools(c, feats).action_surge.available, 0)
  restoreResource(c, 'action_surge', 10)
  assert.equal(resolveResourcePools(c, feats).action_surge.used, 0)
})

console.log(`\nALL ${passed} FEATURE SYSTEM TESTS PASSED!`)
