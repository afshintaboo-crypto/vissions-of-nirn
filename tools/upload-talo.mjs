// Uploads Talo Swaybough directly into Supabase (characters + dm_notes)
import { createClient } from '@supabase/supabase-js'
import { emptyCharacter, deepMerge, uid, SKILLS, syncAllWeaponsToAttacks } from '../src/model.js'

const supabase = createClient(
  'https://rambhzsckwoevjsgmwxr.supabase.co',
  'sb_publishable_W1LAgaQdjDGxwoE0dyB8zg_hHHsD18L'
)

const f = (name, source, desc) => ({ id: uid(), name, source, desc })
const skillSet = (prof = []) => {
  const s = {}
  SKILLS.forEach((k) => (s[k.key] = prof.includes(k.key) ? 1 : 0))
  return s
}

const talo = deepMerge(emptyCharacter(), {
  id: 'talo-swaybough',
  player: '',
  name: 'Talo Swaybough',
  race: 'Tang Mo',
  subrace: 'Vanarai',
  class: 'Monk',
  subclass: 'Way of the Drunken Master',
  level: 3,
  birthsign: 'The Steed (flavor) · Sailor',
  deity: 'None',
  ac: 15,
  speeds: { walk: 40, swim: 0, climb: 40, fly: 0 },
  abilities: { str: 8, dex: 17, con: 14, int: 10, wis: 15, cha: 10 },
  saves: { str: true, dex: true },
  skills: skillSet(['acrobatics', 'insight', 'perception', 'performance', 'persuasion', 'stealth']),
  hp: { current: 24, max: 24, temp: 0 },
  deathSaves: { successes: 0, failures: 0 },
  conditions: [],
  attacks: [],
  standing: 0,
  favorNote: '',
  stress: 0,
  resolve: 6,
  features: {
    heritage: [
      f('Canopy Climber & Branch Runner', 'Vanarai', 'Base climb speed 30 ft. (+10 ft from Unarmored Movement = 40 ft.). Proficiency in Acrobatics.'),
      f('Agile Descent', 'Vanarai', 'When falling and not incapacitated, use your reaction to reduce falling damage by 10.'),
    ],
    classFeatures: [
      f('Unarmored Defense & Movement', 'Monk 1–2', 'Without armor or shield: AC = 10 + DEX + WIS (15); +10 ft. to walking and climbing speed.'),
      f('Martial Arts', 'Monk 1', 'Use DEX for monk weapons & unarmed strikes; martial arts die 1d4; bonus action unarmed strike after Attack action.'),
      f('Ki (3 Points · Save DC 12)', 'Monk 2', 'Regain all Ki on short/long rest (30 min meditation). Flurry of Blows (1 ki: 2 unarmed strikes as bonus action), Patient Defense (1 ki: Dodge as bonus action), Step of the Wind (1 ki: Dash/Disengage as bonus action, double jump distance).'),
      f('Deflect Missiles', 'Monk 3', 'Reaction when hit by ranged weapon attack: reduce damage by 1d10+6. If reduced to 0, catch missile and spend 1 ki to throw it back (20/60 ft.).'),
      f('Drunken Technique', 'Drunken Master 3', 'Bonus proficiencies: Performance and brewer\'s supplies. When using Flurry of Blows, gain Disengage and +10 ft. walking speed until end of turn.'),
      f('Swaying Bough (2/long rest)', 'Personal Feature', 'Unexpected Step: reaction when missed in melee to move up to 10 ft. without opportunity attacks. Watchful Fool: reaction when an enemy attacks an ally within 5 ft. to impose disadvantage. Competes with Agile Descent and Deflect Missiles.'),
      f('Recall-Knot (Stage 1 of 6)', 'Weight of Shame', 'No mechanical bonus yet. Later milestones: Truth, Fellowship, Sacrifice, Freedom, Open Bough.'),
    ],
    feats: [],
    proficiencies: {
      armor: 'None',
      weapons: 'Simple weapons, shortswords',
      tools: "Flute (monk), brewer's supplies (subclass), navigator's tools & water vehicles (Sailor)",
    },
    languages: ['Tamrielic (Common)', 'Vanarai tongue'],
    professions: [
      { id: uid(), name: 'Cloudbranch Brewer', rank: 'Provisional', specialization: 'Cloud-Spin recipe: 2 hrs light rest, 5 gp/dose, DC 12 WIS (+4), max 2 doses/long rest' },
      { id: uid(), name: 'Sailor (Cloudbranch Wanderer)', rank: 'Crew', specialization: "Ship's Passage (subject to availability, crew service expected)" },
    ],
    specializations: [],
    tenets: [],
    blessings: [],
    afflictions: [],
  },
  gear: {
    septims: 10,
    armor: [],
    weapons: [
      { id: uid(), name: 'Quarterstaff', material: 'Wood', condition: 'Good', weight: 4, notes: '1d8+3 bludgeoning two-handed or 1d6+3 one-handed (Monk weapon, DEX)', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d8+3', damageType: 'bludgeoning', attackAbility: 'dex', magicBonus: 0, proficient: true, usesAmmo: false, ammo: 'Sufficient', range: 5 },
      { id: uid(), name: 'Unarmed Strike', material: 'Martial Arts', condition: 'Pristine', weight: 0, notes: '1d4+3 bludgeoning · Bonus action via Martial Arts or 2× via Flurry of Blows', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d4+3', damageType: 'bludgeoning', attackAbility: 'dex', magicBonus: 0, proficient: true, usesAmmo: false, ammo: 'Sufficient', range: 5 },
      { id: uid(), name: 'Dart', material: 'Steel', condition: 'Good', weight: 0.25, notes: '20/60 ft. · 10 darts carried', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d4+3', damageType: 'piercing', attackAbility: 'dex', magicBonus: 0, proficient: true, usesAmmo: true, ammo: 'Sufficient', range: 20 },
    ],
    relics: [],
    backpack: [
      { id: uid(), name: "Explorer's Pack", qty: 1, weight: 20, notes: 'Backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days rations, waterskin, 50 ft. hemp rope' },
      { id: uid(), name: 'Belaying pin', qty: 1, weight: 2, notes: 'Club stats if used as weapon (DM approval)' },
      { id: uid(), name: 'Common clothes', qty: 1, weight: 3, notes: '' },
      { id: uid(), name: 'Silk rope (50 ft.)', qty: 1, weight: 5, notes: 'From Sailor background' },
      { id: uid(), name: 'Lucky shell', qty: 1, weight: 0, notes: 'Keepsake' },
      { id: uid(), name: 'Flute', qty: 1, weight: 1, notes: 'DM gift' },
      { id: uid(), name: "Brewer's supplies", qty: 1, weight: 9, notes: 'DM gift' },
      { id: uid(), name: "Navigator's tools", qty: 1, weight: 2, notes: 'DM gift' },
      { id: uid(), name: 'Travel journal, ink & quill', qty: 1, weight: 1, notes: 'DM gift' },
      { id: uid(), name: 'Recall-Knot', qty: 1, weight: 0, notes: 'Personal item (Stage 1 of 6: Weight of Shame)' },
      { id: uid(), name: "Veno's notebook", qty: 1, weight: 0.5, notes: 'Sensitive route sketches' },
    ],
    consumables: [
      { id: uid(), name: 'Cloud-Spin', qty: 2, weight: 0.5, notes: 'Bonus action: within 1 hr add +1d4 to one Acrobatics check after rolling, before outcome (1/creature/long rest; expires in 7 days)' },
    ],
    soulGems: [],
  },
  magic: { enabled: false, ability: 'wis' },
  bio: {
    appearance: {
      age: '23',
      height: 'Medium',
      weight: '',
      eyes: '',
      hair: '',
      skin: 'Vanarai (Tang Mo)',
      description: 'Cloudbranch Wanderer · Chaotic Good · 900 XP · Hit Dice 3d8 · Passive Perception 14, Insight 14, Investigation 10.',
    },
    traits: 'Playful, observant, restless, loyal, unpredictable.',
    ideals: 'Freedom and witnessed oaths.',
    bonds: 'Suri, family, Veno and homeland.',
    flaws: 'Jokes and bravado conceal guilt; drinks heavily.',
    allies: [{ id: uid(), name: 'Suri & Veno', standing: 'Bond', notes: "Carries Veno's notebook with sensitive route sketches" }],
    notes: 'Goal: return truthful chronicles and perform honorable deed. No formal diplomatic privileges.',
  },
})

syncAllWeaponsToAttacks(talo)

const { error: charErr } = await supabase
  .from('characters')
  .upsert({ id: talo.id, owner_id: null, data: talo, updated_at: new Date().toISOString() })

if (charErr) {
  console.error('Character upload error:', charErr.message)
  process.exit(1)
}

const { error: noteErr } = await supabase
  .from('dm_notes')
  .upsert({
    character_id: talo.id,
    note: 'RECALL-KNOT (Stage 1 of 6 - Weight of Shame): Milestones are Truth, Fellowship, Sacrifice, Freedom, Open Bough. Council alone resolves final knot (narrative, not automatic levels). Final reward proposed: 1/long rest reroll failed check/save. Carries Veno\'s notebook (sensitive route sketches). Homebrew (Swaying Bough, Cloudbranch Brewer) is provisional; no automatic alcohol immunity.',
    updated_at: new Date().toISOString(),
  })

if (noteErr) console.warn('Note upload warning:', noteErr.message)

console.log('Successfully uploaded Talo Swaybough to Supabase!')
