import React, { useState } from 'react'
import { useAuth, useCharacters, useCharacter, useSecretNote, setSecretNote, patchCharacter, createCharacter, deleteCharacter, resetToSamples, assignCharacterOwner } from './store.js'
import { Section, Field, Select, TextArea, Btn, DeleteBtn } from './ui.jsx'
import { Banner } from './art.jsx'
import { DmDossier } from './DmDossier.jsx'
import { SpellCompendiumModal, AbilityCompendiumModal } from './CompendiumModal.jsx'
import { hpStatus, setStress, STANDINGS, STRESS_MAX, RESOLVE_MAX, SOUL_GEM_SIZES, blank, num, clamp, uid, applyDamage, applyHealing, hasSpellcasting, isCasterClass, syncAllWeaponsToAttacks } from './model.js'

// ================= Live dashboard =================
export function DmDashboard({ onOpen, onHome }) {
  const chars = useCharacters()
  const [dmTab, setDmTab] = useState('party') // 'party' | 'dossier' | 'forge'
  return (
    <div className="page dm-page">
      <header className="top-bar">
        <button className="back" onClick={onHome} aria-label="Home">‹</button>
        <h1>Dungeon Master Sanctum</h1>
        <span className="live"><i /> Live</span>
      </header>

      <nav className="dm-tabs" aria-label="DM sections">
        <button type="button" className={`dm-tab ${dmTab === 'party' ? 'on' : ''}`} onClick={() => setDmTab('party')}>
          ⚔ Party ({chars.length})
        </button>
        <button type="button" className={`dm-tab ${dmTab === 'dossier' ? 'on' : ''}`} onClick={() => setDmTab('dossier')}>
          📜 Equipment Dossier
        </button>
        <button type="button" className={`dm-tab ${dmTab === 'forge' ? 'on' : ''}`} onClick={() => setDmTab('forge')}>
          ⚒ Forge Item
        </button>
      </nav>

      {dmTab === 'party' && (
        <>
          <p className="hint left">Welcome, Afshin. Tap any hero to open their full sheet &amp; DM Toolbox.</p>
          {chars.length === 0 && (
            <div className="section">
              <p className="empty">Your Supabase database has no characters yet.</p>
              <Btn kind="good" onClick={resetToSamples}>⚔ Load 5 Sample Characters</Btn>
            </div>
          )}
          <div className="dm-grid">
            {chars.map((c) => <PlayerCard key={c.id} char={c} onOpen={() => onOpen(c.id)} />)}
          </div>
          <Banner />
          <div className="dm-footer">
            <Btn onClick={async () => { const id = await createCharacter(); onOpen(id) }}>＋ New character</Btn>
            <DeleteResetButton />
          </div>
        </>
      )}

      {dmTab === 'dossier' && <DmDossier inline initialTab="browse" />}
      {dmTab === 'forge' && <DmDossier inline initialTab="forge" />}
    </div>
  )
}

function DeleteResetButton() {
  const [armed, setArmed] = useState(false)
  return (
    <Btn kind={armed ? 'danger' : ''} onClick={() => {
      if (armed) { resetToSamples(); setArmed(false) } else { setArmed(true); setTimeout(() => setArmed(false), 3000) }
    }}>{armed ? 'Tap again: erase ALL & restore samples' : 'Reset to sample characters'}</Btn>
  )
}

function PlayerCard({ char, onOpen }) {
  const st = hpStatus(char.hp)
  const pct = clamp((num(char.hp.current) / Math.max(1, num(char.hp.max))) * 100, 0, 100)
  const standing = STANDINGS.find((s) => s.value === char.standing) || STANDINGS[2]
  const edit = (fn) => patchCharacter(char.id, fn)
  const stressTo = (n) => edit((d) => { const r = setStress(d, n); d.stress = r.stress; d.resolve = r.resolve })
  return (
    <article className={`pcard ${st.key}`}>
      <button className="pcard-main" onClick={onOpen}>
        <div className="pcard-top">
          <div className="avatar">{char.bio.portrait ? <img src={char.bio.portrait} alt="" /> : (char.name || '?')[0]}</div>
          <div>
            <b>{char.name}</b>
            <small>{[char.race, char.class, `Lv ${char.level}`].join(' · ')}</small>
            <small className="player">Player: {char.player || '—'}</small>
          </div>
          <span className={`badge ${st.key}`}>{st.label}</span>
        </div>
        <div className="mini-hp"><span className={st.key} style={{ width: `${pct}%` }} /><em>{char.hp.current} / {char.hp.max} HP{num(char.hp.temp) ? ` (+${char.hp.temp})` : ''}</em></div>
        <div className="pcard-stats">
          <div><b>{char.ac}</b><small>AC</small></div>
          <div><b>{char.stress}<i>/{STRESS_MAX}</i></b><small>Stress</small></div>
          <div><b>{char.resolve}<i>/{RESOLVE_MAX}</i></b><small>Resolve</small></div>
          <div className={`s${standing.value}`}><b>{standing.value > 0 ? '+' : ''}{standing.value}</b><small>{standing.label}</small></div>
        </div>
        {(char.conditions.length > 0 || char.features.afflictions.length > 0) && (
          <div className="pcard-tags">
            {char.conditions.map((c) => <span key={c} className="tag">{c}</span>)}
            {char.features.afflictions.map((a) => <span key={a.id} className="tag aff">☠ {a.name}</span>)}
          </div>
        )}
      </button>
      <div className="pcard-quick">
        <Btn kind="small danger" onClick={() => edit((d) => { d.hp = applyDamage(d.hp, 5) })}>−5 HP</Btn>
        <Btn kind="small good" onClick={() => edit((d) => { d.hp = applyHealing(d.hp, 5) })}>+5 HP</Btn>
        <Btn kind="small" onClick={() => stressTo(num(char.stress) + 1)}>＋ Stress</Btn>
        <Btn kind="small" onClick={() => stressTo(num(char.stress) - 1)}>− Stress</Btn>
      </div>
    </article>
  )
}

// ================= DM toolbox (shown above a player's sheet) =================
export function DmTools({ charId }) {
  const char = useCharacter(charId)
  const [open, setOpen] = useState(true)
  const [modal, setModal] = useState(null) // 'dossier' | 'spells' | 'abilities' | null
  const [flash, setFlash] = useState('')
  if (!char) return null
  const edit = (fn) => patchCharacter(charId, fn)
  const notify = (msg) => { setFlash(msg); setTimeout(() => setFlash(''), 3000) }
  return (
    <details className="dm-tools" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><span>🜲 DM Toolbox</span><small>{char.name}</small></summary>
      {flash && <div className="dossier-flash">{flash}</div>}
      <div className="tool dm-compendium-bar">
        <Btn kind="small good" onClick={() => setModal('dossier')}>📜 Equipment Dossier</Btn>
        <Btn kind="small" onClick={() => setModal('spells')}>✦ Grant Spell</Btn>
        <Btn kind="small" onClick={() => setModal('abilities')}>⚔ Grant Ability / Feat</Btn>
      </div>
      <AssignOwnerTool char={char} notify={notify} />
      <SpellcastingAccessTool char={char} edit={edit} />
      <StressTool char={char} edit={edit} />
      <StandingTool char={char} edit={edit} />
      <WealthTool char={char} edit={edit} />
      <GiveItemTool edit={edit} />
      <InventoryManager char={char} edit={edit} />
      <AfflictionTool char={char} edit={edit} />
      <SecretNotes charId={charId} />
      <div className="dm-danger">
        <DeleteBtn label="Delete this character" onConfirm={() => { deleteCharacter(charId); window.location.hash = '#/dm' }} />
      </div>
      {modal === 'dossier' && <DmDossier defaultCharId={charId} onClose={() => setModal(null)} />}
      {modal === 'spells' && (
        <SpellCompendiumModal
          title={`Grant Spell to ${char.name}`}
          existingNames={(char.magic?.spells || []).map((s) => s.name)}
          onClose={() => setModal(null)}
          onPick={(s) => {
            const already = (char.magic?.spells || []).some((x) => x.name.toLowerCase() === s.name.toLowerCase())
            edit((d) => {
              if (d.magic.enabled === null && !isCasterClass(d)) d.magic.enabled = true
              if (!already) {
                d.magic.spells.push({
                  id: uid(), name: s.name, level: s.level, school: s.school,
                  castTime: s.castTime, range: s.range, duration: s.duration, components: s.components,
                  prepared: true, desc: s.higherLevel ? `${s.desc}\n\nAt Higher Levels: ${s.higherLevel}` : s.desc,
                })
              }
            })
            notify(already ? `${char.name} already knows "${s.name}"` : `Granted "${s.name}" to ${char.name}`)
            setModal(null)
          }}
        />
      )}
      {modal === 'abilities' && (
        <AbilityCompendiumModal
          title={`Grant Ability / Feat to ${char.name}`}
          onClose={() => setModal(null)}
          onPick={(a) => {
            edit((d) => {
              const dest = a.kind === 'Feat' ? 'feats' : 'classFeatures'
              d.features[dest].push({ id: uid(), name: a.name, source: a.source, desc: a.desc })
            })
            notify(`Granted "${a.name}" to ${char.name}`)
            setModal(null)
          }}
        />
      )}
    </details>
  )
}

function SpellcastingAccessTool({ char, edit }) {
  const active = hasSpellcasting(char)
  const mode = char.magic?.enabled
  const autoCaster = isCasterClass(char)
  return (
    <Tool title={`Spellcasting & Grimoire (${active ? 'Unlocked' : 'Locked'})`}>
      <div className="seg">
        <button type="button" className={`seg-btn ${mode === null || mode === undefined ? 'on ammo-sufficient' : ''}`} onClick={() => edit((d) => { d.magic.enabled = null })}>
          Auto ({autoCaster ? 'Caster' : 'Non-Caster'})
        </button>
        <button type="button" className={`seg-btn ${mode === true ? 'on ammo-sufficient' : ''}`} onClick={() => edit((d) => { d.magic.enabled = true })}>
          DM Allow
        </button>
        <button type="button" className={`seg-btn ${mode === false ? 'on ammo-depleted' : ''}`} onClick={() => edit((d) => { d.magic.enabled = false })}>
          DM Lock
        </button>
      </div>
    </Tool>
  )
}

function Tool({ title, children }) {
  return <div className="tool"><h4>{title}</h4>{children}</div>
}

function AssignOwnerTool({ char, notify }) {
  const { profiles } = useAuth()
  return (
    <Tool title="Assigned Player Account">
      <Select
        value={char._ownerId || ''}
        onChange={async (v) => {
          await assignCharacterOwner(char.id, v)
          notify(v ? 'Player account assigned!' : 'Unassigned character.')
        }}
        options={[
          { value: '', label: '— Unassigned (DM only) —' },
          ...(profiles || []).map((p) => ({
            value: p.id,
            label: `${p.display_name || p.email} (${p.email})${p.role === 'dm' ? ' [DM]' : ''}`,
          })),
        ]}
      />
    </Tool>
  )
}

function StressTool({ char, edit }) {
  const go = (n) => edit((d) => { const r = setStress(d, n); d.stress = r.stress; d.resolve = r.resolve })
  return (
    <Tool title="Stress & Resolve">
      <div className="tool-row">
        <Btn kind="small" onClick={() => go(num(char.stress) - 1)}>− Stress</Btn>
        <b className="readout">Stress {char.stress}/{STRESS_MAX}</b>
        <Btn kind="danger small" onClick={() => go(num(char.stress) + 1)}>＋ Inflict</Btn>
        <Btn kind="small" onClick={() => go(0)}>Clear</Btn>
      </div>
      <div className="tool-row">
        <Btn kind="small" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) - 1, 0, RESOLVE_MAX) })}>− Resolve</Btn>
        <b className="readout">Resolve {char.resolve}/{RESOLVE_MAX}</b>
        <Btn kind="good small" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) + 1, 0, RESOLVE_MAX) })}>＋ Resolve</Btn>
      </div>
    </Tool>
  )
}

function StandingTool({ char, edit }) {
  return (
    <Tool title="Divine Favor & Standing">
      <div className="standing-track compact">
        {STANDINGS.map((s) => (
          <button key={s.value} type="button" className={`stand s${s.value} ${char.standing === s.value ? 'on' : ''}`} onClick={() => edit((d) => { d.standing = s.value })}>
            <b>{s.value > 0 ? '+' : ''}{s.value}</b><span>{s.label}</span>
          </button>
        ))}
      </div>
    </Tool>
  )
}

function WealthTool({ char, edit }) {
  const [amt, setAmt] = useState('')
  const n = num(amt)
  const change = (delta) => { edit((d) => { d.gear.septims = Math.max(0, num(d.gear.septims) + delta) }); setAmt('') }
  return (
    <Tool title={`Septims (${char.gear.septims})`}>
      <div className="tool-row">
        <Field className="amount" type="number" value={amt} onChange={setAmt} placeholder="Amount" />
        <Btn kind="good small" disabled={!n} onClick={() => change(n)}>Give</Btn>
        <Btn kind="danger small" disabled={!n} onClick={() => change(-n)}>Take</Btn>
      </div>
    </Tool>
  )
}

function GiveItemTool({ edit }) {
  const [where, setWhere] = useState('backpack')
  const [name, setName] = useState('')
  const [qty, setQty] = useState(1)
  const [weight, setWeight] = useState(1)
  const [size, setSize] = useState('Common')
  const [filled, setFilled] = useState(false)
  const give = () => {
    const q = Math.max(1, num(qty, 1))
    if (where === 'soulGems') {
      edit((d) => { d.gear.soulGems.push({ id: uid(), name: `${size} Soul Gem`, size, filled, soul: '', qty: q, weight: 0.5 }) })
    } else {
      if (!name.trim()) return
      edit((d) => { d.gear[where].push({ id: uid(), name: name.trim(), qty: q, weight: num(weight), notes: 'From the DM' }) })
    }
    setName('')
    setQty(1)
  }
  return (
    <Tool title="Give Item / Soul Gem">
      <div className="grid2">
        <Select label="Into" value={where} onChange={setWhere} options={[{ value: 'backpack', label: 'Backpack' }, { value: 'consumables', label: 'Consumables' }, { value: 'soulGems', label: 'Soul Gems' }]} />
        <Field label="Qty" type="number" value={qty} onChange={setQty} />
        {where === 'soulGems' ? (
          <>
            <Select label="Size" value={size} onChange={setSize} options={SOUL_GEM_SIZES} />
            <label className="check"><input type="checkbox" checked={filled} onChange={(e) => setFilled(e.target.checked)} /><span>Filled</span></label>
          </>
        ) : (
          <>
            <Field className="span2" label="Item name" value={name} onChange={setName} placeholder="e.g. Potion of Healing" />
            <Field label="Weight each (lb)" type="number" value={weight} onChange={setWeight} />
          </>
        )}
      </div>
      <Btn kind="add" onClick={give}>Give to player</Btn>
    </Tool>
  )
}

function InventoryManager({ char, edit }) {
  const groups = [
    ['backpack', 'Backpack'], ['consumables', 'Consumables'], ['soulGems', 'Soul Gems'],
    ['armor', 'Armor'], ['weapons', 'Weapons'], ['relics', 'Relics'],
  ]
  return (
    <Tool title="Remove from inventory">
      {groups.map(([key, label]) => char.gear[key].length > 0 && (
        <div key={key} className="inv-group">
          <h5>{label}</h5>
          {char.gear[key].map((it) => (
            <div className="inv-row" key={it.id}>
              <span>{it.name}{it.qty !== undefined && num(it.qty) !== 1 ? ` ×${it.qty}` : ''}{key === 'soulGems' ? (it.filled ? ' (filled)' : ' (empty)') : ''}</span>
              {it.qty !== undefined && num(it.qty) > 1 && <Btn kind="small" onClick={() => edit((d) => { const x = d.gear[key].find((y) => y.id === it.id); if (x) x.qty = num(x.qty) - 1 })}>−1</Btn>}
              <DeleteBtn onConfirm={() => edit((d) => { d.gear[key] = d.gear[key].filter((y) => y.id !== it.id); if (key === 'weapons') syncAllWeaponsToAttacks(d) })} />
            </div>
          ))}
        </div>
      ))}
    </Tool>
  )
}

function AfflictionTool({ char, edit }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  return (
    <Tool title="Afflictions">
      {char.features.afflictions.map((a) => (
        <div className="inv-row" key={a.id}>
          <span>☠ {a.name}</span>
          <DeleteBtn label="Clear" onConfirm={() => edit((d) => { d.features.afflictions = d.features.afflictions.filter((x) => x.id !== a.id) })} />
        </div>
      ))}
      {char.features.afflictions.length === 0 && <p className="empty">None active.</p>}
      <div className="grid2">
        <Field className="span2" label="Inflict affliction" value={name} onChange={setName} placeholder="e.g. Sanguine Vampirism" />
        <TextArea className="span2" label="Effect" rows={2} value={desc} onChange={setDesc} />
      </div>
      <Btn kind="danger" onClick={() => { if (!name.trim()) return; edit((d) => { d.features.afflictions.push({ ...blank.affliction(), name: name.trim(), source: 'DM', desc }) }); setName(''); setDesc('') }}>Inflict</Btn>
    </Tool>
  )
}

function SecretNotes({ charId }) {
  const note = useSecretNote(charId)
  return (
    <Tool title="🔒 DM-Only Secret Notes">
      <TextArea rows={5} value={note} onChange={(v) => setSecretNote(charId, v)} placeholder="Only you can see this. Players never do." className="secret" />
    </Tool>
  )
}
