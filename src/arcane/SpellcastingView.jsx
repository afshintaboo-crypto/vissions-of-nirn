// ---------------------------------------------------------------
// SpellcastingView.jsx - Tab 4: Live Tabletop Spellcasting Console
// Fast casting, upcasting modal, concentration tracking, ritual
// casting, rest recovery, and cast history with Undo.
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { Section, Select, Field, Btn, Pips, Badge, ListEditor, EmptyState } from '../ui.jsx'
import { Icon, SpellIcon } from '../icons.jsx'
import { rollD20, rollFormula } from '../dice.js'
import { ABILITIES, abilityMod, fmtMod, num, clamp, uid } from '../model.js'
import {
  getAvailableCastOptions, canCastAsRitual,
} from '../spellRules.js'

export default function SpellcastingView({
  char,
  edit,
  rules,
  catalogByName,
  castingSpell,
  setCastingSpell,
}) {
  const [editSlots, setEditSlots] = useState(false)

  const slots = char.magic.slots
  const pact = char.magic.pact
  const conc = char.magic.concentration
  const castLog = char.magic.castLog || []
  const conSaveMod = abilityMod(char.abilities.con) + (char.saves?.con ? rules.profBonus : 0)

  const readySpells = useMemo(() => {
    return (char.magic?.spells || [])
      .map((sp) => {
        const cat = catalogByName.get((sp.name || '').toLowerCase())
        return {
          ...cat,
          ...sp,
          esSchools: sp.esSchools?.length ? sp.esSchools : (cat?.esSchools || []),
          damageTypes: sp.damageTypes?.length ? sp.damageTypes : (cat?.damageTypes || []),
          damage: sp.damage || cat?.damage || '',
          healing: sp.healing || cat?.healing || '',
          save: sp.save || cat?.save || '',
          attackType: sp.attackType || cat?.attackType || '',
          concentration: sp.concentration ?? cat?.concentration ?? false,
          ritual: sp.ritual ?? cat?.ritual ?? false,
          higherLevel: sp.higherLevel || cat?.higherLevel || '',
        }
      })
      .filter((sp) => {
        if (num(sp.level) === 0) return true
        if (rules.isKnownCasterOnly) return true
        if (sp.prepared || sp.alwaysPrepared || sp.origin === 'subclass') return true
        if (canCastAsRitual(sp, rules)) return true
        return false
      })
      .sort((a, b) => num(a.level) - num(b.level) || a.name.localeCompare(b.name))
  }, [char.magic?.spells, catalogByName, rules])

  const cantrips = readySpells.filter((s) => num(s.level) === 0)
  const leveledReady = readySpells.filter((s) => num(s.level) > 0)

  const activeLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((l) => editSlots || num(slots[l]?.max, 0) > 0)

  const sync2014Slots = () => edit((d) => {
    for (let l = 1; l <= 9; l++) {
      const m = rules.recommendedSlots[l] || 0
      d.magic.slots[l].max = m
      d.magic.slots[l].used = Math.min(d.magic.slots[l].used, m)
    }
    if (rules.hasPactMagic) {
      d.magic.pact.max = rules.recommendedPact.max
      d.magic.pact.level = rules.recommendedPact.level
      d.magic.pact.used = Math.min(d.magic.pact.used, d.magic.pact.max)
    }
  })

  const longRest = () => edit((d) => {
    Object.values(d.magic.slots).forEach((s) => { s.used = 0 })
    d.magic.pact.used = 0
    ;(d.magic.innate || []).forEach((i) => { i.used = 0 })
    d.magic.concentration = null
  })

  const shortRest = () => edit((d) => {
    d.magic.pact.used = 0
  })

  const executeCast = (spell, option) => {
    edit((d) => {
      if (option.kind === 'slot') {
        const s = d.magic.slots[option.level]
        if (s && s.used < s.max) s.used += 1
      } else if (option.kind === 'pact') {
        if (d.magic.pact.used < d.magic.pact.max) d.magic.pact.used += 1
      }
      if (spell.concentration) {
        d.magic.concentration = { name: spell.name, startedAt: Date.now(), slotLevel: option.level }
      }
      if (!d.magic.castLog) d.magic.castLog = []
      d.magic.castLog.unshift({
        id: uid(),
        name: spell.name,
        kind: option.kind,
        level: option.level,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      })
      d.magic.castLog = d.magic.castLog.slice(0, 12)
    })
    setCastingSpell(null)
  }

  const undoLastCast = () => {
    const last = castLog[0]
    if (!last) return
    edit((d) => {
      if (last.kind === 'slot' && d.magic.slots[last.level]) {
        d.magic.slots[last.level].used = Math.max(0, d.magic.slots[last.level].used - 1)
      } else if (last.kind === 'pact') {
        d.magic.pact.used = Math.max(0, d.magic.pact.used - 1)
      }
      d.magic.castLog = (d.magic.castLog || []).slice(1)
    })
  }

  return (
    <div className="tab-grid-magic">
      {/* Left Column: Casting Stats, Concentration & Resources */}
      <div className="col-stack">
        <Section title="Spellcasting Focus" icon="magicka">
          <div className="spell-focus-grid">
            <Select
              label="Casting Ability"
              value={char.magic.ability}
              options={ABILITIES.map((a) => ({ value: a.key, label: `${a.label} (${a.name})` }))}
              onChange={(v) => edit((d) => { d.magic.ability = v })}
            />
            <div className="spell-stat-box">
              <span className="stat-tile-label">Spell Save DC</span>
              <b className="num">{rules.spellSaveDC}</b>
            </div>
            <button
              type="button"
              className="spell-stat-box interactive"
              onClick={() => rollD20(rules.spellAttackBonus, 'Spell Attack')}
              title="Click to roll Spell Attack"
            >
              <span className="stat-tile-label"><Icon name="d20" size={11} /> Spell Attack</span>
              <b className="num txt-magicka">{fmtMod(rules.spellAttackBonus)}</b>
            </button>
          </div>
        </Section>

        {/* Active Concentration Tracker */}
        <Section
          title="Concentration"
          icon="eye"
          className={conc ? 'conc-active-panel' : ''}
          right={conc ? <Badge tone="warn">Active</Badge> : <span className="muted-inline">Idle</span>}
        >
          {conc ? (
            <div className="conc-box">
              <div className="conc-info">
                <b>{conc.name}</b>
                <small>{conc.slotLevel ? `Cast at Level ${conc.slotLevel}` : 'Active concentration effect'}</small>
              </div>
              <div className="row-inline">
                <Btn
                  kind="gold small"
                  icon="d20"
                  onClick={() => rollD20(conSaveMod, `Concentration Save (${conc.name})`)}
                >
                  CON Save ({fmtMod(conSaveMod)})
                </Btn>
                <Btn kind="danger small" icon="close" onClick={() => edit((d) => { d.magic.concentration = null })}>
                  End
                </Btn>
              </div>
            </div>
          ) : (
            <p className="muted-inline">No concentration spell active. Casting a concentration spell automatically tracks it here.</p>
          )}
        </Section>

        {/* Spell Slots & Pact Magic */}
        <Section
          title="Spell Slots & Magicka"
          icon="soulGem"
          right={
            <div className="row-inline">
              <Btn kind="ghost small" onClick={() => setEditSlots((v) => !v)}>
                {editSlots ? 'Done' : 'Configure'}
              </Btn>
              {rules.hasPactMagic && (
                <Btn kind="ghost small" onClick={shortRest} title="Restore Warlock Pact slots">
                  Short Rest
                </Btn>
              )}
              <Btn kind="gold small" icon="reset" onClick={longRest} title="Restore all spell slots, Pact slots & innate uses">
                Long Rest
              </Btn>
            </div>
          }
        >
          {editSlots && rules.primary && (
            <div className="mb-sm">
              <Btn kind="gold small" icon="refresh" onClick={sync2014Slots}>
                Auto-Fill 2014 Slots ({rules.classEntries.map((c) => `${c.key} ${c.level}`).join(' / ')})
              </Btn>
            </div>
          )}

          {activeLevels.length === 0 ? (
            <p className="muted-inline">
              No spell slots configured. Click <b>Configure</b> to auto-fill 2014 slots or enter custom maximums.
            </p>
          ) : (
            <div className="slots-list">
              {activeLevels.map((lvl) => {
                const s = slots[lvl]
                const max = num(s.max)
                const avail = Math.max(0, max - num(s.used))
                return (
                  <div className="slot-row" key={lvl}>
                    <span className="slot-lvl num">Lv {lvl}</span>
                    <div className="slot-pips">
                      {max > 0 ? (
                        <Pips
                          kind="slot"
                          count={Math.min(max, 12)}
                          value={avail}
                          onChange={(n) => edit((d) => { d.magic.slots[lvl].used = max - n })}
                        />
                      ) : <span className="muted-inline">—</span>}
                    </div>
                    {editSlots ? (
                      <input
                        className="slot-max-input num"
                        type="number"
                        inputMode="numeric"
                        value={s.max}
                        aria-label={`Level ${lvl} max slots`}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => edit((d) => {
                          const m = clamp(num(e.target.value), 0, 12)
                          d.magic.slots[lvl].max = m
                          d.magic.slots[lvl].used = Math.min(d.magic.slots[lvl].used, m)
                        })}
                      />
                    ) : (
                      <span className="slot-count num">{avail}/{max}</span>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {(num(pact.max) > 0 || editSlots || rules.hasPactMagic) && (
            <div className="subblock">
              <h4>Pact Magic (Recharges on Short Rest)</h4>
              {num(pact.max) > 0 && (
                <div className="slot-row">
                  <span className="slot-lvl num">Lv {pact.level}</span>
                  <div className="slot-pips">
                    <Pips
                      kind="slot"
                      count={Math.min(num(pact.max), 8)}
                      value={Math.max(0, num(pact.max) - num(pact.used))}
                      onChange={(n) => edit((d) => { d.magic.pact.used = num(d.magic.pact.max) - n })}
                    />
                  </div>
                  <span className="slot-count num">{Math.max(0, num(pact.max) - num(pact.used))}/{pact.max}</span>
                </div>
              )}
              {editSlots && (
                <div className="grid2 mt-xs">
                  <Field
                    label="Pact Max"
                    type="number"
                    value={pact.max}
                    onChange={(v) => edit((d) => {
                      d.magic.pact.max = clamp(num(v), 0, 8)
                      d.magic.pact.used = Math.min(d.magic.pact.used, d.magic.pact.max)
                    })}
                  />
                  <Field
                    label="Pact Level"
                    type="number"
                    value={pact.level}
                    onChange={(v) => edit((d) => { d.magic.pact.level = clamp(num(v, 1), 1, 5) })}
                  />
                </div>
              )}
            </div>
          )}

          <div className="subblock">
            <h4>Innate &amp; Limited-Use Powers</h4>
            <ListEditor
              items={char.magic.innate || []}
              onChange={(v) => edit((d) => { d.magic.innate = v })}
              makeBlank={() => ({ id: uid(), name: 'Innate Power', max: 1, used: 0 })}
              addLabel="Add Innate Power"
              empty="No innate powers recorded."
              emptyIcon="magicka"
              renderSummary={(it, _i, patch) => (
                <div className="innate-row">
                  <b>{it.name}</b>
                  {num(it.max) > 0 && (
                    <div onClick={(e) => e.stopPropagation()}>
                      <Pips
                        kind="slot"
                        count={Math.min(6, num(it.max))}
                        value={Math.max(0, num(it.max) - num(it.used))}
                        onChange={(n) => patch({ used: num(it.max) - n })}
                      />
                    </div>
                  )}
                </div>
              )}
              fields={[{ key: 'name', label: 'Power' }, { key: 'max', label: 'Uses per rest', type: 'number' }]}
            />
          </div>
        </Section>
      </div>

      {/* Right Column: Ready Spells to Cast & Cast History */}
      <div className="col-stack">
        <Section title="Cantrips (At Will)" icon="magic" right={<span className="num muted-inline">{cantrips.length}</span>}>
          {cantrips.length === 0 ? (
            <p className="muted-inline">No cantrips in your Grimoire yet.</p>
          ) : (
            <div className="cast-grid">
              {cantrips.map((sp) => (
                <div key={sp.id} className="cast-card">
                  <div className="cast-card-top">
                    <SpellIcon spell={sp} size={15} />
                    <b>{sp.name}</b>
                    {sp.concentration && <span className="sl-flag conc">C</span>}
                  </div>
                  <small className="cast-card-meta">
                    {[sp.castTime, sp.range, sp.save ? `${sp.save} Save` : sp.attackType ? `${sp.attackType} atk` : ''].filter(Boolean).join(' · ')}
                  </small>
                  <div className="cast-card-btns">
                    {sp.attackType && (
                      <button type="button" className="roll-chip hit num" onClick={() => rollD20(rules.spellAttackBonus, `${sp.name} Attack`)}>
                        <Icon name="d20" size={11} /> {fmtMod(rules.spellAttackBonus)}
                      </button>
                    )}
                    {sp.damage && (
                      <button type="button" className="roll-chip dmg num" onClick={() => rollFormula(sp.damage, `${sp.name} Damage`)}>
                        {sp.damage}
                      </button>
                    )}
                    <Btn kind="ghost small" onClick={() => setCastingSpell(sp)}>Cast</Btn>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section
          title="Castable Leveled Spells"
          subtitle="Prepared, known, and eligible ritual spells"
          icon="spell"
          right={<span className="num muted-inline">{leveledReady.length}</span>}
        >
          {leveledReady.length === 0 ? (
            <EmptyState icon="spell" title="No leveled spells ready" hint="Prepare spells in Prepared Spells or learn spells in the Spell Library." />
          ) : (
            <div className="spell-list-rows">
              {leveledReady.map((sp) => {
                const isRitualOnly = !rules.isKnownCasterOnly && !sp.prepared && !sp.alwaysPrepared && canCastAsRitual(sp, rules)
                const opts = getAvailableCastOptions(char, sp, rules)
                const canCastNow = opts.length > 0

                return (
                  <div key={sp.id} className="sl-row">
                    <div className="sl-ico"><SpellIcon spell={sp} size={16} /></div>
                    <div className="sl-main">
                      <div className="sl-top">
                        <b>{sp.name}</b>
                        <span className="sl-lvl num">Lv {sp.level}</span>
                        {sp.concentration && <span className="sl-flag conc">C</span>}
                        {sp.ritual && <span className="sl-flag rit">R</span>}
                        {isRitualOnly && <Badge tone="magicka">Ritual Only</Badge>}
                      </div>
                      <small className="sl-meta">
                        {[sp.castTime, sp.range, sp.damage ? `${sp.damage} ${(sp.damageTypes || []).join('/')}` : '', sp.save ? `${sp.save} DC ${rules.spellSaveDC}` : ''].filter(Boolean).join(' · ')}
                      </small>
                    </div>
                    <div className="sl-action">
                      <Btn
                        kind={canCastNow ? 'gold small' : 'ghost small'}
                        icon="magicka"
                        onClick={() => setCastingSpell(sp)}
                      >
                        {isRitualOnly ? 'Ritual' : 'Cast'}
                      </Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Section>

        {/* Cast History & Undo */}
        {castLog.length > 0 && (
          <Section
            title="Recent Cast Log"
            icon="history"
            right={
              <Btn kind="ghost small" icon="reset" onClick={undoLastCast} title="Undo last cast and refund slot">
                Undo Last
              </Btn>
            }
          >
            <div className="cast-log-list">
              {castLog.map((entry) => (
                <div key={entry.id} className="cast-log-row">
                  <span>
                    <b>{entry.name}</b>
                    <small className="muted-inline">
                      {' · '}{entry.kind === 'cantrip' ? 'Cantrip' : entry.kind === 'ritual' ? 'Ritual' : entry.kind === 'pact' ? `Pact Lv ${entry.level}` : `Slot Lv ${entry.level}`}
                    </small>
                  </span>
                  <span className="num muted-inline">{entry.time}</span>
                </div>
              ))}
            </div>
          </Section>
        )}
      </div>

      {/* Cast & Upcast Modal */}
      {castingSpell && (
        <CastSpellModal
          char={char}
          spell={castingSpell}
          rules={rules}
          currentConc={conc}
          onCast={executeCast}
          onClose={() => setCastingSpell(null)}
        />
      )}
    </div>
  )
}

function CastSpellModal({ char, spell, rules, currentConc, onCast, onClose }) {
  const options = getAvailableCastOptions(char, spell, rules)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const chosen = options[selectedIdx] || null
  const willBreakConc = !!spell.concentration && !!currentConc && currentConc.name !== spell.name

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Cast ${spell.name}`}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="modal-head-title">
            <SpellIcon spell={spell} size={18} />
            <div>
              <h3>Cast {spell.name}</h3>
              <small>{num(spell.level) === 0 ? 'Cantrip' : `Level ${spell.level} ${spell.school}`} · {spell.castTime}</small>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="modal-body">
          {willBreakConc && (
            <div className="alert-box danger">
              <Icon name="warn" size={15} />
              <span>Casting <b>{spell.name}</b> will end your current concentration on <b>{currentConc.name}</b>.</span>
            </div>
          )}

          {/* Quick Roll Helpers */}
          {(spell.attackType || spell.damage || spell.healing || spell.save) && (
            <div className="cast-modal-rolls">
              {spell.attackType && (
                <Btn kind="gold small" icon="d20" onClick={() => rollD20(rules.spellAttackBonus, `${spell.name} Attack`)}>
                  Spell Attack ({fmtMod(rules.spellAttackBonus)})
                </Btn>
              )}
              {spell.save && (
                <Badge tone="gold">{spell.save} Save DC {rules.spellSaveDC}</Badge>
              )}
              {spell.damage && (
                <Btn kind="danger small" icon="d20" onClick={() => rollFormula(spell.damage, `${spell.name} Damage`)}>
                  Roll {spell.damage} {(spell.damageTypes || []).join('/')}
                </Btn>
              )}
              {spell.healing && (
                <Btn kind="good small" icon="d20" onClick={() => rollFormula(spell.healing.replace('MOD', String(rules.abilityMod)), `${spell.name} Healing`)}>
                  Roll Heal {spell.healing}
                </Btn>
              )}
            </div>
          )}

          {options.length === 0 ? (
            <div className="alert-box danger">
              <Icon name="warn" size={15} />
              <span>No available spell slots of Level {spell.level} or higher remaining.</span>
            </div>
          ) : (
            <div className="cast-option-list">
              <span className="field-label">Select Casting Method / Slot Level</span>
              {options.map((opt, idx) => (
                <button
                  key={`${opt.kind}-${opt.level}`}
                  type="button"
                  className={`cast-opt-btn ${selectedIdx === idx ? 'on' : ''}`}
                  onClick={() => setSelectedIdx(idx)}
                >
                  <span>{opt.label}</span>
                  {opt.upcast && <Badge tone="magicka">Upcast +{opt.level - num(spell.level)}</Badge>}
                  {opt.free && <Badge tone="good">No Slot</Badge>}
                </button>
              ))}
            </div>
          )}

          {chosen?.upcast && spell.higherLevel && (
            <div className="sdp-higher">
              <b>Upcast Scaling (Level {chosen.level})</b>
              <p>{spell.higherLevel}</p>
            </div>
          )}

          <p className="sdp-desc mt-xs">{spell.desc}</p>
        </div>

        <footer className="modal-foot">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn
            kind="gold"
            icon="magicka"
            disabled={!chosen}
            onClick={() => onCast(spell, chosen)}
          >
            {chosen?.kind === 'ritual' ? 'Cast as Ritual' : chosen?.kind === 'cantrip' ? 'Cast Cantrip' : `Expend Lv ${chosen?.level} Slot & Cast`}
          </Btn>
        </footer>
      </div>
    </div>
  )
}
