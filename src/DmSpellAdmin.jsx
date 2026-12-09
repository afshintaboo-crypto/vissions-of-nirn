// ---------------------------------------------------------------
// DmSpellAdmin.jsx - DM-Only Spell Archive, Homebrew Approval,
// Campaign Overrides, Secret Spells, Granting, Import/Export & Audit
// ---------------------------------------------------------------
import React, { useMemo, useRef, useState } from 'react'
import { useDb } from './db.js'
import {
  useCharacters, useSpellAdmin, patchCharacter,
  saveCustomSpell, deleteCustomSpell, saveSpellOverride,
  clearSpellOverride, bulkUpdateSpellStatus,
} from './store.js'
import { Btn, Field, Select, TextArea, SearchInput, Badge, EmptyState, DeleteBtn } from './ui.jsx'
import { Icon, SpellIcon } from './icons.jsx'
import SpellDetailPanel from './arcane/SpellDetailPanel.jsx'
import { uid, num, blank, isCasterClass } from './model.js'
import {
  DND_SCHOOLS, ALL_ES_SCHOOLS, HOMEBREW_STATUSES, resolveSpellCatalog,
} from './spellRules.js'

const ALL_CLASSES = ['Artificer', 'Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger', 'Sorcerer', 'Warlock', 'Wizard']

export default function DmSpellAdmin() {
  const { data: baseSpells, loading } = useDb('spells', true)
  const { customSpells, overrides, auditLog } = useSpellAdmin()
  const chars = useCharacters()
  const importRef = useRef(null)

  const [view, setView] = useState('archive') // 'archive' | 'editor' | 'audit'
  const [q, setQ] = useState('')
  const [origin, setOrigin] = useState('all') // 'all' | 'official' | 'homebrew' | 'third_party' | 'custom' | 'overridden'
  const [statusFilter, setStatusFilter] = useState('all')
  const [lvl, setLvl] = useState('all')
  const [limit, setLimit] = useState(50)
  const [selectedId, setSelectedId] = useState(null)
  const [selectedBulk, setSelectedBulk] = useState(new Set())
  const [targetCharId, setTargetCharId] = useState(chars[0]?.id || '')
  const [flash, setFlash] = useState('')

  // Editor state (either creating/editing a custom spell OR overriding an official spell)
  const [editMode, setEditMode] = useState(null) // { kind: 'custom' | 'override', spell }

  const notify = (msg) => { setFlash(msg); setTimeout(() => setFlash(''), 3400) }

  const catalog = useMemo(
    () => resolveSpellCatalog(baseSpells || [], { customSpells, overrides, isDm: true }),
    [baseSpells, customSpells, overrides]
  )

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return catalog.filter((sp) => {
      if (origin === 'official' && sp.origin !== 'official') return false
      if (origin === 'homebrew' && sp.origin !== 'homebrew') return false
      if (origin === 'third_party' && sp.origin !== 'third_party') return false
      if (origin === 'custom' && !sp.id.startsWith('spell_custom_')) return false
      if (origin === 'overridden' && !sp._hasOverride) return false
      if (statusFilter !== 'all' && (sp.approvalStatus || 'Approved') !== statusFilter) return false
      if (lvl !== 'all' && String(num(sp.level)) !== lvl) return false
      if (!needle) return true
      return (
        (sp.name || '').toLowerCase().includes(needle) ||
        (sp.school || '').toLowerCase().includes(needle) ||
        (sp.source || '').toLowerCase().includes(needle) ||
        (sp.esSchools || []).some((x) => x.toLowerCase().includes(needle)) ||
        (sp.desc || '').toLowerCase().includes(needle)
      )
    })
  }, [catalog, q, origin, statusFilter, lvl])

  const activeSpell = useMemo(() => {
    if (!selectedId) return filtered[0] || null
    return filtered.find((s) => s.id === selectedId) || filtered[0] || null
  }, [filtered, selectedId])

  const openNewCustom = (template = null) => {
    const base = template ? {
      ...template,
      id: `spell_custom_${uid()}`,
      name: `${template.name} (Variant)`,
      origin: 'homebrew',
      approvalStatus: 'Approved',
      source: 'DM Campaign Homebrew',
    } : {
      id: `spell_custom_${uid()}`,
      name: '',
      level: 1,
      school: 'Evocation',
      esSchools: ['Destruction'],
      classes: ['Wizard', 'Sorcerer'],
      castTime: '1 action',
      range: '60 feet',
      duration: 'Instantaneous',
      components: 'V, S',
      concentration: false,
      ritual: false,
      damage: '',
      damageTypes: [],
      save: '',
      desc: '',
      higherLevel: '',
      source: 'DM Campaign Homebrew',
      origin: 'homebrew',
      approvalStatus: 'Approved',
      hidden: false,
      dmRestricted: false,
      balanceNotes: '',
    }
    setEditMode({ kind: 'custom', spell: base })
    setView('editor')
  }

  const openOverride = (sp) => {
    if (sp.id.startsWith('spell_custom_')) {
      setEditMode({ kind: 'custom', spell: { ...sp } })
    } else {
      setEditMode({ kind: 'override', spell: { ...sp } })
    }
    setView('editor')
  }

  const grantToCharacter = (sp) => {
    const cid = targetCharId || chars[0]?.id
    if (!cid) return
    const cName = chars.find((c) => c.id === cid)?.name || 'Character'
    patchCharacter(cid, (d) => {
      if (d.magic.enabled === null && !isCasterClass(d)) d.magic.enabled = true
      const exists = d.magic.spells.some((x) => x.name.toLowerCase() === sp.name.toLowerCase())
      if (!exists) {
        d.magic.spells.push({
          ...blank.spell(),
          id: uid(),
          spellId: sp.id,
          name: sp.name,
          level: sp.level,
          school: sp.school,
          esSchools: sp.esSchools || [],
          castTime: sp.castTime,
          range: sp.range,
          duration: sp.duration,
          components: sp.components,
          concentration: !!sp.concentration,
          ritual: !!sp.ritual,
          damage: sp.damage || '',
          damageTypes: sp.damageTypes || [],
          save: sp.save || '',
          prepared: true,
          origin: 'campaign',
          source: sp.source || '',
          desc: sp.desc || '',
          higherLevel: sp.higherLevel || '',
        })
      }
    })
    notify(`Granted "${sp.name}" to ${cName}.`)
  }

  const quickStatus = async (sp, status) => {
    if (sp.id.startsWith('spell_custom_')) {
      await saveCustomSpell({ ...sp, approvalStatus: status }, `Set Status: ${status}`)
    } else {
      await saveSpellOverride(sp.id, { approvalStatus: status, dmRestricted: status === 'Restricted' || status === 'Rejected' }, sp.name, `Status → ${status}`)
    }
    notify(`"${sp.name}" marked as ${status}.`)
  }

  const toggleHidden = async (sp) => {
    const nextHidden = !sp.hidden
    if (sp.id.startsWith('spell_custom_')) {
      await saveCustomSpell({ ...sp, hidden: nextHidden }, nextHidden ? 'Hide Secret Spell' : 'Reveal Spell')
    } else {
      await saveSpellOverride(sp.id, { hidden: nextHidden }, sp.name, nextHidden ? 'Hidden from players' : 'Visible to players')
    }
    notify(nextHidden ? `"${sp.name}" hidden from players.` : `"${sp.name}" revealed to players.`)
  }

  const toggleBulk = (id) => {
    setSelectedBulk((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const applyBulk = async (status) => {
    const targets = catalog.filter((s) => selectedBulk.has(s.id))
    if (!targets.length) return
    await bulkUpdateSpellStatus(targets, status)
    setSelectedBulk(new Set())
    notify(`Updated ${targets.length} spells to "${status}".`)
  }

  const exportSpellsJson = () => {
    const payload = { exportedAt: new Date().toISOString(), customSpells, overrides }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'nirn-dm-spells-export.json'
    a.click()
    URL.revokeObjectURL(url)
    notify('Exported DM custom spells and overrides JSON.')
  }

  const importSpellsJson = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      let count = 0
      for (const cs of data.customSpells || []) {
        await saveCustomSpell(cs, 'Import Custom Spell')
        count++
      }
      for (const [id, ov] of Object.entries(data.overrides || {})) {
        await saveSpellOverride(id, ov, ov.name || id, 'Imported override')
        count++
      }
      notify(`Imported ${count} spell records cleanly.`)
    } catch (err) {
      notify(`Import failed: ${err.message}`)
    }
    e.target.value = ''
  }

  return (
    <div className="stack-md">
      {/* Top DM Spell Admin Controls */}
      <div className="panel arcane-filter-panel">
        <div className="grimoire-head-top">
          <div>
            <h3 className="grimoire-title">Dungeon Master Spell Archive</h3>
            <p className="muted-inline num">
              {catalog.length.toLocaleString()} total spells · {Object.keys(overrides).length} overrides · {customSpells.length} custom spells
            </p>
          </div>
          <div className="row-inline">
            <Btn kind={view === 'archive' ? 'gold small' : 'ghost small'} icon="grimoire" onClick={() => setView('archive')}>
              Archive
            </Btn>
            <Btn kind="gold small" icon="plus" onClick={() => openNewCustom(null)}>
              New Custom Spell
            </Btn>
            <Btn kind={view === 'audit' ? 'gold small' : 'ghost small'} icon="history" onClick={() => setView('audit')}>
              Audit Log ({auditLog.length})
            </Btn>
            <Btn kind="ghost small" icon="download" onClick={exportSpellsJson} title="Export custom spells & overrides">Export</Btn>
            <input ref={importRef} type="file" accept="application/json" hidden onChange={importSpellsJson} />
            <Btn kind="ghost small" icon="fileUp" onClick={() => importRef.current?.click()} title="Import JSON">Import</Btn>
          </div>
        </div>

        {flash && (
          <div className="alert-box good mt-xs">
            <Icon name="checkCircle" size={14} /> {flash}
          </div>
        )}
      </div>

      {view === 'archive' && (
        <>
          <div className="panel arcane-filter-panel">
            <div className="arcane-search-row">
              <SearchInput value={q} onChange={(v) => { setQ(v); setLimit(50) }} placeholder="Search all 1,500+ spells (official, homebrew, 3rd-party, hidden)…" className="grow" />
              <select className="compact-select" value={origin} onChange={(e) => { setOrigin(e.target.value); setLimit(50) }}>
                <option value="all">All Origins</option>
                <option value="official">Official 5e (2014)</option>
                <option value="homebrew">Elder Scrolls Homebrew</option>
                <option value="third_party">3rd-Party OGL</option>
                <option value="custom">DM Custom Spells</option>
                <option value="overridden">DM Overridden</option>
              </select>
              <select className="compact-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setLimit(50) }}>
                <option value="all">All Statuses</option>
                {HOMEBREW_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select className="compact-select" value={lvl} onChange={(e) => { setLvl(e.target.value); setLimit(50) }}>
                <option value="all">All Levels</option>
                <option value="0">Cantrip</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={String(n)}>Lv {n}</option>)}
              </select>
            </div>

            <div className="dm-spell-grant-row mt-xs">
              <div className="row-inline">
                <span className="muted-inline">Grant target:</span>
                <select className="compact-select" value={targetCharId} onChange={(e) => setTargetCharId(e.target.value)}>
                  {chars.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.class || 'Adventurer'})</option>)}
                </select>
              </div>
              {selectedBulk.size > 0 && (
                <div className="row-inline">
                  <Badge tone="gold">{selectedBulk.size} selected</Badge>
                  <Btn kind="good small" onClick={() => applyBulk('Approved')}>Bulk Approve</Btn>
                  <Btn kind="danger small" onClick={() => applyBulk('Restricted')}>Bulk Restrict</Btn>
                  <Btn kind="ghost small" onClick={() => setSelectedBulk(new Set())}>Clear</Btn>
                </div>
              )}
            </div>
          </div>

          <div className="arcane-split">
            <div className="arcane-list-col">
              {loading ? (
                <div className="panel loading-strip"><Icon name="refresh" size={16} className="spin" /> Loading Spell Archive…</div>
              ) : (
                <div className="spell-list-rows">
                  {filtered.slice(0, limit).map((sp) => {
                    const isSel = activeSpell?.id === sp.id
                    return (
                      <div
                        key={sp.id}
                        className={`sl-row ${isSel ? 'selected' : ''}`}
                        onClick={() => setSelectedId(sp.id)}
                      >
                        <input
                          type="checkbox"
                          checked={selectedBulk.has(sp.id)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleBulk(sp.id)}
                          aria-label={`Select ${sp.name} for bulk action`}
                        />
                        <div className="sl-ico"><SpellIcon spell={sp} size={15} /></div>
                        <div className="sl-main">
                          <div className="sl-top">
                            <b>{sp.name}</b>
                            <span className="sl-lvl num">{num(sp.level) === 0 ? 'C' : `Lv ${sp.level}`}</span>
                            {sp.hidden && <Icon name="eyeOff" size={12} className="txt-danger" title="Hidden from players" />}
                            {sp._hasOverride && <span className="sl-flag hb">MOD</span>}
                          </div>
                          <small className="sl-meta">
                            {sp.school} · {sp.source} · {sp.approvalStatus || 'Approved'}
                          </small>
                        </div>
                        <div className="sl-action" onClick={(e) => e.stopPropagation()}>
                          <Btn kind="ghost small" icon="plus" onClick={() => grantToCharacter(sp)}>Grant</Btn>
                        </div>
                      </div>
                    )
                  })}
                  {filtered.length === 0 && (
                    <div className="panel">
                      <EmptyState icon="search" title="No spells match your filter" hint="Adjust the origin, status, level, or search filter." />
                    </div>
                  )}
                  {filtered.length > limit && (
                    <Btn kind="add" onClick={() => setLimit((n) => n + 50)}>
                      Show More ({(filtered.length - limit).toLocaleString()} remaining)
                    </Btn>
                  )}
                </div>
              )}
            </div>

            <div className="arcane-detail-col">
              {activeSpell && (
                <div className="dm-spell-quickbar mb-sm">
                  <Btn kind="gold small" icon="plus" onClick={() => grantToCharacter(activeSpell)}>Grant to Character</Btn>
                  <Btn kind="ghost small" icon="edit" onClick={() => openOverride(activeSpell)}>
                    {activeSpell.id.startsWith('spell_custom_') ? 'Edit Custom' : 'Override'}
                  </Btn>
                  <Btn kind="ghost small" icon="copy" onClick={() => openNewCustom(activeSpell)}>Duplicate Variant</Btn>
                  <Btn kind="ghost small" icon="eyeOff" onClick={() => toggleHidden(activeSpell)}>
                    {activeSpell.hidden ? 'Reveal' : 'Hide Secret'}
                  </Btn>
                  {activeSpell.approvalStatus !== 'Approved' && (
                    <Btn kind="good small" icon="check" onClick={() => quickStatus(activeSpell, 'Approved')}>Approve</Btn>
                  )}
                  {!activeSpell.dmRestricted ? (
                    <Btn kind="danger small" icon="lock" onClick={() => quickStatus(activeSpell, 'Restricted')}>Restrict</Btn>
                  ) : (
                    <Btn kind="good small" icon="unlock" onClick={() => quickStatus(activeSpell, 'Approved')}>Unrestrict</Btn>
                  )}
                  {activeSpell._hasOverride && (
                    <Btn kind="ghost small" icon="reset" onClick={async () => { await clearSpellOverride(activeSpell.id, activeSpell.name); notify(`Reverted override for "${activeSpell.name}".`) }}>
                      Revert
                    </Btn>
                  )}
                  {activeSpell.id.startsWith('spell_custom_') && (
                    <DeleteBtn label="Delete" onConfirm={async () => { await deleteCustomSpell(activeSpell.id, activeSpell.name); notify(`Deleted "${activeSpell.name}".`) }} />
                  )}
                </div>
              )}
              <SpellDetailPanel spell={activeSpell} isDm />
            </div>
          </div>
        </>
      )}

      {view === 'editor' && editMode && (
        <DmSpellEditor
          mode={editMode.kind}
          initial={editMode.spell}
          onCancel={() => setView('archive')}
          onSave={async (updated) => {
            if (editMode.kind === 'custom') {
              await saveCustomSpell(updated, 'Save Custom Spell')
              notify(`Saved custom spell "${updated.name}".`)
            } else {
              await saveSpellOverride(updated.id, {
                name: updated.name,
                level: num(updated.level, 0),
                school: updated.school,
                esSchools: updated.esSchools,
                classes: updated.classes,
                castTime: updated.castTime,
                range: updated.range,
                duration: updated.duration,
                components: updated.components,
                concentration: !!updated.concentration,
                ritual: !!updated.ritual,
                desc: updated.desc,
                higherLevel: updated.higherLevel,
                approvalStatus: updated.approvalStatus,
                hidden: !!updated.hidden,
                dmRestricted: !!updated.dmRestricted,
                balanceNotes: updated.balanceNotes,
              }, updated.name, 'Campaign override saved')
              notify(`Saved campaign override for "${updated.name}" (official baseline preserved).`)
            }
            setSelectedId(updated.id)
            setView('archive')
          }}
        />
      )}

      {view === 'audit' && (
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title-wrap">
              <Icon name="history" size={15} className="txt-gold" />
              <h3>DM Spell Change Audit Trail</h3>
            </div>
          </div>
          <div className="panel-body">
            {auditLog.length === 0 ? (
              <EmptyState icon="history" title="No DM spell changes recorded yet" />
            ) : (
              <div className="cast-log-list">
                {auditLog.map((entry) => (
                  <div key={entry.id} className="cast-log-row">
                    <div>
                      <b>{entry.action}: {entry.spellName}</b>
                      <small className="muted-inline"> · {entry.actor}{entry.detail ? ` — ${entry.detail}` : ''}</small>
                    </div>
                    <small className="num muted-inline">{new Date(entry.timestamp).toLocaleString()}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function DmSpellEditor({ mode, initial, onSave, onCancel }) {
  const [draft, setDraft] = useState(initial)
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }))

  const toggleArr = (key, val) => {
    setDraft((d) => {
      const cur = d[key] || []
      return { ...d, [key]: cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val] }
    })
  }

  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        if (!draft.name.trim()) return
        onSave({ ...draft, name: draft.name.trim() })
      }}
    >
      <header className="panel-head">
        <div className="panel-title-wrap">
          <Icon name="edit" size={15} className="txt-gold" />
          <div className="panel-titles">
            <h3>{mode === 'custom' ? 'Custom Homebrew Spell Forge' : `Campaign Override: ${initial.name}`}</h3>
            <small className="panel-sub">
              {mode === 'override' ? 'Original official spell record is preserved and can be reverted at any time.' : 'Creates a new campaign spell stored in Supabase.'}
            </small>
          </div>
        </div>
      </header>

      <div className="panel-body stack-md">
        <div className="grid3">
          <Field className="span2" label="Spell Name" value={draft.name} onChange={set('name')} />
          <Field label="Spell Level (0–9)" type="number" min={0} max={9} value={draft.level} onChange={set('level')} />
          <Select label="D&D 5e School" value={draft.school} options={DND_SCHOOLS} onChange={set('school')} />
          <Select label="DM Approval Status" value={draft.approvalStatus || 'Approved'} options={HOMEBREW_STATUSES} onChange={set('approvalStatus')} />
          <Field label="Casting Time" value={draft.castTime} onChange={set('castTime')} />
          <Field label="Range" value={draft.range} onChange={set('range')} />
          <Field label="Duration" value={draft.duration} onChange={set('duration')} />
          <Field label="Components" value={draft.components} onChange={set('components')} />
          <Field label="Damage Formula" value={draft.damage || ''} placeholder="e.g. 3d6" onChange={set('damage')} />
          <Field label="Saving Throw" value={draft.save || ''} placeholder="DEX / WIS / CON" onChange={set('save')} />
          <div className="row-inline">
            <label className="check"><input type="checkbox" checked={!!draft.concentration} onChange={(e) => set('concentration')(e.target.checked)} /><span>Concentration</span></label>
            <label className="check"><input type="checkbox" checked={!!draft.ritual} onChange={(e) => set('ritual')(e.target.checked)} /><span>Ritual</span></label>
          </div>
          <div className="row-inline span2">
            <label className="check"><input type="checkbox" checked={!!draft.hidden} onChange={(e) => set('hidden')(e.target.checked)} /><span>Hidden Secret Spell (Players cannot see)</span></label>
            <label className="check"><input type="checkbox" checked={!!draft.dmRestricted} onChange={(e) => set('dmRestricted')(e.target.checked)} /><span>Restricted / Banned</span></label>
          </div>
        </div>

        <div>
          <span className="field-label">Class Availability</span>
          <div className="chip-row mt-xs">
            {ALL_CLASSES.map((c) => (
              <button key={c} type="button" className={`chip ${(draft.classes || []).includes(c) ? 'on' : ''}`} onClick={() => toggleArr('classes', c)}>
                {c}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="field-label">Elder Scrolls Magical Classifications (Thematic)</span>
          <div className="chip-row mt-xs">
            {ALL_ES_SCHOOLS.map((s) => (
              <button key={s} type="button" className={`chip ${(draft.esSchools || []).includes(s) ? 'on' : ''}`} onClick={() => toggleArr('esSchools', s)}>
                {s}
              </button>
            ))}
          </div>
        </div>

        <TextArea label="Spell Description" rows={5} value={draft.desc} onChange={set('desc')} />
        <TextArea label="At Higher Levels (Upcasting)" rows={2} value={draft.higherLevel || ''} onChange={set('higherLevel')} />
        <TextArea label="DM Balance / Campaign Notes" rows={2} value={draft.balanceNotes || ''} onChange={set('balanceNotes')} />

        <div className="row-inline right-align">
          <Btn kind="ghost" onClick={onCancel}>Cancel</Btn>
          <Btn kind="gold" type="submit" icon="check" disabled={!draft.name.trim()}>
            {mode === 'custom' ? 'Save Custom Spell' : 'Save Campaign Override'}
          </Btn>
        </div>
      </div>
    </form>
  )
}
