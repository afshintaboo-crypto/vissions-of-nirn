// ---------------------------------------------------------------
// DmPanel.jsx - Dungeon Master Sanctum Dashboard & Live Toolbox
// ---------------------------------------------------------------
import React, { useState } from 'react'
import {
  useAuth, useCharacters, useCharacter, useSecretNote, setSecretNote,
  patchCharacter, createCharacter, deleteCharacter, resetToSamples, assignCharacterOwner,
} from './store.js'
import { Field, Select, TextArea, Btn, DeleteBtn, Badge, ConfirmDialog, EmptyState, Divider } from './ui.jsx'
import { Icon } from './icons.jsx'
import { DmDossier } from './DmDossier.jsx'
import DmSpellAdmin from './DmSpellAdmin.jsx'
import { SpellCompendiumModal, AbilityCompendiumModal } from './CompendiumModal.jsx'
import {
  hpStatus, setStress, STANDINGS, STRESS_MAX, RESOLVE_MAX, SOUL_GEM_SIZES,
  blank, num, clamp, uid, applyDamage, applyHealing, hasSpellcasting,
  isCasterClass, syncAllWeaponsToAttacks,
} from './model.js'

// ================= Live Party Dashboard =================
export function DmDashboard({ onOpen, onHome }) {
  const chars = useCharacters()
  const [dmTab, setDmTab] = useState('party') // 'party' | 'dossier' | 'forge'
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="shell">
      <header className="app-bar">
        <div className="app-bar-inner">
          <div className="app-bar-left">
            <button type="button" className="back-btn" onClick={onHome} aria-label="Home">
              <Icon name="back" size={18} />
            </button>
            <div className="app-bar-titles">
              <h1>Dungeon Master Sanctum</h1>
              <small>Campaign Command &amp; Live Party Roster</small>
            </div>
          </div>
          <div className="app-bar-right">
            <span className="live-pill">
              <span className="live-dot" />
              <span>Live Sync</span>
            </span>
          </div>
        </div>

        <nav className="sheet-tabs" aria-label="Dungeon Master sections" role="tablist">
          <div className="sheet-tabs-inner">
            <button
              type="button"
              role="tab"
              aria-selected={dmTab === 'party'}
              className={`sheet-tab ${dmTab === 'party' ? 'on' : ''}`}
              onClick={() => setDmTab('party')}
            >
              <Icon name="combat" size={15} />
              <span>Party ({chars.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dmTab === 'dossier'}
              className={`sheet-tab ${dmTab === 'dossier' ? 'on' : ''}`}
              onClick={() => setDmTab('dossier')}
            >
              <Icon name="journal" size={15} />
              <span>Equipment Dossier</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dmTab === 'forge'}
              className={`sheet-tab ${dmTab === 'forge' ? 'on' : ''}`}
              onClick={() => setDmTab('forge')}
            >
              <Icon name="forge" size={15} />
              <span>Forge Item</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dmTab === 'spells'}
              className={`sheet-tab ${dmTab === 'spells' ? 'on' : ''}`}
              onClick={() => setDmTab('spells')}
            >
              <Icon name="grimoire" size={15} />
              <span>Spell Archive</span>
            </button>
          </div>
        </nav>
      </header>

      <main className="page wide-page">
        {dmTab === 'party' && (
          <>
            <div className="dm-intro-bar">
              <p className="muted-inline">Welcome, Afshin. Select any adventurer to inspect their full sheet and DM Toolbox.</p>
              <div className="row-inline">
                <Btn kind="gold small" icon="plus" onClick={async () => { const id = await createCharacter(); onOpen(id) }}>
                  New Character
                </Btn>
                <Btn kind="ghost small" icon="reset" onClick={() => setConfirmReset(true)}>
                  Restore Samples
                </Btn>
              </div>
            </div>

            {chars.length === 0 ? (
              <div className="panel">
                <EmptyState
                  icon="crown"
                  title="No adventurers in your campaign yet"
                  hint="Seed the 5 Elder Scrolls sample characters or forge a brand-new hero."
                  action={
                    <div className="row-inline">
                      <Btn kind="gold" icon="combat" onClick={resetToSamples}>Load 5 Sample Characters</Btn>
                      <Btn kind="ghost" icon="plus" onClick={async () => { const id = await createCharacter(); onOpen(id) }}>Create Character</Btn>
                    </div>
                  }
                />
              </div>
            ) : (
              <div className="dm-grid">
                {chars.map((c) => <PlayerCard key={c.id} char={c} onOpen={() => onOpen(c.id)} />)}
              </div>
            )}

            <ConfirmDialog
              open={confirmReset}
              danger
              title="Restore Sample Characters?"
              message="This will upsert the 5 sample Elder Scrolls characters and sample DM notes into your Supabase database. Existing sample IDs will be overwritten."
              confirmLabel="Restore Samples"
              onCancel={() => setConfirmReset(false)}
              onConfirm={() => { setConfirmReset(false); resetToSamples() }}
            />
          </>
        )}

        {dmTab === 'dossier' && <DmDossier inline initialTab="browse" />}
        {dmTab === 'forge' && <DmDossier inline initialTab="forge" />}
        {dmTab === 'spells' && <DmSpellAdmin />}
      </main>
    </div>
  )
}

function PlayerCard({ char, onOpen }) {
  const st = hpStatus(char.hp)
  const pct = clamp((num(char.hp.current) / Math.max(1, num(char.hp.max))) * 100, 0, 100)
  const standing = STANDINGS.find((s) => s.value === char.standing) || STANDINGS[2]
  const edit = (fn) => patchCharacter(char.id, fn)
  const stressTo = (n) => edit((d) => { const r = setStress(d, n); d.stress = r.stress; d.resolve = r.resolve })

  return (
    <article className={`pcard state-${st.key}`}>
      <button type="button" className="pcard-main" onClick={onOpen}>
        <div className="pcard-top">
          <div className="avatar md">
            {char.bio?.portrait ? <img src={char.bio.portrait} alt="" /> : <span>{(char.name || '?')[0]}</span>}
          </div>
          <div className="pcard-id">
            <b>{char.name || 'Unnamed'}</b>
            <small>{[char.race, char.class, `Lv ${char.level}`].filter(Boolean).join(' · ')}</small>
            <small className="muted">Player: {char.player || 'Unassigned'}</small>
          </div>
          <Badge tone={st.key === 'healthy' ? 'good' : st.key === 'bloodied' ? 'warn' : 'danger'}>
            {st.label}
          </Badge>
        </div>

        <div className="pcard-hp-wrap">
          <div className="pcard-hp-track">
            <span className={`fill state-${st.key}`} style={{ width: `${pct}%` }} />
          </div>
          <span className="pcard-hp-text num">
            {char.hp.current} / {char.hp.max} HP{num(char.hp.temp) > 0 ? ` (+${char.hp.temp})` : ''}
          </span>
        </div>

        <div className="pcard-stats num">
          <div className="pstat"><b>{char.ac}</b><small>AC</small></div>
          <div className="pstat"><b>{char.stress}<i>/{STRESS_MAX}</i></b><small>Stress</small></div>
          <div className="pstat"><b>{char.resolve}<i>/{RESOLVE_MAX}</i></b><small>Resolve</small></div>
          <div className={`pstat stand-${standing.value}`}>
            <b>{standing.value > 0 ? '+' : ''}{standing.value}</b>
            <small>{standing.label}</small>
          </div>
        </div>

        {((char.conditions?.length || 0) > 0 || (char.features?.afflictions?.length || 0) > 0) && (
          <div className="pcard-tags">
            {(char.conditions || []).map((c) => <Badge key={c} tone="warn">{c}</Badge>)}
            {(char.features?.afflictions || []).map((a) => <Badge key={a.id} tone="danger" icon="skull">{a.name}</Badge>)}
          </div>
        )}
      </button>

      <div className="pcard-quick">
        <Btn kind="danger small" onClick={() => edit((d) => { d.hp = applyDamage(d.hp, 5) })}>−5 HP</Btn>
        <Btn kind="good small" onClick={() => edit((d) => { d.hp = applyHealing(d.hp, 5) })}>+5 HP</Btn>
        <Btn kind="ghost small" onClick={() => stressTo(num(char.stress) + 1)}>+ Stress</Btn>
        <Btn kind="ghost small" onClick={() => stressTo(num(char.stress) - 1)}>− Stress</Btn>
      </div>
    </article>
  )
}

// ================= DM Toolbox (collapsible command deck above a player's sheet) =================
export function DmTools({ charId }) {
  const char = useCharacter(charId)
  const [open, setOpen] = useState(false)
  const [modal, setModal] = useState(null) // 'dossier' | 'spells' | 'abilities' | null
  const [flash, setFlash] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!char) return null
  const edit = (fn) => patchCharacter(charId, fn)
  const notify = (msg) => { setFlash(msg); setTimeout(() => setFlash(''), 3200) }

  return (
    <section className={`panel dm-toolbox ${open ? 'open' : ''}`}>
      <header className="dm-toolbox-bar">
        <button type="button" className="dm-toolbox-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <Icon name="crown" size={16} className="txt-gold" />
          <span className="dm-toolbox-title">DM Toolbox</span>
          <small className="muted-inline">{char.name}</small>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={15} className="ml-auto" />
        </button>

        <div className="dm-quick-grants">
          <Btn kind="gold small" icon="journal" onClick={() => setModal('dossier')}>Dossier</Btn>
          <Btn kind="ghost small" icon="magicka" onClick={() => setModal('spells')}>Grant Spell</Btn>
          <Btn kind="ghost small" icon="award" onClick={() => setModal('abilities')}>Grant Ability</Btn>
        </div>
      </header>

      {flash && (
        <div className="alert-box good mx-md mb-sm">
          <Icon name="checkCircle" size={14} /> {flash}
        </div>
      )}

      {open && (
        <div className="dm-toolbox-grid">
          <AssignOwnerTool char={char} notify={notify} />
          <SpellcastingAccessTool char={char} edit={edit} />
          <StressTool char={char} edit={edit} />
          <StandingTool char={char} edit={edit} />
          <WealthTool char={char} edit={edit} />
          <GiveItemTool edit={edit} />
          <InventoryManager char={char} edit={edit} />
          <AfflictionTool char={char} edit={edit} />
          <SecretNotes charId={charId} />

          <div className="dm-danger-zone span-full">
            <Divider />
            <div className="dm-danger-row">
              <small className="muted-inline">Permanently remove this character sheet from Supabase.</small>
              <Btn kind="danger small" icon="trash" onClick={() => setConfirmDelete(true)}>
                Delete Character
              </Btn>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        danger
        title={`Delete ${char.name}?`}
        message="This permanently deletes the character sheet and cannot be undone."
        confirmLabel="Delete Permanently"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false)
          deleteCharacter(charId)
          window.location.hash = '#/dm'
        }}
      />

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
    </section>
  )
}

function Tool({ title, icon, className = '', children }) {
  return (
    <div className={`dm-tool ${className}`}>
      <h4>
        {icon && <Icon name={icon} size={13} className="txt-gold" />}
        <span>{title}</span>
      </h4>
      {children}
    </div>
  )
}

function SpellcastingAccessTool({ char, edit }) {
  const active = hasSpellcasting(char)
  const mode = char.magic?.enabled
  const autoCaster = isCasterClass(char)
  return (
    <Tool title={`Spellcasting (${active ? 'Unlocked' : 'Locked'})`} icon={active ? 'unlock' : 'lock'}>
      <div className="seg mini-seg">
        <button type="button" className={`seg-btn ${mode === null || mode === undefined ? 'on' : ''}`} onClick={() => edit((d) => { d.magic.enabled = null })}>
          Auto ({autoCaster ? 'Caster' : 'Martial'})
        </button>
        <button type="button" className={`seg-btn ${mode === true ? 'on' : ''}`} onClick={() => edit((d) => { d.magic.enabled = true })}>
          Allow
        </button>
        <button type="button" className={`seg-btn ${mode === false ? 'on' : ''}`} onClick={() => edit((d) => { d.magic.enabled = false })}>
          Lock
        </button>
      </div>
    </Tool>
  )
}

function AssignOwnerTool({ char, notify }) {
  const { profiles } = useAuth()
  const players = (profiles || []).filter((p) => p.role !== 'dm')
  return (
    <Tool title="Assigned Player Account" icon="userCheck">
      <Select
        value={char._ownerId || ''}
        onChange={async (v) => {
          await assignCharacterOwner(char.id, v)
          notify(v ? 'Player account assigned.' : 'Character unassigned.')
        }}
        options={[
          { value: '', label: '— Unassigned (DM only) —' },
          ...players.map((p) => ({ value: p.id, label: p.name })),
        ]}
      />
    </Tool>
  )
}

function StressTool({ char, edit }) {
  const go = (n) => edit((d) => { const r = setStress(d, n); d.stress = r.stress; d.resolve = r.resolve })
  return (
    <Tool title="Stress & Resolve" icon="stress">
      <div className="tool-row">
        <Btn kind="ghost small" onClick={() => go(num(char.stress) - 1)}>−1</Btn>
        <b className="readout num">Stress {char.stress}/{STRESS_MAX}</b>
        <Btn kind="danger small" onClick={() => go(num(char.stress) + 1)}>+ Inflict</Btn>
        <Btn kind="ghost small" onClick={() => go(0)}>Clear</Btn>
      </div>
      <div className="tool-row mt-xs">
        <Btn kind="ghost small" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) - 1, 0, RESOLVE_MAX) })}>−1</Btn>
        <b className="readout num">Resolve {char.resolve}/{RESOLVE_MAX}</b>
        <Btn kind="good small" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) + 1, 0, RESOLVE_MAX) })}>+1</Btn>
      </div>
    </Tool>
  )
}

function StandingTool({ char, edit }) {
  return (
    <Tool title="Divine Favor & Standing" icon="shrine">
      <div className="standing-track compact">
        {STANDINGS.map((s) => (
          <button
            key={s.value}
            type="button"
            className={`stand s${s.value} ${char.standing === s.value ? 'on' : ''}`}
            onClick={() => edit((d) => { d.standing = s.value })}
          >
            <b className="num">{s.value > 0 ? '+' : ''}{s.value}</b>
            <span>{s.label}</span>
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
    <Tool title={`Septims (${num(char.gear.septims).toLocaleString()})`} icon="septim">
      <div className="tool-row">
        <Field className="grow" type="number" value={amt} onChange={setAmt} placeholder="Amount" />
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
    <Tool title="Quick Grant Item / Soul Gem" icon="package">
      <div className="grid2">
        <Select
          label="Destination"
          value={where}
          onChange={setWhere}
          options={[
            { value: 'backpack', label: 'Backpack' },
            { value: 'consumables', label: 'Consumables' },
            { value: 'soulGems', label: 'Soul Gems' },
          ]}
        />
        <Field label="Qty" type="number" value={qty} onChange={setQty} />
        {where === 'soulGems' ? (
          <>
            <Select label="Gem Size" value={size} onChange={setSize} options={SOUL_GEM_SIZES} />
            <label className="check">
              <input type="checkbox" checked={filled} onChange={(e) => setFilled(e.target.checked)} />
              <span>Filled</span>
            </label>
          </>
        ) : (
          <>
            <Field className="span2" label="Item Name" value={name} onChange={setName} placeholder="e.g. Potion of Healing" />
            <Field label="Weight (lb)" type="number" value={weight} onChange={setWeight} />
          </>
        )}
      </div>
      <Btn kind="gold small" icon="plus" className="mt-xs" onClick={give}>Give to Player</Btn>
    </Tool>
  )
}

function InventoryManager({ char, edit }) {
  const groups = [
    ['backpack', 'Backpack'], ['consumables', 'Consumables'], ['soulGems', 'Soul Gems'],
    ['armor', 'Armor'], ['weapons', 'Weapons'], ['relics', 'Relics'],
  ]
  const hasAny = groups.some(([k]) => (char.gear[k] || []).length > 0)
  return (
    <Tool title="Remove from Inventory" icon="inventory">
      {!hasAny && <p className="muted-inline">Inventory is empty.</p>}
      <div className="dm-inv-scroll">
        {groups.map(([key, label]) => char.gear[key]?.length > 0 && (
          <div key={key} className="inv-group">
            <h5>{label}</h5>
            {char.gear[key].map((it) => (
              <div className="inv-row" key={it.id}>
                <span>
                  {it.name}
                  {it.qty !== undefined && num(it.qty) !== 1 ? ` ×${it.qty}` : ''}
                  {key === 'soulGems' ? (it.filled ? ' (filled)' : ' (empty)') : ''}
                </span>
                <div className="row-inline">
                  {it.qty !== undefined && num(it.qty) > 1 && (
                    <Btn kind="ghost small" onClick={() => edit((d) => { const x = d.gear[key].find((y) => y.id === it.id); if (x) x.qty = num(x.qty) - 1 })}>−1</Btn>
                  )}
                  <DeleteBtn iconOnly onConfirm={() => edit((d) => { d.gear[key] = d.gear[key].filter((y) => y.id !== it.id); if (key === 'weapons') syncAllWeaponsToAttacks(d) })} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Tool>
  )
}

function AfflictionTool({ char, edit }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  return (
    <Tool title="Afflictions & Curses" icon="skull">
      {(char.features.afflictions || []).map((a) => (
        <div className="inv-row" key={a.id}>
          <span className="txt-health"><Icon name="skull" size={12} /> {a.name}</span>
          <DeleteBtn label="Clear" onConfirm={() => edit((d) => { d.features.afflictions = d.features.afflictions.filter((x) => x.id !== a.id) })} />
        </div>
      ))}
      {char.features.afflictions.length === 0 && <p className="muted-inline">None active.</p>}
      <div className="stack-xs mt-xs">
        <Field label="Inflict Affliction" value={name} onChange={setName} placeholder="e.g. Sanguine Vampirism" />
        <TextArea label="Effect" rows={2} value={desc} onChange={setDesc} />
        <Btn
          kind="danger small"
          icon="skull"
          disabled={!name.trim()}
          onClick={() => {
            edit((d) => { d.features.afflictions.push({ ...blank.affliction(), name: name.trim(), source: 'DM', desc }) })
            setName('')
            setDesc('')
          }}
        >
          Inflict
        </Btn>
      </div>
    </Tool>
  )
}

function SecretNotes({ charId }) {
  const note = useSecretNote(charId)
  return (
    <Tool title="DM-Only Secret Notes" icon="lock" className="span-full">
      <TextArea
        rows={4}
        value={note}
        onChange={(v) => setSecretNote(charId, v)}
        placeholder="Private campaign hooks and secrets. Players never see this."
        className="secret-area"
      />
    </Tool>
  )
}
