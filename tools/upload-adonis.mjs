// Uploads Adonis directly into Supabase (characters + dm_notes)
import { createClient } from '@supabase/supabase-js'
import { emptyCharacter, deepMerge, uid, SKILLS, syncAllWeaponsToAttacks } from '../src/model.js'

const supabase = createClient(
  'https://rambhzsckwoevjsgmwxr.supabase.co',
  'sb_publishable_W1LAgaQdjDGxwoE0dyB8zg_hHHsD18L'
)

const f = (name, source, desc) => ({ id: uid(), name, source, desc })
const sp = (name, level, school, castTime, range, duration, components, desc) => ({
  id: uid(), name, level, school, castTime, range, duration, components, prepared: true, desc,
})
const skillSet = (prof = [], exp = []) => {
  const s = {}
  SKILLS.forEach((k) => (s[k.key] = exp.includes(k.key) ? 2 : prof.includes(k.key) ? 1 : 0))
  return s
}

const adonis = deepMerge(emptyCharacter(), {
  id: 'adonis',
  player: '',
  name: 'Adonis',
  race: 'Imperial',
  subrace: 'Battle-skald',
  class: 'Bard',
  subclass: 'College of Swords',
  level: 3,
  birthsign: 'Forge-Raised Road Escort',
  deity: 'None',
  ac: 15,
  speeds: { walk: 30, swim: 0, climb: 0, fly: 0 },
  abilities: { str: 14, dex: 14, con: 13, int: 8, wis: 10, cha: 16 },
  saves: { dex: true, cha: true },
  skills: skillSet(['athletics', 'insight', 'perception', 'persuasion', 'survival'], ['intimidation', 'performance']),
  hp: { current: 21, max: 21, temp: 0 },
  deathSaves: { successes: 0, failures: 0 },
  conditions: [],
  attacks: [],
  standing: 0,
  favorNote: 'No faction or patron deity.',
  stress: 0,
  resolve: 6,
  features: {
    heritage: [
      f('Voice of the Emperor', 'Imperial (1/long rest)', 'Action: humanoid within 30 ft who hears and understands you must make a WIS DC 13 save or be charmed for 1 minute. Ends if you or allies damage it.'),
      f('Imperial Education', 'Imperial', 'Proficiency in Insight and Persuasion.'),
    ],
    classFeatures: [
      f('Bardic Inspiration', 'Bard 1 (3/long rest, d6)', 'Bonus action: grant an ally within 60 ft who hears you a d6 for one ability check, attack, or save within 10 minutes.'),
      f('Jack of All Trades', 'Bard 2', '+1 to ability checks not already including proficiency (including initiative).'),
      f('Song of Rest (d6)', 'Bard 2', 'During a short rest, creatures who hear the song and spend Hit Dice to heal gain an extra 1d6 HP.'),
      f('Dueling', 'College of Swords 3', '+2 weapon damage when wielding one melee weapon in one hand and no other weapon.'),
      f('Blade Flourish', 'College of Swords 3', 'Attack action adds 10 ft speed for the turn. On a hit, spend 1 Inspiration die for one flourish per turn: Defensive (+d6 dmg & AC), Slashing (+d6 dmg to target & chosen creatures within 5 ft), or Mobile (+d6 dmg, push 5 ft + roll, optional reaction move).'),
      f('Spellcasting Focus & Rituals', 'Bard / Swords', 'Horn, drum, or proficient melee weapon; free hand needed for somatic-only spells. Can ritual cast known spells with ritual tag.'),
    ],
    feats: [],
    proficiencies: {
      armor: 'Light, medium (no shields)',
      weapons: 'Simple weapons, hand crossbows, longswords, rapiers, shortswords, scimitars',
      tools: "Smith's tools, navigator's tools; horn, drum, flute",
    },
    languages: ['Tamrielic (Common)', 'Dunmeris'],
    professions: [
      { id: uid(), name: 'Forge-Raised Road Escort', rank: 'Independent', specialization: 'Wanderer: recall geography; forage for self and five others when available' },
    ],
    specializations: [],
    tenets: [],
    blessings: [],
    afflictions: [],
  },
  gear: {
    septims: 4,
    armor: [
      { id: uid(), name: 'Chain Shirt', material: 'Steel', condition: 'Good', weight: 20, notes: '13 + DEX (max 2). No Stealth disadvantage.', charges: { current: 0, max: 0 }, attuned: false, equipped: true, acBase: 13, armorCategory: 'medium', magicBonus: 0 },
    ],
    weapons: [
      { id: uid(), name: 'Rapier', material: 'Steel', condition: 'Good', weight: 2, notes: 'Melee 5 ft · +2 Dueling damage included (one weapon at a time)', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d8+4', damageType: 'piercing', attackAbility: 'finesse', magicBonus: 0, proficient: true, usesAmmo: false, ammo: 'Sufficient', range: 5 },
      { id: uid(), name: 'Handaxe', material: 'Steel', condition: 'Good', weight: 2, notes: 'Melee 5 ft or thrown 20/60 ft · +2 Dueling bonus while wielded in one hand', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d6+4', damageType: 'slashing', attackAbility: 'str', magicBonus: 0, proficient: true, usesAmmo: true, ammo: 'Sufficient', range: 20 },
    ],
    relics: [],
    backpack: [
      { id: uid(), name: "Smith's tools", qty: 1, weight: 8, notes: '' },
      { id: uid(), name: 'Horn', qty: 1, weight: 2, notes: 'Spellcasting focus' },
      { id: uid(), name: 'Drum', qty: 1, weight: 3, notes: 'Spellcasting focus' },
      { id: uid(), name: "Explorer's pack", qty: 1, weight: 20, notes: '' },
      { id: uid(), name: "Traveler's clothes", qty: 1, weight: 4, notes: '' },
    ],
    consumables: [],
    soulGems: [],
  },
  magic: {
    enabled: null, // auto-enabled because class is Bard
    ability: 'cha',
    slots: {
      1: { max: 4, used: 0 },
      2: { max: 2, used: 0 },
    },
    spells: [
      sp('Vicious Mockery', 0, 'Enchantment', '1 action', '60 ft', 'Instantaneous', 'V', 'WIS save (DC 13) or 1d4 psychic damage and disadvantage on next attack before end of its next turn.'),
      sp('Minor Illusion', 0, 'Illusion', '1 action', '30 ft', '1 minute', 'S, M', 'Create a sound or small image; no concentration.'),
      sp('Healing Word', 1, 'Evocation', '1 bonus action', '60 ft', 'Instantaneous', 'V', 'Restore 1d4+3 HP to a visible creature (not undead or construct).'),
      sp('Thunderwave', 1, 'Evocation', '1 action', 'Self (15-ft cube)', 'Instantaneous', 'V, S', 'CON save (DC 13): 2d8 thunder and push 10 ft on failure; half damage and no push on success.'),
      sp('Dissonant Whispers', 1, 'Enchantment', '1 action', '60 ft', 'Instantaneous', 'V', 'WIS save (DC 13): 3d6 psychic; failed save forces immediate reaction movement away if available; half damage on success.'),
      sp('Heroism', 1, 'Enchantment', '1 action', 'Touch', 'Concentration, 1 min', 'V, S', 'Willing creature immune to frightened; gains 3 temporary HP at the start of each turn.'),
      sp('Shatter', 2, 'Evocation', '1 action', '60 ft', 'Instantaneous', 'V, S, M', 'CON save (DC 13): 10-ft-radius sphere; 3d8 thunder, half on success; inorganic creatures have disadvantage.'),
      sp('Enhance Ability', 2, 'Transmutation', '1 action', 'Touch', 'Concentration, 1 hr', 'V, S, M', 'Choose an ability; advantage on its checks, plus some ability-specific benefits.'),
    ],
  },
  bio: {
    appearance: {
      age: '27',
      height: 'Medium',
      weight: '',
      eyes: '',
      hair: '',
      skin: 'Imperial',
      description: 'Born 4E 224; raised in Windhelm\'s Gray Quarter; independent escort based in Solitude. Hit Dice 3d8 · Passive Perception 12 · XP 900.',
    },
    traits: 'Intense, scarred, honest, relentless, untamed. Outwardly intimidating, inwardly grieving; drawn to the stillness underneath the violence of his war-songs.',
    ideals: 'Freedom and sworn loyalty; Kael Arano\'s teaching that life is more than survival. Rejects crowns and Daedric bargains.',
    bonds: 'Kael Arano (deceased adoptive father & mentor). Garrick (alive, Solitude dockside fixer). Rio (alive, estranged childhood friend turned to cruelty and crime).',
    flaws: 'Equates strength with worth; risks his life to avoid becoming forgotten.',
    allies: [
      { id: uid(), name: 'Garrick', standing: 'Dockside Fixer', notes: 'Solitude dockside fixer who arranges escort work' },
      { id: uid(), name: 'Rio (Estranged)', standing: 'Complicated', notes: 'Childhood friend who turned to cruelty and crime' },
    ],
    notes: 'Imperial war orphan, found in Skyrim during the Second Great War. Raised in Windhelm by Kael Arano (former House Redoran warrior turned weaponsmith), who died when Adonis was twelve; his bardic magic awakened at fifteen.\n\nOther skills include Jack of All Trades (+1; Initiative +3).',
  },
})

syncAllWeaponsToAttacks(adonis)

const { error: charErr } = await supabase
  .from('characters')
  .upsert({ id: adonis.id, owner_id: null, data: adonis, updated_at: new Date().toISOString() })

if (charErr) {
  console.error('Character upload error:', charErr.message)
  process.exit(1)
}

const { error: noteErr } = await supabase
  .from('dm_notes')
  .upsert({
    character_id: adonis.id,
    note: 'PRIVATE DM NOTE: His biological parents, abandonment, and the strange ancient resonance in his voice remain unresolved. No Dragonborn status, Thu\'um, special bloodline, or additional starting powers are assumed. Preserve these mysteries for the DM.',
    updated_at: new Date().toISOString(),
  })

if (noteErr) console.warn('Note upload warning:', noteErr.message)

console.log('Successfully uploaded Adonis to Supabase!')
