// ---------------------------------------------------------------
// DmDossier.jsx - DM-ONLY Equipment & Magic Item Dossier + Item Forge
// Never accessible from Player screens.
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { useDb } from './db.js'
import { useCharacters, useCustomEquipment, addCustomEquipment, deleteCustomEquipment, patchCharacter } from './store.js'
import { addDbEquipmentToChar, num, uid } from './model.js'
import { Btn, Field, Select, TextArea, DeleteBtn } from './ui.jsx'

const KINDS = [
  ['all', 'All'],
  ['custom', '⚒ DM Forge'],
  ['weapon', 'Weapons'],
  ['armor', 'Armor'],
  ['potion', 'Potions'],
  ['magicItem', 'Magic Items'],
  ['gear', 'Gear'],
]

const RARITIES = ['all', 'Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact']

export function DmDossier({ defaultCharId = '', onClose, inline = false, initialTab = 'browse' }) {
  const [tab, setTab] = useState(initialTab) // 'browse' | 'forge'
  const content = (
    <div className={inline ? 'dossier-inline' : 'modal modal-wide'} onClick={(e) => e.stopPropagation()}>
      <header className="modal-head dm-head">
        <div>
          <h3>🜲 DM Equipment Dossier</h3>
          <small>Vault of Tamriel · Deduplicated Armory &amp; Homebrew Forge</small>
        </div>
        {onClose && <button type="button" className="modal-close" onClick={onClose} aria-label="Close">✕</button>}
      </header>

      <div className="subtabs">
        <button type="button" className={`subtab ${tab === 'browse' ? 'on' : ''}`} onClick={() => setTab('browse')}>
          📜 Browse Dossier
        </button>
        <button type="button" className={`subtab ${tab === 'forge' ? 'on' : ''}`} onClick={() => setTab('forge')}>
          ⚒ Forge New Item
        </button>
      </div>

      {tab === 'browse' ? (
        <DossierBrowser defaultCharId={defaultCharId} />
      ) : (
        <ForgeItemForm onCreated={() => setTab('browse')} />
      )}
    </div>
  )

  if (inline) return content
  return <div className="modal-backdrop" onClick={onClose}>{content}</div>
}

function DossierBrowser({ defaultCharId }) {
  const { data: items, loading, error } = useDb('equipment', true)
  const custom = useCustomEquipment()
  const chars = useCharacters()
  const [targetChar, setTargetChar] = useState(defaultCharId || chars[0]?.id || '')
  const [dest, setDest] = useState('auto')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [rarity, setRarity] = useState('all')
  const [magicOnly, setMagicOnly] = useState(false)
  const [limit, setLimit] = useState(40)
  const [expanded, setExpanded] = useState(null)
  const [flash, setFlash] = useState('')

  const allItems = useMemo(() => [...custom, ...(items || [])], [custom, items])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return allItems.filter((it) => {
      if (kind === 'custom' && !it.custom) return false
      if (kind !== 'all' && kind !== 'custom' && it.kind !== kind) return false
      if (rarity !== 'all' && (it.rarity || 'Common').toLowerCase() !== rarity.toLowerCase()) return false
      if (magicOnly && !it.magical) return false
      if (!needle) return true
      return (
        it.name.toLowerCase().includes(needle) ||
        (it.category || '').toLowerCase().includes(needle) ||
        (it.desc || '').toLowerCase().includes(needle)
      )
    })
  }, [allItems, q, kind, rarity, magicOnly])

  const give = (it) => {
    const cid = targetChar || chars[0]?.id
    if (!cid) return
    const charName = chars.find((c) => c.id === cid)?.name || 'Player'
    patchCharacter(cid, (d) => {
      addDbEquipmentToChar(d, it, dest === 'auto' ? undefined : dest)
    })
    const extra = (dest === 'weapons' || (dest === 'auto' && it.kind === 'weapon')) ? ' (+ Combat Attack!)' : ''
    setFlash(`Granted "${it.name}" to ${charName}${extra}`)
    setTimeout(() => setFlash(''), 3200)
  }

  return (
    <>
      <div className="dossier-target">
        <Select
          label="Grant to Player"
          value={targetChar}
          onChange={setTargetChar}
          options={chars.map((c) => ({ value: c.id, label: `${c.name} (${c.player || '—'})` }))}
        />
        <Select
          label="Place into"
          value={dest}
          onChange={setDest}
          options={[
            { value: 'auto', label: 'Auto (Smart)' },
            { value: 'weapons', label: 'Weapons (+Combat)' },
            { value: 'armor', label: 'Equipped Armor' },
            { value: 'relics', label: 'Relics & Artifacts' },
            { value: 'consumables', label: 'Potions / Consumables' },
            { value: 'backpack', label: 'Backpack' },
          ]}
        />
      </div>

      {flash && <div className="dossier-flash">{flash}</div>}

      <div className="modal-filters">
        <input
          className="search-input"
          placeholder={`Search ${allItems.length.toLocaleString()} unique items…`}
          value={q}
          onChange={(e) => { setQ(e.target.value); setLimit(40) }}
        />
        <div className="pill-tabs">
          {KINDS.map(([k, lbl]) => (
            <button key={k} type="button" className={`chip ${kind === k ? 'on' : ''}`} onClick={() => { setKind(k); setLimit(40) }}>{lbl}</button>
          ))}
        </div>
        <div className="filter-row">
          <select value={rarity} onChange={(e) => { setRarity(e.target.value); setLimit(40) }}>
            {RARITIES.map((r) => <option key={r} value={r}>{r === 'all' ? 'All Rarities' : r}</option>)}
          </select>
          <label className="check compact-check">
            <input type="checkbox" checked={magicOnly} onChange={(e) => { setMagicOnly(e.target.checked); setLimit(40) }} />
            <span>Magical only</span>
          </label>
        </div>
        {!loading && <p className="hint-inline">{filtered.length.toLocaleString()} unique entries</p>}
      </div>

      <div className="modal-body">
        {loading && <p className="empty">Unlocking the Imperial Armory…</p>}
        {error && <p className="warn">{error}</p>}
        {!loading && filtered.slice(0, limit).map((it, idx) => {
          const rowKey = `${it.id}-${idx}`
          const isOpen = expanded === rowKey
          const rarityKey = (it.rarity || 'common').toLowerCase().replace(/\s+/g, '-')
          return (
            <div className={`comp-card rarity-${rarityKey}`} key={rowKey}>
              <div className="comp-top" onClick={() => setExpanded(isOpen ? null : rowKey)}>
                <div className="comp-title">
                  <b>{it.name} {it.custom && <span className="hb-pill">DM Forge</span>}</b>
                  <small>
                    <span className={`rarity-pill ${rarityKey}`}>{it.rarity || 'Common'}</span>
                    {' · '}{it.category}
                    {it.damage ? ` · ${it.damage} ${it.damageType || ''}` : ''}
                    {it.acDisplay ? ` · AC ${it.acDisplay}` : ''}
                    {it.attunement ? ' · Attunement' : ''}
                  </small>
                </div>
                <Btn kind="small good" onClick={(e) => { e.stopPropagation(); give(it) }}>＋ Give</Btn>
              </div>
              {isOpen && (
                <div className="comp-detail">
                  <div className="comp-meta">
                    {it.weight > 0 && <span><b>Weight:</b> {it.weight} lb</span>}
                    {it.cost && <span><b>Value:</b> {it.cost} gp</span>}
                    {it.properties?.length > 0 && <span><b>Properties:</b> {it.properties.join(', ')}</span>}
                    {it.attunementDetail && <span><b>Attune:</b> {it.attunementDetail}</span>}
                  </div>
                  {it.desc && <p>{it.desc}</p>}
                  <div className="comp-foot">
                    {it.source && <small className="src">{it.source}</small>}
                    {it.custom && <DeleteBtn label="Delete from Dossier" onConfirm={() => deleteCustomEquipment(it.id)} />}
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {filtered.length > limit && (
          <Btn kind="add" onClick={() => setLimit((l) => l + 50)}>Show more ({filtered.length - limit} remaining)</Btn>
        )}
        {!loading && filtered.length === 0 && <p className="empty">Nothing in the dossier matches that search.</p>}
      </div>
    </>
  )
}

export function ForgeItemForm({ onCreated }) {
  const [kind, setKind] = useState('weapon')
  const [name, setName] = useState('')
  const [rarity, setRarity] = useState('Uncommon')
  const [magical, setMagical] = useState(true)
  const [attunement, setAttunement] = useState(false)
  const [weight, setWeight] = useState(2)
  const [cost, setCost] = useState('')
  const [damage, setDamage] = useState('1d8')
  const [damageType, setDamageType] = useState('Slashing')
  const [range, setRange] = useState(0)
  const [acBase, setAcBase] = useState(14)
  const [armorCategory, setArmorCategory] = useState('medium')
  const [desc, setDesc] = useState('')
  const [savedMsg, setSavedMsg] = useState('')

  const categoryMap = {
    weapon: 'Weapon',
    armor: armorCategory === 'shield' ? 'Shield' : `${armorCategory} armor`,
    potion: 'Potion',
    magicItem: 'Wondrous Item',
    gear: 'Adventuring Gear',
  }

  const submit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    const item = {
      id: `custom_${uid()}`,
      custom: true,
      name: name.trim(),
      kind,
      category: categoryMap[kind],
      rarity,
      magical: kind === 'magicItem' ? true : magical,
      attunement,
      weight: num(weight, 0),
      cost: cost.trim(),
      desc: desc.trim(),
      source: 'DM Homebrew',
    }
    if (kind === 'weapon') {
      item.damage = damage.trim() || '1d6'
      item.damageType = damageType.trim()
      item.range = num(range, 0)
      item.properties = []
    }
    if (kind === 'armor') {
      item.acBase = num(acBase, 10)
      item.armorCategory = armorCategory
      item.acDisplay = armorCategory === 'shield' ? `+${item.acBase}` : `${item.acBase}${armorCategory === 'heavy' ? '' : armorCategory === 'medium' ? ' + DEX (max 2)' : ' + DEX'}`
    }
    addCustomEquipment(item)
    setSavedMsg(`Added "${item.name}" to the Dossier!`)
    setName('')
    setDesc('')
    setTimeout(() => {
      setSavedMsg('')
      if (onCreated) onCreated(item)
    }, 900)
  }

  return (
    <form className="forge-form" onSubmit={submit}>
      {savedMsg && <div className="dossier-flash">{savedMsg}</div>}
      <p className="hint left">Introduce a custom Weapon, Armor, Potion, Magic Item, or Gear piece to the Dossier.</p>

      <div className="pill-tabs forge-kinds">
        {[
          ['weapon', '⚔ Weapon'],
          ['armor', '🛡 Armor'],
          ['potion', '⚗ Potion'],
          ['magicItem', '✦ Magic Item'],
          ['gear', '🎒 Gear'],
        ].map(([k, lbl]) => (
          <button key={k} type="button" className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{lbl}</button>
        ))}
      </div>

      <div className="grid2">
        <Field className="span2" label="Item Name" value={name} onChange={setName} placeholder="e.g. Dawnbreaker, Skooma Vial, Ebony Mail…" />
        <Select label="Rarity" value={rarity} onChange={setRarity} options={RARITIES.filter((r) => r !== 'all')} />
        <Field label="Weight (lb)" type="number" value={weight} onChange={setWeight} />
        <Field label="Value (Septims / gp)" value={cost} onChange={setCost} placeholder="e.g. 500" />
        <label className="check">
          <input type="checkbox" checked={kind === 'magicItem' ? true : magical} disabled={kind === 'magicItem'} onChange={(e) => setMagical(e.target.checked)} />
          <span>Magical</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={attunement} onChange={(e) => setAttunement(e.target.checked)} />
          <span>Requires Attunement</span>
        </label>
      </div>

      {kind === 'weapon' && (
        <div className="grid3">
          <Field label="Damage" value={damage} onChange={setDamage} placeholder="1d8" />
          <Field label="Type" value={damageType} onChange={setDamageType} placeholder="Slashing" />
          <Field label="Range (ft)" type="number" value={range} onChange={setRange} />
        </div>
      )}

      {kind === 'armor' && (
        <div className="grid2">
          <Select label="Armor Type" value={armorCategory} onChange={setArmorCategory} options={['light', 'medium', 'heavy', 'shield']} />
          <Field label={armorCategory === 'shield' ? 'AC Bonus' : 'Base AC'} type="number" value={acBase} onChange={setAcBase} />
        </div>
      )}

      <TextArea label="Description & Special Effects" rows={4} value={desc} onChange={setDesc} placeholder="Describe enchantments, charges, or lore…" />
      <Btn kind="good" type="submit" className="full-btn">⚒ Add to Dossier Catalog</Btn>
    </form>
  )
}
