// Uploads Ren Harrow directly into Supabase (characters + dm_notes)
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

const ren = deepMerge(emptyCharacter(), {
  id: 'ren-harrow',
  player: '',
  name: 'Ren Harrow',
  race: 'Tsaesci',
  subrace: 'Ssarathi',
  class: 'Fighter',
  subclass: 'Battle Master',
  level: 3,
  birthsign: 'Criminal (House Fixer)',
  deity: 'None (Vareshi oath-rites)',
  ac: 19,
  speeds: { walk: 30, swim: 0, climb: 0, fly: 0 },
  abilities: { str: 8, dex: 16, con: 14, int: 10, wis: 12, cha: 15 },
  saves: { str: true, con: true },
  skills: skillSet(['deception', 'insight', 'intimidation', 'stealth']),
  hp: { current: 28, max: 28, temp: 0 },
  deathSaves: { successes: 0, failures: 0 },
  conditions: [],
  attacks: [],
  standing: 0,
  favorNote: 'No deity; observes Vareshi oath-rites and remembers the dead.',
  stress: 0,
  resolve: 6,
  features: {
    heritage: [
      f('Serpent Blood', 'Ssarathi', 'Resistance to poison damage and advantage on saving throws against being poisoned.'),
      f('Darkvision', 'Ssarathi', 'Within 60 feet, dim light appears bright and darkness appears dim (shades of gray).'),
      f("Serpent's Guile", 'Ssarathi (1/rest)', 'When a creature within 30 ft that can hear and understand you makes an Insight check contested by your Deception, give yourself advantage on your Deception check before rolling.'),
    ],
    classFeatures: [
      f('Defense', 'Fighting Style', 'While wearing armor, gain +1 AC.'),
      f('Second Wind', 'Fighter 1 (1/rest)', 'Bonus action: regain 1d10 + 3 hit points.'),
      f('Action Surge', 'Fighter 2 (1/rest)', 'On your turn, take one additional action.'),
      f('Combat Superiority', 'Battle Master 3 (4d8/rest)', 'Spend superiority dice on maneuvers; Save DC 13 (8 + 2 prof + 3 DEX). Recover all on short or long rest.'),
      f('Goading Attack', 'Maneuver', 'On weapon hit, expend 1 die and add to damage. Target makes DC 13 WIS save or has disadvantage on attacks against targets other than you until end of your next turn.'),
      f('Bait and Switch', 'Maneuver', 'Within 5 ft of a willing, non-incapacitated creature, spend 1 die and at least 5 ft of movement to swap places without provoking opportunity attacks. Roll the die; you or that creature gains that bonus to AC until start of your next turn.'),
      f('Riposte', 'Maneuver', 'When a creature misses you with a melee attack, use reaction and expend 1 die to make a melee weapon attack against it. On a hit, add the die to damage.'),
      f('Student of War', 'Battle Master 3', "Proficiency with calligrapher's supplies."),
    ],
    feats: [],
    proficiencies: {
      armor: 'All armor, shields',
      weapons: 'Simple and martial weapons',
      tools: "Thieves' tools, dice set, calligrapher's supplies",
    },
    languages: ['Tamrielic (Common)', 'Ssarathi'],
    professions: [{ id: uid(), name: 'House Fixer (Criminal)', rank: 'Contact', specialization: 'Criminal contact network, forgery & mimicry' }],
    specializations: [],
    tenets: [f('Vareshi Oath-Rites', 'Oath', 'Refuses to kill children or break a witnessed oath to someone who trusts him with their life.')],
    blessings: [],
    afflictions: [],
  },
  gear: {
    septims: 15,
    armor: [
      { id: uid(), name: 'Scale Mail', material: 'Steel', condition: 'Good', weight: 45, notes: 'Imposes disadvantage on Stealth (+1 AC from Defense style included)', charges: { current: 0, max: 0 }, attuned: false, equipped: true, acBase: 14, armorCategory: 'medium', magicBonus: 1 },
      { id: uid(), name: 'Shield (crest removed)', material: 'Wood/Iron', condition: 'Worn', weight: 6, notes: 'Doff (1 action) before firing shortbow', charges: { current: 0, max: 0 }, attuned: false, equipped: true, acBase: 2, armorCategory: 'shield', magicBonus: 0 },
    ],
    weapons: [
      { id: uid(), name: 'Katana', material: 'Akaviri Steel', condition: 'Good', weight: 3, notes: '5 ft. · Scimitar profile (finesse, light)', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d6+3', damageType: 'slashing', attackAbility: 'finesse', magicBonus: 0, proficient: true, usesAmmo: false, ammo: 'Sufficient', range: 5 },
      { id: uid(), name: 'Dagger', material: 'Steel', condition: 'Good', weight: 2, notes: '20/60 ft. · Two daggers carried', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d4+3', damageType: 'piercing', attackAbility: 'finesse', magicBonus: 0, proficient: true, usesAmmo: true, ammo: 'Sufficient', range: 20 },
      { id: uid(), name: 'Shortbow', material: 'Wood', condition: 'Good', weight: 3, notes: '80/320 ft. · Two-handed; 20 arrows', charges: { current: 0, max: 0 }, attuned: false, inCombat: true, damage: '1d6+3', damageType: 'piercing', attackAbility: 'dex', magicBonus: 0, proficient: true, usesAmmo: true, ammo: 'Sufficient', range: 80 },
    ],
    relics: [],
    backpack: [
      { id: uid(), name: "Thieves' tools", qty: 1, weight: 1, notes: '' },
      { id: uid(), name: "Calligrapher's supplies", qty: 1, weight: 5, notes: '' },
      { id: uid(), name: 'Crowbar', qty: 1, weight: 5, notes: '' },
      { id: uid(), name: 'Hooded common clothes', qty: 1, weight: 3, notes: '' },
      { id: uid(), name: 'Backpack', qty: 1, weight: 5, notes: '' },
      { id: uid(), name: 'Rations (days)', qty: 5, weight: 2, notes: '' },
      { id: uid(), name: 'Full waterskin', qty: 1, weight: 5, notes: '' },
      { id: uid(), name: 'Tinderbox and mess kit', qty: 1, weight: 2, notes: '' },
      { id: uid(), name: 'Hempen rope (50 ft.)', qty: 1, weight: 10, notes: '' },
      { id: uid(), name: 'Bone dice', qty: 1, weight: 0, notes: 'Keepsake' },
      { id: uid(), name: 'Burned seal-token', qty: 1, weight: 0, notes: 'Keepsake' },
      { id: uid(), name: "Nilo's charm", qty: 1, weight: 0, notes: 'Keepsake' },
    ],
    consumables: [],
    soulGems: [],
  },
  magic: { enabled: false, ability: 'int' },
  bio: {
    appearance: {
      age: '27',
      height: 'Medium',
      weight: '',
      eyes: '',
      hair: '',
      skin: 'Vareshi / Ssarathi',
      description: 'The Wandering Serpent · Alignment: Neutral · XP: 900 · Hit Dice: 3d10 · Passive Perception 11, Insight 13, Investigation 10.',
    },
    traits: 'Lonely, sarcastic, dependable, haunted, ruthless.',
    ideals: 'Refuses to kill children or break a witnessed oath to someone who trusts him with their life.',
    bonds: 'Keeps his word, protects his companions, and fears surviving another family.',
    flaws: '',
    allies: [{ id: uid(), name: 'Criminal Contact Network', standing: 'Contact', notes: 'Subject to local availability in Tamriel' }],
    notes: 'True name: Sareth Vasar (Male, 27, Vareshir, Varesh Empire, Akavir).\n\nOrphaned by river-blight fever, adopted at nine by Factor Orath Vasar. Former merchant-house fixer, courier and enforcer. A rival syndicate coalition and corrupt magistrate destroyed his household. Orath, Talia Korin and Nilo died. Sareth fled through Ssaravel with forged papers and adopted his present alias in Tamriel.',
  },
})

syncAllWeaponsToAttacks(ren)

const { error: charErr } = await supabase
  .from('characters')
  .upsert({ id: ren.id, owner_id: null, data: ren, updated_at: new Date().toISOString() })

if (charErr) {
  console.error('Character upload error:', charErr.message)
  process.exit(1)
}

const { error: noteErr } = await supabase
  .from('dm_notes')
  .upsert({
    character_id: ren.id,
    note: 'SEALED RECORD: True name is Sareth Vasar (Varesh Empire, Akavir). Former fixer/enforcer; household destroyed by rival syndicate coalition & corrupt magistrate (Orath, Talia Korin, Nilo died).',
    updated_at: new Date().toISOString(),
  })

if (noteErr) console.warn('Note upload warning:', noteErr.message)

console.log('Successfully uploaded Ren Harrow to Supabase!')
