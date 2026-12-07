// Sample test characters for previewing the app. Replace them with real ones later!
import { emptyCharacter, deepMerge, uid, SKILLS } from './model.js'

const f = (name, source, desc) => ({ id: uid(), name, source, desc })
const skillSet = (prof = [], exp = []) => {
  const s = {}
  SKILLS.forEach((k) => (s[k.key] = exp.includes(k.key) ? 2 : prof.includes(k.key) ? 1 : 0))
  return s
}
const slots = (obj) => {
  const s = {}
  for (let i = 1; i <= 9; i++) s[i] = { max: obj[i]?.[0] || 0, used: obj[i]?.[1] || 0 }
  return s
}
const eq = (name, material, condition, weight, notes = '', cur = 0, max = 0, attuned = false) => ({
  id: uid(), name, material, condition, weight, notes, charges: { current: cur, max }, attuned,
})
const item = (name, qty, weight, notes = '') => ({ id: uid(), name, qty, weight, notes })
const gem = (size, filled, soul = '', qty = 1) => ({ id: uid(), name: `${size} Soul Gem`, size, filled, soul, qty, weight: 0.5 })
const spell = (name, level, school, castTime, range, duration, components, desc, prepared = true) => ({
  id: uid(), name, level, school, castTime, range, duration, components, prepared, desc,
})

export const SAMPLE_DM_NOTES = {
  hrolf: 'Secretly a descendant of a Jarl line - his axe was forged by the Companions\' founder. Reveal at the Whiterun arc.',
  ilmeniel: 'Her Thalmor "cousin" is feeding information to the Dominion. She does NOT know the letters are being read.',
  risahdi: 'Owes 2,000 septims to the Thieves Guild fence. Nocturnal\'s favor is slipping - a test is coming.',
  faelith: 'Tracks the werewolf pack in the Rift. Gets a lycanthropy hook if bitten on a failed save.',
  odette: 'Her order\'s relic (the Chalice of Mara) is a fake. Only the DM knows.',
}

export function makeSampleCharacters() {
  const base = emptyCharacter
  const chars = []

  // 1. Nord Fighter -------------------------------------------------
  chars.push(deepMerge(base(), {
    id: 'hrolf', player: 'Reza', name: 'Hrolf Ash-Mane',
    race: 'Nord', subrace: 'Skyrim Nord', class: 'Fighter', subclass: 'Champion', level: 5,
    birthsign: 'The Warrior', deity: 'Talos', ac: 18,
    speeds: { walk: 30 },
    abilities: { str: 18, dex: 12, con: 16, int: 9, wis: 11, cha: 10 },
    saves: { str: true, con: true },
    skills: skillSet(['athletics', 'intimidation', 'survival', 'perception']),
    hp: { current: 41, max: 55, temp: 0 },
    conditions: [],
    attacks: [
      { id: uid(), name: 'Ancestral Greataxe', bonus: 7, damage: '1d12+4', type: 'slashing', usesAmmo: false, ammo: 'Sufficient', notes: 'Heavy, two-handed' },
      { id: uid(), name: 'Hand Axe (thrown)', bonus: 7, damage: '1d6+4', type: 'slashing', usesAmmo: true, ammo: 'Low', notes: 'Range 20/60 - 2 left in the belt' },
    ],
    standing: 1, favorNote: 'Talos smiles on those who defend the Empire.',
    stress: 3, resolve: 5,
    features: {
      heritage: [f('Battlecry (Nord)', 'Heritage', 'Once per rest, shout to gain advantage on Intimidation and frighten foes within 10 ft.'), f('Frost Resistance', 'Heritage', 'Resistance to cold damage.'), f('Sign of the Warrior', 'Birthsign', 'Once per long rest, reroll a failed Strength check or save.')],
      classFeatures: [f('Second Wind', 'Fighter 1', 'Bonus action: regain 1d10+5 HP. Once per short rest.'), f('Action Surge', 'Fighter 2', 'Take one additional action. Once per short rest.'), f('Improved Critical', 'Champion 3', 'Weapon attacks crit on 19-20.'), f('Extra Attack', 'Fighter 5', 'Attack twice when taking the Attack action.')],
      feats: [f('Great Weapon Master', 'Level 4', '-5 to hit for +10 damage with heavy weapons.')],
      proficiencies: { armor: 'All armor, shields', weapons: 'Simple and martial weapons', tools: 'Smith\'s tools' },
      languages: ['Common', 'Nordic'],
      professions: [{ id: uid(), name: 'Blacksmith', rank: 'Journeyman', specialization: 'Nordic steel' }],
      specializations: [{ id: uid(), name: 'Athletics', rank: 'Grappling', specialization: '' }],
      tenets: [f('Defend the Hold', 'Tenet of Talos', 'Never abandon those who stand under your banner.')],
      blessings: [f('Talos\' Fortitude', 'Blessing', 'Once per day, regain 1 Resolve after a rousing speech.')],
      afflictions: [],
    },
    gear: {
      septims: 342,
      armor: [eq('Steel Plate Cuirass', 'Steel', 'Good', 35), eq('Banded Shield', 'Iron', 'Worn', 6)],
      weapons: [eq('Ancestral Greataxe', 'Nordic steel', 'Good', 7, 'Runes along the haft', 3, 5)],
      relics: [eq('Amulet of Talos', 'Silver', 'Pristine', 0.5, '+1 to Resolve checks', 0, 0, true), eq('Ring of Frostward', 'Silver', 'Good', 0, 'Cold resistance', 2, 4, true)],
      backpack: [item('Rope (50 ft)', 1, 10), item('Bedroll', 1, 7), item('Rations', 6, 1), item('Whetstone', 1, 1)],
      consumables: [item('Potion of Healing', 2, 0.5, '2d4+2 HP'), item('Mead', 3, 1)],
      soulGems: [gem('Lesser', true, 'Wolf'), gem('Petty', false)],
    },
    magic: { ability: 'wis' },
    bio: {
      appearance: { age: '34', height: '6\'4"', weight: '240 lb', eyes: 'Pale blue', hair: 'Ash blond braids', skin: 'Weathered', description: 'Broad shoulders, a scar from brow to jaw, and a fur-trimmed cloak.' },
      traits: 'Loud laugh, loyal to a fault. Always the first through the door.',
      ideals: 'Honor. A warrior is only as good as his word.',
      bonds: 'My brother fell at Sentinel; I carry his axe.',
      flaws: 'I can\'t back down from a challenge.',
      allies: [{ id: uid(), name: 'The Companions', standing: 'Trusted', notes: 'Jorrvaskr mead hall' }],
      notes: 'Owes Eorlund Gray-Mane a favor.',
    },
  }))

  // 2. Altmer Wizard ------------------------------------------------
  chars.push(deepMerge(base(), {
    id: 'ilmeniel', player: 'Sara', name: 'Ilmeniel Aurelion',
    race: 'Altmer', subrace: 'High Elf', class: 'Wizard', subclass: 'School of Destruction', level: 5,
    birthsign: 'The Mage', deity: 'Julianos', ac: 13,
    speeds: { walk: 30 },
    abilities: { str: 8, dex: 14, con: 12, int: 18, wis: 13, cha: 11 },
    saves: { int: true, wis: true },
    skills: skillSet(['arcana', 'history', 'investigation', 'insight'], ['arcana']),
    hp: { current: 12, max: 29, temp: 0 },
    conditions: ['Frightened'],
    deathSaves: { successes: 0, failures: 0 },
    attacks: [
      { id: uid(), name: 'Staff of Sparks', bonus: 7, damage: '1d8+4', type: 'lightning', usesAmmo: true, ammo: 'Low', notes: 'Uses staff charges as ammo' },
      { id: uid(), name: 'Dagger', bonus: 4, damage: '1d4+2', type: 'piercing', usesAmmo: false, ammo: 'Sufficient', notes: '' },
    ],
    standing: 2, favorNote: 'Julianos rewards diligent scholars.',
    stress: 5, resolve: 4,
    features: {
      heritage: [f('Highborn', 'Heritage', 'Resistance to magicka-draining effects; +2 INT.'), f('Sign of the Mage', 'Birthsign', 'Gain one extra cantrip of your choice.')],
      classFeatures: [f('Arcane Recovery', 'Wizard 1', 'Recover spell slots (total level 3) on a short rest.'), f('Evocation Savant', 'Destruction 2', 'Half cost to copy Destruction spells.'), f('Sculpt Spells', 'Destruction 2', 'Protect allies from your area spells.')],
      feats: [f('War Caster', 'Level 4', 'Advantage on concentration; cast as an opportunity attack.')],
      proficiencies: { armor: 'None', weapons: 'Daggers, darts, slings, quarterstaffs, light crossbows', tools: 'Calligrapher\'s supplies' },
      languages: ['Common', 'Aldmeris', 'Daedric'],
      professions: [{ id: uid(), name: 'Scribe', rank: 'Adept', specialization: 'Spell scrolls' }],
      specializations: [{ id: uid(), name: 'Arcana', rank: 'Enchanting theory', specialization: '' }],
      tenets: [f('Seek Knowledge', 'Tenet of Julianos', 'Never destroy a book. Never turn from a riddle.')],
      blessings: [f('Wisdom of Julianos', 'Blessing', 'Once per day, treat a roll of 9 or lower on an INT check as a 10.')],
      afflictions: [f('Magicka Fever', 'Overcasting', 'Disadvantage on concentration saves until the next long rest.')],
    },
    gear: {
      septims: 1240,
      armor: [eq('Mage Robes', 'Silk', 'Good', 4, '+1 AC with Mage Armor', 0, 0)],
      weapons: [eq('Staff of Sparks', 'Ebony', 'Good', 4, 'Shock bolts', 6, 10)],
      relics: [eq('Circlet of Insight', 'Gold', 'Pristine', 1, '+1 to Investigation', 3, 5, true), eq('Ring of Minor Magicka', 'Silver', 'Good', 0, '', 0, 0, true)],
      backpack: [item('Spellbook', 1, 3), item('Ink & quill', 1, 0.5), item('Scrolls', 4, 0.2)],
      consumables: [item('Potion of Magicka', 3, 0.5), item('Potion of Healing', 1, 0.5)],
      soulGems: [gem('Greater', true, 'Dremora'), gem('Common', true, 'Spider'), gem('Common', false, '', 2), gem('Petty', true, 'Mudcrab')],
    },
    magic: {
      ability: 'int',
      slots: slots({ 1: [4, 1], 2: [3, 3], 3: [2, 1] }),
      innate: [{ id: uid(), name: 'Mage Light', max: 1, used: 0 }],
      spells: [
        spell('Flames', 0, 'Destruction', '1 action', '60 ft', 'Instant', 'V, S', '1d8 fire damage.'),
        spell('Mage Light', 0, 'Alteration', '1 action', 'Touch', '1 hour', 'V, S', 'A floating orb of light.'),
        spell('Magic Missile', 1, 'Destruction', '1 action', '120 ft', 'Instant', 'V, S', '3 darts of force, 1d4+1 each.'),
        spell('Shield', 1, 'Abjuration', 'Reaction', 'Self', '1 round', 'V, S', '+5 AC until your next turn.'),
        spell('Scorching Ray', 2, 'Destruction', '1 action', '120 ft', 'Instant', 'V, S', 'Three rays, 2d6 fire each.'),
        spell('Fireball', 3, 'Destruction', '1 action', '150 ft', 'Instant', 'V, S, M', '8d6 fire in a 20 ft radius. DEX save for half.'),
        spell('Haste', 3, 'Alteration', '1 action', '30 ft', 'Concentration, 1 min', 'V, S, M', 'Double speed, +2 AC, extra action.', false),
      ],
    },
    bio: {
      appearance: { age: '112', height: '6\'1"', weight: '150 lb', eyes: 'Amber', hair: 'Golden, long', skin: 'Golden-hued', description: 'Elegant, tired, ink-stained fingers.' },
      traits: 'Condescending until you prove her wrong. Collects trinkets.',
      ideals: 'Knowledge is power, and power is meant to be used.',
      bonds: 'I am searching for a lost volume of Oghma Infinium fragments.',
      flaws: 'I will take any risk to read a forbidden text.',
      allies: [{ id: uid(), name: 'College of Winterhold', standing: 'Member', notes: 'Rank: Apprentice' }],
      notes: 'Needs black soul gems for the Grand Enchantment.',
    },
  }))

  // 3. Khajiit Rogue ------------------------------------------------
  chars.push(deepMerge(base(), {
    id: 'risahdi', player: 'Navid', name: "Ri'Sahdi",
    race: 'Khajiit', subrace: 'Suthay-raht', class: 'Rogue', subclass: 'Assassin', level: 5,
    birthsign: 'The Shadow', deity: 'Nocturnal', ac: 15,
    speeds: { walk: 35, climb: 20 },
    abilities: { str: 9, dex: 18, con: 13, int: 12, wis: 12, cha: 14 },
    saves: { dex: true, int: true },
    skills: skillSet(['acrobatics', 'deception', 'perception', 'investigation'], ['stealth', 'sleightOfHand']),
    hp: { current: 9, max: 33, temp: 0 },
    deathSaves: { successes: 1, failures: 0 },
    conditions: ['Poisoned', 'Prone'],
    attacks: [
      { id: uid(), name: 'Shadowfang Dagger', bonus: 7, damage: '1d4+4', type: 'piercing', usesAmmo: false, ammo: 'Sufficient', notes: 'Finesse, light. Sneak attack 3d6' },
      { id: uid(), name: 'Shortbow', bonus: 7, damage: '1d6+4', type: 'piercing', usesAmmo: true, ammo: 'Depleted', notes: 'Out of arrows!' },
    ],
    standing: -1, favorNote: 'Nocturnal is watching... and unamused.',
    stress: 7, resolve: 2,
    features: {
      heritage: [f('Claws', 'Heritage', 'Unarmed strikes deal 1d4 slashing.'), f('Eye of Fear', 'Heritage', 'Cast Fear once per long rest.'), f('Sign of the Shadow', 'Birthsign', 'Become invisible for 1 minute once per long rest.')],
      classFeatures: [f('Sneak Attack', 'Rogue 1', '+3d6 once per turn.'), f('Cunning Action', 'Rogue 2', 'Dash, Disengage or Hide as a bonus action.'), f('Assassinate', 'Assassin 3', 'Advantage vs creatures who haven\'t acted; hits are crits on surprised foes.'), f('Uncanny Dodge', 'Rogue 5', 'Reaction: halve damage from an attack you can see.')],
      feats: [f('Alert', 'Level 4', '+5 initiative; can\'t be surprised.')],
      proficiencies: { armor: 'Light armor', weapons: 'Simple, hand crossbows, longswords, rapiers, shortswords', tools: 'Thieves\' tools, Poisoner\'s kit' },
      languages: ['Common', 'Ta\'agra'],
      professions: [{ id: uid(), name: 'Fence', rank: 'Apprentice', specialization: 'Stolen jewelry' }, { id: uid(), name: 'Alchemist', rank: 'Novice', specialization: 'Poisons' }],
      specializations: [{ id: uid(), name: 'Stealth', rank: 'Rooftops', specialization: '' }],
      tenets: [f('Never Be Seen', 'Tenet of Nocturnal', 'Leave nothing but shadows.')],
      blessings: [f('Veil of Night', 'Blessing (currently dimmed)', 'Advantage on Stealth in darkness. Suspended while Disfavored.')],
      afflictions: [f('Venom Sickness', 'Poisoned dagger', 'Disadvantage on attack rolls; CON save each hour.')],
    },
    gear: {
      septims: 87,
      armor: [eq('Shrouded Leather', 'Leather', 'Worn', 8, 'Advantage on Stealth in shadow')],
      weapons: [eq('Shadowfang Dagger', 'Ebony', 'Pristine', 1, 'Bleeds', 4, 6), eq('Shortbow', 'Yew', 'Damaged', 2)],
      relics: [eq('Nocturnal\'s Token', 'Black glass', 'Good', 0.5, 'Warm to the touch', 1, 3, true)],
      backpack: [item('Lockpicks', 12, 0.1), item('Grappling hook', 1, 4), item('Smoke bombs', 2, 0.5), item('Stolen jewelry', 3, 0.3, 'Needs a fence')],
      consumables: [item('Potion of Healing', 1, 0.5), item('Skooma', 2, 0.5, 'Do not drink.')],
      soulGems: [gem('Petty', true, 'Rat'), gem('Lesser', false)],
    },
    magic: { ability: 'cha' },
    bio: {
      appearance: { age: '27', height: '5\'10"', weight: '130 lb', eyes: 'Green slits', hair: 'Black fur, grey muzzle', skin: 'Fur', description: 'Slender, sly, one torn ear.' },
      traits: 'Speaks of himself in third person when nervous.',
      ideals: 'Freedom. Chains are for the unclever.',
      bonds: 'My sister Ra\'Zhirr waits in Elsweyr.',
      flaws: 'Cannot resist a locked door or a shiny trinket.',
      allies: [{ id: uid(), name: 'Thieves Guild', standing: 'In debt', notes: 'Owes the fence' }],
      notes: 'Needs more arrows.',
    },
  }))

  // 4. Bosmer Ranger ------------------------------------------------
  chars.push(deepMerge(base(), {
    id: 'faelith', player: 'Mina', name: 'Faelith Greenglade',
    race: 'Bosmer', subrace: 'Wood Elf', class: 'Ranger', subclass: 'Hunter', level: 4,
    birthsign: 'The Steed', deity: 'Kynareth', ac: 15,
    speeds: { walk: 35 },
    abilities: { str: 11, dex: 17, con: 14, int: 10, wis: 15, cha: 9 },
    saves: { str: true, dex: true },
    skills: skillSet(['animalHandling', 'nature', 'perception', 'stealth', 'survival'], ['survival']),
    hp: { current: 38, max: 38, temp: 5 },
    attacks: [
      { id: uid(), name: 'Elven Longbow', bonus: 6, damage: '1d8+3', type: 'piercing', usesAmmo: true, ammo: 'Sufficient', notes: 'Range 150/600. Quiver of 40' },
      { id: uid(), name: 'Hunting Knife', bonus: 6, damage: '1d4+3', type: 'slashing', usesAmmo: false, ammo: 'Sufficient', notes: '' },
    ],
    standing: 0, favorNote: '',
    stress: 0, resolve: 6,
    features: {
      heritage: [f('Beast Tongue', 'Heritage', 'Speak with animals once per long rest.'), f('Resist Disease/Poison', 'Heritage', 'Resistance to poison; advantage vs disease.'), f('Sign of the Steed', 'Birthsign', '+10 ft speed while outdoors.')],
      classFeatures: [f('Favored Enemy: Beasts', 'Ranger 1', 'Advantage to track and recall lore.'), f('Hunter\'s Prey: Colossus Slayer', 'Hunter 3', '+1d8 damage to a wounded target once per turn.')],
      feats: [f('Sharpshooter', 'Level 4', 'Ignore cover; -5 to hit for +10 damage.')],
      proficiencies: { armor: 'Light, medium, shields', weapons: 'Simple and martial', tools: 'Herbalism kit' },
      languages: ['Common', 'Bosmeris'],
      professions: [{ id: uid(), name: 'Hunter', rank: 'Journeyman', specialization: 'Pelts' }],
      specializations: [],
      tenets: [f('Take Only What You Need', 'Tenet of Kynareth', 'Respect the wild.')],
      blessings: [],
      afflictions: [],
    },
    gear: {
      septims: 215,
      armor: [eq('Studded Leather', 'Leather', 'Good', 13)],
      weapons: [eq('Elven Longbow', 'Elven', 'Pristine', 2, '', 0, 0), eq('Hunting Knife', 'Steel', 'Worn', 1)],
      relics: [eq('Talisman of the Wild', 'Antler', 'Good', 0.5, '', 2, 3, true)],
      backpack: [item('Arrows', 40, 0.05), item('Traps', 3, 5), item('Waterskin', 1, 5)],
      consumables: [item('Healing Salve', 2, 0.5)],
      soulGems: [gem('Petty', false, '', 3)],
    },
    magic: {
      ability: 'wis',
      slots: slots({ 1: [3, 0], 2: [1, 0] }),
      spells: [spell('Hunter\'s Mark', 1, 'Divination', 'Bonus action', '90 ft', 'Concentration, 1 hour', 'V', '+1d6 damage to the marked target.'), spell('Cure Wounds', 1, 'Restoration', '1 action', 'Touch', 'Instant', 'V, S', 'Heal 1d8 + WIS.')],
    },
    bio: {
      appearance: { age: '68', height: '5\'4"', weight: '120 lb', eyes: 'Brown', hair: 'Russet, braided', skin: 'Tanned', description: 'Light and quiet, bark-colored cloak.' },
      traits: 'Quiet. Hums when happy.', ideals: 'The forest provides.', bonds: 'A fawn I raised follows me.', flaws: 'Distrusts cities.',
      allies: [], notes: '',
    },
  }))

  // 5. Breton Cleric ------------------------------------------------
  chars.push(deepMerge(base(), {
    id: 'odette', player: 'Parisa', name: 'Sister Odette Valmont',
    race: 'Breton', subrace: 'High Rock Breton', class: 'Cleric', subclass: 'Life Domain', level: 5,
    birthsign: 'The Lady', deity: 'Mara', ac: 18,
    speeds: { walk: 30 },
    abilities: { str: 13, dex: 10, con: 14, int: 11, wis: 18, cha: 14 },
    saves: { wis: true, cha: true },
    skills: skillSet(['insight', 'medicine', 'persuasion', 'religion']),
    hp: { current: 44, max: 44, temp: 0 },
    attacks: [{ id: uid(), name: 'Mace of Mercy', bonus: 4, damage: '1d6+1', type: 'bludgeoning', usesAmmo: false, ammo: 'Sufficient', notes: '' }],
    standing: 2, favorNote: 'Mara\'s warmth is with her.',
    stress: 1, resolve: 6,
    features: {
      heritage: [f('Dragon Skin', 'Heritage', 'Once per rest, absorb a spell (magic resistance).'), f('Sign of the Lady', 'Birthsign', '+1 to Charisma-based checks involving healing.')],
      classFeatures: [f('Disciple of Life', 'Life 1', 'Healing spells restore extra 2 + spell level HP.'), f('Channel Divinity', 'Cleric 2', 'Turn Undead or Preserve Life.')],
      feats: [f('Healer', 'Level 4', 'Stabilize + 1 HP; use healer\'s kit to heal.')],
      proficiencies: { armor: 'Light, medium, heavy, shields', weapons: 'Simple weapons', tools: 'None' },
      languages: ['Common', 'Bretic'],
      professions: [{ id: uid(), name: 'Healer', rank: 'Master', specialization: 'Disease' }],
      specializations: [],
      tenets: [f('Love and Mercy', 'Tenet of Mara', 'Never refuse aid to the wounded.')],
      blessings: [f('Mara\'s Embrace', 'Blessing', 'Allies within 10 ft recover 1 Stress at the end of a long rest.')],
      afflictions: [],
    },
    gear: {
      septims: 520,
      armor: [eq('Chainmail', 'Steel', 'Good', 55), eq('Holy Shield', 'Oak', 'Pristine', 6, 'Amulet of Mara emblem')],
      weapons: [eq('Mace of Mercy', 'Silver', 'Good', 4)],
      relics: [eq('Amulet of Mara', 'Gold', 'Pristine', 0.5, '', 0, 0, true)],
      backpack: [item('Healer\'s kit', 1, 3), item('Holy symbol', 1, 0.5)],
      consumables: [item('Potion of Healing', 3, 0.5)],
      soulGems: [gem('Common', true, 'Bandit')],
    },
    magic: {
      ability: 'wis',
      slots: slots({ 1: [4, 1], 2: [3, 0], 3: [2, 0] }),
      pact: { max: 0, used: 0, level: 1 },
      spells: [
        spell('Sacred Flame', 0, 'Evocation', '1 action', '60 ft', 'Instant', 'V, S', 'DEX save or 1d8 radiant.'),
        spell('Guidance', 0, 'Divination', '1 action', 'Touch', 'Concentration, 1 min', 'V, S', '+1d4 to one ability check.'),
        spell('Cure Wounds', 1, 'Restoration', '1 action', 'Touch', 'Instant', 'V, S', 'Heal 1d8 + WIS.'),
        spell('Bless', 1, 'Enchantment', '1 action', '30 ft', 'Concentration, 1 min', 'V, S, M', '+1d4 to attacks and saves for up to 3 allies.'),
        spell('Spiritual Weapon', 2, 'Evocation', 'Bonus action', '60 ft', '1 min', 'V, S', 'Spectral weapon, 1d8+4 force.'),
        spell('Revivify', 3, 'Restoration', '1 action', 'Touch', 'Instant', 'V, S, M', 'Return a creature that died within 1 minute.'),
      ],
    },
    bio: {
      appearance: { age: '31', height: '5\'7"', weight: '140 lb', eyes: 'Grey', hair: 'Chestnut', skin: 'Pale', description: 'Calm, in a white-and-rose tabard.' },
      traits: 'Always offers tea.', ideals: 'Compassion above all.', bonds: 'The Temple of Mara in Riften.', flaws: 'Too trusting.',
      allies: [{ id: uid(), name: 'Temple of Mara', standing: 'Sister', notes: 'Riften' }], notes: '',
    },
  }))

  return chars
}
