// ---------------------------------------------------------------
// tools/test-spell-system.mjs
// Automated validation suite for D&D 5e (2014) spellcasting rules,
// multiclassing, preparation presets, DM overrides, hidden spells,
// and spell database integrity.
// ---------------------------------------------------------------
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { emptyCharacter } from '../src/model.js'
import {
  getCharacterSpellRules,
  evaluateSpellEligibility,
  computePreparationStats,
  canCastAsRitual,
  getAvailableCastOptions,
  validatePreset,
  transcriptionCost,
  resolveSpellCatalog,
} from '../src/spellRules.js'

const spells = JSON.parse(fs.readFileSync('public/db/spells.json', 'utf8'))
const manifest = JSON.parse(fs.readFileSync('public/db/spells_manifest.json', 'utf8'))

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log('Running Spell Database & 5e (2014) Rules Validation Suite...\n')

// 1. Database Integrity & Edition Purity
test('Database has zero duplicate IDs or normalized names', () => {
  const ids = new Set()
  const names = new Set()
  for (const s of spells) {
    assert.ok(s.id && !ids.has(s.id), `Duplicate id: ${s.id}`)
    ids.add(s.id)
    const nk = s.name.toLowerCase().trim()
    assert.ok(!names.has(nk), `Duplicate name: ${s.name}`)
    names.add(nk)
    assert.equal(s.ruleset, '5e-2014', `Non-2014 ruleset found: ${s.name}`)
    assert.ok(Array.isArray(s.esSchools) && s.esSchools.length > 0, `Missing ES school: ${s.name}`)
  }
  assert.equal(spells.length, manifest.totals.allEntries)
})

test('Official 2014 catalog includes SRD 5.1 full-text & non-SRD reference entries', () => {
  const official = spells.filter((s) => s.origin === 'official')
  assert.equal(official.length, manifest.totals.officialUnique)
  assert.ok(official.length >= 520, `Expected >= 520 official 2014 spells, got ${official.length}`)
  const fireball = official.find((s) => s.name === 'Fireball')
  assert.equal(fireball.contentStatus, 'full')
  const silvery = official.find((s) => s.name === 'Silvery Barbs')
  assert.equal(silvery.contentStatus, 'reference')
  const tinyHut = official.find((s) => s.name === 'Tiny Hut')
  assert.ok(tinyHut.altNames.includes("Leomund's Tiny Hut"))
})

test('Elder Scrolls homebrew spells are present and third-party OGL spells await DM approval', () => {
  const hb = spells.filter((s) => s.origin === 'homebrew')
  assert.ok(hb.length >= 18)
  const soulTrap = hb.find((s) => s.name === 'Soul Trap')
  assert.ok(soulTrap && soulTrap.esSchools.includes('Soul Magic'))
  const tp = spells.filter((s) => s.origin === 'third_party')
  assert.ok(tp.every((s) => s.approvalStatus === 'Pending DM Review'))
})

// 2. Wizard Spellbook, Preparation Limit, Ritual Casting & Transcription
test('Wizard (Lv 5, INT 18): prep limit = 9, spellbook ritual casting without preparing, transcription cost', () => {
  const wiz = emptyCharacter()
  wiz.class = 'Wizard'
  wiz.level = 5
  wiz.abilities.int = 18 // +4
  const rules = getCharacterSpellRules(wiz)
  assert.equal(rules.usesSpellbook, true)
  assert.equal(rules.totalPrepLimit, 9)
  assert.equal(rules.maxAvailableSpellLevel, 3)
  assert.equal(rules.recommendedSlots[1], 4)
  assert.equal(rules.recommendedSlots[2], 3)
  assert.equal(rules.recommendedSlots[3], 2)
  // Wizard can cast Detect Magic as ritual even when NOT prepared
  assert.equal(canCastAsRitual({ name: 'Detect Magic', level: 1, ritual: true, prepared: false }, rules), true)
  // Transcription cost
  const cost = transcriptionCost({ level: 3 }, false)
  assert.deepEqual(cost, { gold: 150, hours: 6 })
  const savantCost = transcriptionCost({ level: 3 }, true)
  assert.deepEqual(savantCost, { gold: 75, hours: 3 })
})

// 3. Cleric Domain Spells (Auto-Prepared, Do Not Count Against Limit)
test('Cleric (Life Domain, Lv 3, WIS 16): prep limit = 6, Bless & Cure Wounds auto-prepared & free', () => {
  const clr = emptyCharacter()
  clr.class = 'Cleric'
  clr.subclass = 'Life Domain'
  clr.level = 3
  clr.abilities.wis = 16 // +3
  clr.magic.spells = [
    { id: '1', name: 'Bless', level: 1, prepared: true, alwaysPrepared: true, origin: 'subclass' },
    { id: '2', name: 'Cure Wounds', level: 1, prepared: true, alwaysPrepared: true, origin: 'subclass' },
    { id: '3', name: 'Guiding Bolt', level: 1, prepared: true, origin: 'class' },
  ]
  const rules = getCharacterSpellRules(clr)
  assert.equal(rules.preparesFromFullList, true)
  assert.equal(rules.totalPrepLimit, 6)
  assert.ok(rules.autoPreparedNames.has('bless'))
  assert.ok(rules.autoPreparedNames.has('spiritual weapon'))
  const prep = computePreparationStats(clr, rules)
  assert.equal(prep.autoPreparedCount, 2)
  assert.equal(prep.preparedCount, 1)
  assert.equal(prep.remaining, 5)
})

// 4. Bard Known Spells & Magical Secrets
test('Bard (College of Lore, Lv 6): known caster only, 2 Magical Secrets, ritual casting', () => {
  const brd = emptyCharacter()
  brd.class = 'Bard'
  brd.subclass = 'College of Lore'
  brd.level = 6
  brd.abilities.cha = 16
  const rules = getCharacterSpellRules(brd)
  assert.equal(rules.isKnownCasterOnly, true)
  assert.equal(rules.usesPreparation, false)
  assert.equal(rules.primary.magicalSecrets, 2)
  assert.equal(rules.canRitualFromPreparedOrKnown, true)
  // Can learn Fireball via Magical Secrets
  const fireball = spells.find((s) => s.name === 'Fireball')
  assert.equal(evaluateSpellEligibility(brd, fireball, rules).eligible, true)
})

// 5. Paladin & Ranger (Half Casters) + Artificer
test('Paladin (Lv 5, CHA 14): prep limit = 4, Oath of Vengeance auto-prepared', () => {
  const pal = emptyCharacter()
  pal.class = 'Paladin'
  pal.subclass = 'Oath of Vengeance'
  pal.level = 5
  pal.abilities.cha = 14 // +2
  const rules = getCharacterSpellRules(pal)
  assert.equal(rules.totalPrepLimit, 4) // floor(5/2) + 2
  assert.equal(rules.maxAvailableSpellLevel, 2)
  assert.ok(rules.autoPreparedNames.has('misty step'))
})

test('Ranger (Lv 5): known caster, max spell level 2', () => {
  const rng = emptyCharacter()
  rng.class = 'Ranger'
  rng.level = 5
  const rules = getCharacterSpellRules(rng)
  assert.equal(rules.isKnownCasterOnly, true)
  assert.equal(rules.totalKnownLimit, 4)
  assert.equal(rules.maxAvailableSpellLevel, 2)
})

test('Artificer (Lv 3, INT 16): starts at Lv 1, prep limit = 4, 3 first-level slots', () => {
  const art = emptyCharacter()
  art.class = 'Artificer'
  art.level = 3
  art.abilities.int = 16 // +3
  const rules = getCharacterSpellRules(art)
  assert.equal(rules.preparesFromFullList, true)
  assert.equal(rules.totalPrepLimit, 4) // floor(3/2) + 3
  assert.equal(rules.recommendedSlots[1], 3) // ceil(3/2) = 2 -> 3 slots
})

// 6. Warlock Pact Magic, Expanded Spell List & Mystic Arcanum
test('Warlock (Fiend, Lv 11): 3 Lv 5 Pact slots, Mystic Arcanum Lv 6, Fireball on Expanded List', () => {
  const wlk = emptyCharacter()
  wlk.class = 'Warlock'
  wlk.subclass = 'The Fiend'
  wlk.level = 11
  const rules = getCharacterSpellRules(wlk)
  assert.equal(rules.hasPactMagic, true)
  assert.deepEqual(rules.recommendedPact, { max: 3, level: 5 })
  assert.deepEqual(rules.primary.mysticArcanumLevels, [6])
  const fireball = spells.find((s) => s.name === 'Fireball')
  const elig = evaluateSpellEligibility(wlk, fireball, rules)
  assert.equal(elig.eligible, true)
  assert.equal(elig.autoPrepared, undefined) // Expanded list is NOT auto-prepared
})

// 7. Eldritch Knight & Arcane Trickster School Restrictions
test('Eldritch Knight (Lv 3): flags non-Abjuration/Evocation spells cleanly', () => {
  const ek = emptyCharacter()
  ek.class = 'Fighter'
  ek.subclass = 'Eldritch Knight'
  ek.level = 3
  const rules = getCharacterSpellRules(ek)
  assert.equal(rules.maxAvailableSpellLevel, 1)
  const shield = spells.find((s) => s.name === 'Shield')
  const charm = spells.find((s) => s.name === 'Charm Person')
  assert.equal(evaluateSpellEligibility(ek, shield, rules).restrictedSchool, undefined)
  assert.equal(evaluateSpellEligibility(ek, charm, rules).restrictedSchool, true)
})

test('Arcane Trickster (Lv 3): flags non-Enchantment/Illusion spells cleanly', () => {
  const at = emptyCharacter()
  at.class = 'Rogue'
  at.subclass = 'Arcane Trickster'
  at.level = 3
  const rules = getCharacterSpellRules(at)
  const disguise = spells.find((s) => s.name === 'Disguise Self')
  const burning = spells.find((s) => s.name === 'Burning Hands')
  assert.equal(evaluateSpellEligibility(at, disguise, rules).restrictedSchool, undefined)
  assert.equal(evaluateSpellEligibility(at, burning, rules).restrictedSchool, true)
})

// 8. Multiclassing (2014 PHB p. 164–165)
test('Multiclass Wizard 3 / Cleric 3: gets 3rd-level slots, but max learnable/preparable spell level stays 2nd', () => {
  const mc = emptyCharacter()
  mc.level = 6
  mc.abilities.int = 16
  mc.abilities.wis = 16
  mc.magic.multiclass = [
    { class: 'Wizard', subclass: '', level: 3 },
    { class: 'Cleric', subclass: '', level: 3 },
  ]
  const rules = getCharacterSpellRules(mc)
  assert.equal(rules.isMulticlass, true)
  assert.equal(rules.recommendedSlots[3], 3) // 6th-level multiclass caster has 3rd-level slots!
  assert.equal(rules.maxAvailableSpellLevel, 2) // Cannot learn/prepare 3rd-level spells!
  const fireball = spells.find((s) => s.name === 'Fireball')
  const elig = evaluateSpellEligibility(mc, fireball, rules)
  assert.equal(elig.eligible, false)
  assert.match(elig.reason, /up to Lv 2/)
})

// 9. Upcasting & Pact Magic Cast Options
test('Casting options include base slot, upcast slots, Pact slot, and Ritual when eligible', () => {
  const c = emptyCharacter()
  c.class = 'Wizard'
  c.level = 5
  c.magic.slots[1] = { max: 4, used: 1 }
  c.magic.slots[2] = { max: 3, used: 0 }
  c.magic.pact = { max: 2, used: 0, level: 2 }
  const rules = getCharacterSpellRules(c)
  const opts = getAvailableCastOptions(c, { name: 'Detect Magic', level: 1, ritual: true }, rules)
  assert.ok(opts.some((o) => o.kind === 'ritual' && o.free))
  assert.ok(opts.some((o) => o.kind === 'slot' && o.level === 1 && !o.upcast))
  assert.ok(opts.some((o) => o.kind === 'slot' && o.level === 2 && o.upcast))
  assert.ok(opts.some((o) => o.kind === 'pact' && o.level === 2))
})

// 10. Preparation Preset Validation
test('Preparation Preset enforces preparation limit and reports invalid spells with reasons', () => {
  const wiz = emptyCharacter()
  wiz.class = 'Wizard'
  wiz.level = 1
  wiz.abilities.int = 12 // +1 -> limit = 2
  wiz.magic.spells = [
    { id: 'a', name: 'Shield', level: 1, school: 'Abjuration', classes: ['Wizard'] },
    { id: 'b', name: 'Magic Missile', level: 1, school: 'Evocation', classes: ['Wizard'] },
    { id: 'c', name: 'Mage Armor', level: 1, school: 'Abjuration', classes: ['Wizard'] },
  ]
  const rules = getCharacterSpellRules(wiz)
  const res = validatePreset(wiz, { name: 'Combat', spellNames: ['Shield', 'Magic Missile', 'Mage Armor', 'Fireball'] }, spells, rules)
  assert.equal(res.valid.length, 2)
  assert.equal(res.invalid.length, 2) // Mage Armor (over limit) + Fireball (not in spellbook)
})

// 11. DM Overrides, Hidden Secret Spells & Restricted Spells
test('Hidden secret spells are completely stripped from player catalog but visible to DM', () => {
  const custom = [{ id: 'spell_custom_secret', name: 'Forbidden Thu\'um', level: 5, school: 'Evocation', origin: 'homebrew', approvalStatus: 'Approved', hidden: true }]
  const overrides = { srd2014_fireball: { dmRestricted: true, approvalStatus: 'Restricted', _targetSpellId: 'srd2014_fireball' } }

  const playerView = resolveSpellCatalog(spells.slice(0, 100), { customSpells: custom, overrides, isDm: false })
  const dmView = resolveSpellCatalog(spells.slice(0, 100), { customSpells: custom, overrides, isDm: true })

  assert.equal(playerView.some((s) => s.id === 'spell_custom_secret'), false)
  assert.equal(dmView.some((s) => s.id === 'spell_custom_secret'), true)

  const restrictedFb = playerView.find((s) => s.id === 'srd2014_fireball')
  if (restrictedFb) {
    const wiz = emptyCharacter()
    wiz.class = 'Wizard'
    wiz.level = 5
    const elig = evaluateSpellEligibility(wiz, restrictedFb)
    assert.equal(elig.eligible, false)
    assert.match(elig.reason, /Restricted by the Dungeon Master/)
  }
})

console.log(`\nALL ${passed} SPELL SYSTEM TESTS PASSED!`)
