// Uploads Nyra directly into Supabase (profiles + characters + dm_notes)
// Assigned to Maral (player-maral). Keeps DM-only secrets (Vaermina, Section 11)
// strictly inside dm_notes so they are never exposed to the player.
import { createClient } from '@supabase/supabase-js'
import { emptyCharacter, deepMerge, uid, SKILLS, syncAllWeaponsToAttacks } from '../src/model.js'

const supabase = createClient(
  'https://rambhzsckwoevjsgmwxr.supabase.co',
  'sb_publishable_W1LAgaQdjDGxwoE0dyB8zg_hHHsD18L'
)

const f = (name, source, desc) => ({ id: uid(), name, source, desc })
const sp = (name, level, school, castTime, range, duration, components, desc, extra = {}) => ({
  id: uid(),
  spellId: '',
  name,
  level,
  school,
  esSchools: extra.esSchools || [],
  castTime,
  range,
  duration,
  components,
  concentration: !!extra.concentration,
  ritual: !!extra.ritual,
  damage: extra.damage || '',
  damageTypes: extra.damageTypes || [],
  save: extra.save || '',
  attackType: extra.attackType || '',
  prepared: true,
  alwaysPrepared: !!extra.alwaysPrepared,
  favorite: !!extra.favorite,
  origin: extra.origin || 'class',
  source: extra.source || "Player's Handbook (2014)",
  personalNotes: extra.personalNotes || '',
  desc,
  higherLevel: extra.higherLevel || '',
})

const skillSet = (prof = [], exp = []) => {
  const s = {}
  SKILLS.forEach((k) => (s[k.key] = exp.includes(k.key) ? 2 : prof.includes(k.key) ? 1 : 0))
  return s
}

const nyra = deepMerge(emptyCharacter(), {
  id: 'nyra',
  player: 'Maral',
  name: 'Nyra',
  race: 'Tiefling',
  subrace: 'Morthal (Hjaalmarch)',
  class: 'Warlock',
  subclass: 'The Eye Behind the Dream · Pact of the Chain',
  level: 3,
  birthsign: 'Forbidden Scholar',
  deity: 'None (Non-worshipper)',
  ac: 13,
  speeds: { walk: 30, swim: 0, climb: 0, fly: 0 },
  abilities: { str: 8, dex: 14, con: 12, int: 14, wis: 10, cha: 17 },
  saves: { wis: true, cha: true },
  // Class: Arcana, Investigation; Background: Insight, Stealth; Beguiling Influence: Deception, Persuasion
  skills: skillSet(['arcana', 'deception', 'insight', 'investigation', 'persuasion', 'stealth']),
  hp: { current: 21, max: 21, temp: 0 },
  deathSaves: { successes: 0, failures: 0 },
  conditions: [],
  attacks: [
    {
      id: uid(),
      name: 'Eldritch Blast (Agonizing)',
      bonus: 5,
      damage: '1d10+3',
      type: 'force',
      usesAmmo: false,
      ammo: 'Sufficient',
      notes: '120 ft · 1 beam · CHA (+3) added via Agonizing Blast',
    },
  ],
  standing: 0,
  favorNote: 'Non-worshipper; regards her pact as an exchange for forbidden truth, not devotion.',
  stress: 0,
  resolve: 6,
  features: {
    heritage: [
      f('Darkvision (60 ft.)', 'Tiefling', 'See in dim light within 60 ft. as bright light, and in darkness as dim light (shades of gray).'),
      f('Hellish Resistance', 'Tiefling', 'Resistance to fire damage.'),
      f('Infernal Legacy', 'Tiefling (CHA)', 'Know Thaumaturgy cantrip. At Lv 3: cast Hellish Rebuke as a 2nd-level spell once per long rest. At Lv 5: cast Darkness once per long rest.'),
    ],
    classFeatures: [
      f('Pact Magic', 'Warlock 3 (CHA · DC 13 · Atk +5)', 'Two 2nd-level Pact Magic spell slots, recovered on a short or long rest. Two Warlock cantrips and four known Warlock spells.'),
      f('Eldritch Invocation: Agonizing Blast', 'Warlock 2', 'Add your Charisma modifier (+3) to the damage dealt on a hit with Eldritch Blast.'),
      f('Eldritch Invocation: Beguiling Influence', 'Warlock 2', 'Gain proficiency in the Deception and Persuasion skills.'),
      f('Pact of the Chain — Morrow', 'Warlock 3', 'Supernatural black raven familiar (AC 12, 1 HP, 10 ft. walk / 50 ft. fly, Perception +3 / Passive 13, Beak +4 for 1 piercing, Mimicry DC 10 Insight). Telepathy 100 ft.; action to see/hear through Morrow; deliver touch spells within 100 ft.; forgo one attack to let Morrow attack via reaction.'),
      f('Dream Shards (2 / Long Rest)', 'The Eye Behind the Dream (Warlock 1)', 'Separate metaphysical resource (2 shards at Warlock Lv 1–4; scales with Warlock level: 3 at Lv 5, 4 at Lv 9, 5 at Lv 13, 6 at Lv 17). All expended shards recover after a long rest. Patron save DC = Warlock Spell Save DC (13).'),
      f('Whispers Beyond the Veil — Silent Whispers', 'The Eye Behind the Dream 1 (Passive · 30 ft.)', 'Communicate telepathically with a creature you can see within 30 ft. that understands at least one language (one-way; does not read thoughts).'),
      f('Whispers Beyond the Veil — Echo of the Mind', 'The Eye Behind the Dream 1 (Action · 1 Dream Shard · 30 ft. · WIS DC 13)', 'On a failed save, learn a visible creature\'s strongest current emotion, immediate conscious preoccupation, and a brief associated mental or sensory impression. On a success, it senses an attempted intrusion.'),
      f('Whispers Beyond the Veil — Seed of Nightmares', 'The Eye Behind the Dream 1 (Bonus Action · 1 Dream Shard · 30 ft. · WIS DC 13)', 'On a failed save, a visible creature within 30 ft. is frightened of you until the end of your next turn.'),
      f("The Raven's Eye — Conduit of Whispers", 'The Eye Behind the Dream 3 (Passive · Morrow within 100 ft.)', 'Channel Silent Whispers, Echo of the Mind, and Seed of Nightmares through Morrow. Target must be visible to Morrow and within normal range from him; uses Nyra\'s normal action and Dream Shards.'),
      f('Patron Expanded Spell List', 'The Eye Behind the Dream', 'Available to learn (not auto-known): Lv 1 Sleep, Dissonant Whispers · Lv 2 Detect Thoughts, Phantasmal Force · Lv 3 Clairvoyance, Sending · Lv 4 Phantasmal Killer, Greater Invisibility · Lv 5 Modify Memory, Dominate Person.'),
    ],
    feats: [],
    proficiencies: {
      armor: 'Light armor',
      weapons: 'Simple weapons',
      tools: 'None',
    },
    languages: ['Common (Tamrielic)', 'Infernal', 'Altmeris', 'Dunmeris'],
    professions: [
      {
        id: uid(),
        name: 'Forbidden Scholar (Custom Sage)',
        rank: 'Independent Occult Researcher',
        specialization: 'Researcher: when you do not know a piece of lore, you can often identify where or from whom it could be learned.',
      },
    ],
    specializations: [],
    tenets: [],
    blessings: [],
    afflictions: [],
  },
  gear: {
    septims: 10,
    armor: [
      {
        id: uid(),
        name: 'Leather Armor',
        material: 'Leather',
        condition: 'Good',
        weight: 10,
        notes: 'AC 11 + DEX (+2) = 13',
        charges: { current: 0, max: 0 },
        attuned: false,
        equipped: true,
        acBase: 11,
        armorCategory: 'light',
        magicBonus: 0,
      },
    ],
    weapons: [
      {
        id: uid(),
        name: 'Light Crossbow',
        material: 'Wood & Steel',
        condition: 'Good',
        weight: 5,
        notes: 'Range 80/320 ft. · 20 bolts carried',
        charges: { current: 0, max: 0 },
        attuned: false,
        inCombat: true,
        damage: '1d8+2',
        damageType: 'piercing',
        attackAbility: 'dex',
        magicBonus: 0,
        proficient: true,
        usesAmmo: true,
        ammo: 'Sufficient',
        range: 80,
      },
      {
        id: uid(),
        name: 'Dagger',
        material: 'Steel',
        condition: 'Good',
        weight: 1,
        notes: 'Melee 5 ft. · Thrown 20/60 ft. · 2 daggers carried',
        charges: { current: 0, max: 0 },
        attuned: false,
        inCombat: true,
        damage: '1d4+2',
        damageType: 'piercing',
        attackAbility: 'finesse',
        magicBonus: 0,
        proficient: true,
        usesAmmo: false,
        ammo: 'Sufficient',
        range: 20,
      },
    ],
    relics: [
      {
        id: uid(),
        name: 'Arcane Focus',
        material: 'Occult Focus',
        condition: 'Good',
        weight: 1,
        notes: 'Warlock spellcasting focus',
        charges: { current: 0, max: 0 },
        attuned: false,
      },
    ],
    backpack: [
      { id: uid(), name: 'Crossbow Bolts', qty: 20, weight: 0.075, notes: 'For light crossbow' },
      { id: uid(), name: 'Second Dagger', qty: 1, weight: 1, notes: 'Spare dagger' },
      { id: uid(), name: "Scholar's Pack", qty: 1, weight: 10, notes: 'Backpack, book of lore, bottle of ink, ink pen, 10 sheets of parchment, little bag of sand, small knife' },
      { id: uid(), name: 'Bottle of Ink, Quill & Small Knife', qty: 1, weight: 0.5, notes: 'Background research kit' },
      { id: uid(), name: 'Unanswered Letter', qty: 1, weight: 0, notes: 'Personal background item' },
      { id: uid(), name: 'Common Clothes', qty: 1, weight: 3, notes: '' },
      { id: uid(), name: 'Forbidden Manuscript (Narrative Lead)', qty: 1, weight: 1, notes: 'Ancient forbidden manuscript connected to her family\'s past; physical custody & exact properties TBD.' },
    ],
    consumables: [],
    soulGems: [],
  },
  magic: {
    enabled: true,
    ability: 'cha',
    pact: { max: 2, used: 0, level: 2 },
    innate: [
      { id: uid(), name: 'Dream Shards (Long Rest)', max: 2, used: 0 },
      { id: uid(), name: 'Hellish Rebuke — Tiefling Lv 2 (Long Rest)', max: 1, used: 0 },
    ],
    spells: [
      sp('Eldritch Blast', 0, 'Evocation', '1 action', '120 feet', 'Instantaneous', 'V, S',
        'A beam of crackling energy streaks toward a creature within range. Make a ranged spell attack (+5). On a hit, the target takes 1d10 + 3 force damage (Agonizing Blast included).',
        { esSchools: ['Destruction', 'Daedric Magic'], damage: '1d10+3', damageTypes: ['force'], attackType: 'ranged', favorite: true, origin: 'class' }
      ),
      sp('Minor Illusion', 0, 'Illusion', '1 action', '30 feet', '1 minute', 'S, M (a bit of fleece)',
        'Create a sound or a small static image of an object (no larger than a 5-foot cube) within range for 1 minute; no concentration.',
        { esSchools: ['Illusion', 'Shadow Magic'], origin: 'class' }
      ),
      sp('Thaumaturgy', 0, 'Transmutation', '1 action', '30 feet', 'Up to 1 minute', 'V',
        'Manifest a minor wonder or sign of supernatural power (booming voice, flickering flames, tremors, ghostly sound, opening unlocked doors, altered eyes).',
        { esSchools: ['Alteration', 'Mysticism'], origin: 'racial', source: 'Tiefling (Infernal Legacy)' }
      ),
      sp('Armor of Agathys', 1, 'Abjuration', '1 action', 'Self', '1 hour', 'V, S, M (a cup of water)',
        'Protective magical frost surrounds you. Cast with a 2nd-level Pact slot: gain 10 temporary HP for 1 hour; if a creature hits you with a melee attack while you have these temporary HP, it takes 10 cold damage.',
        { esSchools: ['Restoration', 'Alteration'], damageTypes: ['cold'], origin: 'class', higherLevel: '5 temporary HP and 5 cold damage per slot level.' }
      ),
      sp('Dissonant Whispers', 1, 'Enchantment', '1 action', '60 feet', 'Instantaneous', 'V',
        'Whisper a discordant melody only one creature can hear. Wisdom save (DC 13): cast with a 2nd-level Pact slot deals 4d6 psychic damage and forces the target to immediately use its reaction to move away from you; half damage and no movement on a success.',
        { esSchools: ['Illusion', 'Shadow Magic'], damage: '4d6', damageTypes: ['psychic'], save: 'WIS', origin: 'subclass', source: 'The Eye Behind the Dream (Expanded List)', higherLevel: '+1d6 psychic damage per slot level above 1st (4d6 at Lv 2).' }
      ),
      sp('Detect Thoughts', 2, 'Divination', '1 action', 'Self', 'Concentration, up to 1 minute', 'V, S, M (a copper piece)',
        'Read the surface thoughts of creatures within 30 feet. As an action, probe deeper into a creature\'s mind (Wisdom save DC 13 to resist; target knows you probed its mind).',
        { esSchools: ['Mysticism', 'Illusion'], concentration: true, save: 'WIS', origin: 'subclass', source: 'The Eye Behind the Dream (Expanded List)' }
      ),
      sp('Invisibility', 2, 'Illusion', '1 action', 'Touch', 'Concentration, up to 1 hour', 'V, S, M (an eyelash encased in gum arabic)',
        'A creature you touch becomes invisible for up to 1 hour. Ends early for the target if it attacks or casts a spell.',
        { esSchools: ['Illusion', 'Shadow Magic'], concentration: true, origin: 'class' }
      ),
      sp('Hellish Rebuke', 1, 'Evocation', '1 reaction', '60 feet', 'Instantaneous', 'V, S',
        'Tiefling Infernal Legacy (1/long rest, cast as a 2nd-level spell): reaction when damaged by a visible creature within 60 ft. Target makes a DEX save (DC 13), taking 3d10 fire damage on a failure or half on a success.',
        { esSchools: ['Destruction', 'Daedric Magic'], damage: '3d10', damageTypes: ['fire'], save: 'DEX', origin: 'racial', alwaysPrepared: true, source: 'Tiefling (Infernal Legacy · 1/Long Rest)' }
      ),
      sp('Find Familiar', 1, 'Conjuration', '1 hour', '10 feet', 'Instantaneous', 'V, S, M (10 gp charcoal, incense & herbs, consumed)',
        'Pact of the Chain ritual (70 minutes as a ritual, 10 gp consumed; does not count against spells known). Summons Morrow, Nyra\'s supernatural black raven familiar.',
        { esSchools: ['Conjuration', 'Soul Magic'], ritual: true, alwaysPrepared: true, origin: 'class', source: 'Pact of the Chain' }
      ),
    ],
  },
  bio: {
    appearance: {
      age: '29',
      height: 'Medium',
      weight: '',
      eyes: '',
      hair: '',
      skin: 'Tiefling',
      description: 'Born c. 4E 221–222 in Morthal, Hjaalmarch, Skyrim. Hit Dice 3d8 · Darkvision 60 ft. · Fire Resistance · Appearance left to player choice.',
    },
    traits: 'Observant, guarded, ethereal, skeptical, and independent. Quietly confident and watchful; notices inconsistencies in speech and behavior and prefers being underestimated so she can act without interference.',
    ideals: 'Freedom and knowledge. Rejects shame imposed on her and restrictions on what she may learn. Values freedom, discovery, and family above wealth, honor, or faith.',
    bonds: 'Her younger brother, whom she protects even from afar (her one absolute moral exception). Morrow, her trusted black raven familiar and confidant.',
    flaws: 'Curiosity that can overrule caution and empathy; can use people as means to an end when answers are within reach. Greatest fear: that the freedom she fought for was never truly hers.',
    allies: [
      { id: uid(), name: 'Morrow (Black Raven Familiar)', standing: 'Trusted Familiar', notes: 'AC 12, 1 HP, 10 ft. walk / 50 ft. fly, Perc +3 (Passive 13), Beak +4 (1 piercing), Mimicry DC 10. Telepathy & Conduit of Whispers within 100 ft.' },
      { id: uid(), name: 'Younger Brother', standing: 'Protected from Afar', notes: 'Emotional anchor and sole absolute moral boundary; believed to remain at the family manor outside Morthal.' },
      { id: uid(), name: 'The Enigmatic Bookseller', standing: 'Uncertain Contact', notes: 'Introduced Nyra to forbidden texts and an ancient manuscript readable to her; motives remain unknown.' },
      { id: uid(), name: 'Family Manor (Outside Morthal)', standing: 'Estranged', notes: 'Strict, distant father and conditionally affectionate mother; wealthy family with obscure origins and concealed secrets.' },
    ],
    notes: 'The Seeker of Forbidden Truths (4E 251) — Self-taught occult scholar from a secluded manor outside Morthal, Hjaalmarch, Skyrim.\n\nLeft home to uncover what her family concealed after an enigmatic bookseller helped her access an ancient manuscript whose passages only she could read. Entered an otherworldly pact in pursuit of truth; Morrow appeared soon after. Travels independently as an occult researcher, infiltrator, and psychic controller while watching over her younger brother from afar.\n\nSession Reminders:\n- Pact Magic: 2 × Level 2 slots (Short/Long Rest)\n- Dream Shards: 2 / Long Rest (Echo of the Mind, Seed of Nightmares; channelable via Morrow within 100 ft.)\n- Tiefling Hellish Rebuke (Lv 2, 3d10 fire): 1 / Long Rest\n- Familiar resummoning requires 10 gp of consumed materials.',
  },
})

syncAllWeaponsToAttacks(nyra)

// 1. Ensure Maral's player profile exists
const { error: profErr } = await supabase
  .from('profiles')
  .upsert({ id: 'player-maral', name: 'Maral', role: 'player' })

if (profErr) {
  console.error('Profile upsert error:', profErr.message)
  process.exit(1)
}

// 2. Upsert Nyra assigned to player-maral
const { error: charErr } = await supabase
  .from('characters')
  .upsert({
    id: nyra.id,
    owner_id: 'player-maral',
    data: nyra,
    updated_at: new Date().toISOString(),
  })

if (charErr) {
  console.error('Character upload error:', charErr.message)
  process.exit(1)
}

// 3. Store DM-only secrets (Vaermina, Section 11, locked milestones) strictly in dm_notes
const dmSecretNote = `DM MASTER NOTES — NYRA (RESTRICTED — DO NOT SHARE WITH PLAYER)

• Patron Identity: Vaermina, the Dreamer of Absent Tomorrows (Realm: Quagmire). Whether Nyra knows Vaermina's name or the true cost of the pact remains undecided.
• Morrow (The Witness of Quagmire): Underlying origin and ultimate allegiance remain unresolved.
• Family Conspiracy: Wealthy manor outside Morthal masks secret ties to forbidden scholars and ancient supernatural forces. For generations the family has protected something whose nature even they no longer fully understand.
• Forbidden Manuscript: Connected to someone in Nyra's concealed family past; her ability to read it is not coincidence (she does not know this).
• Optional Personal Quest — "The Inheritance of Silence": (1) Forbidden Manuscript passages -> (2) Family Conspiracy -> (3) Bookseller's Secret -> (4) Price of the Pact (Vaermina bargain testing freedom/brother) -> (5) Final Choice. Possible hooks to the Lost Future (dreams of an absent tomorrow).
• Locked Homebrew Patron Milestones (The Eye Behind the Dream):
  - Lv 6 (Thief of Memories, 3 Dream Shards): Stolen Memory (1 Shard, 1 min conc., 30 ft., WIS save, channelable via Morrow) & False Awakening (Reaction after damage, 1 Shard, teleport 30 ft. + invisible until next turn).
  - Lv 10 (Sovereignty of the Mind, 4 Dream Shards): The Unbroken Self (psychic resist + adv. vs charmed/frightened/thought-reading/memory-altering), Raven's Extended Sight (conduit range 300 ft.), Lucid Dreamer.
  - Lv 14 (Prison of Quagmire, 5 Dream Shards): Action, 60 ft., WIS save, conc. 1 min, 1/long rest (no Shard cost) — incapacitated/blinded/deafened/speed 0 in illusory Quagmire.
• Unresolved DM Decisions: Family surname, brother's & parents' names, bookseller's identity/motives, manuscript custody, Nyra's awareness of Vaermina, Morrow's loyalty, Lost Future connection, playtesting of custom patron.`

const { error: noteErr } = await supabase
  .from('dm_notes')
  .upsert({
    character_id: nyra.id,
    note: dmSecretNote,
    updated_at: new Date().toISOString(),
  })

if (noteErr) console.warn('Note upload warning:', noteErr.message)

console.log('Successfully created profile "Maral" (player-maral) and uploaded Nyra + DM secret notes to Supabase!')
