// ---------------------------------------------------------------
// CombatTab.jsx - Fast Tabletop Combat Dashboard
// Optimized for zero-friction interaction during active encounters.
// ---------------------------------------------------------------
import React, { useState } from 'react'
import { Section, Field, Btn, Pips, ListEditor, Badge, StatTile } from '../ui.jsx'
import { AcShield, HpBar, StressMeter, ResolveMeter } from '../art.jsx'
import { Icon } from '../icons.jsx'
import { DiceTrayPanel } from '../DiceRoller.jsx'
import { rollD20, rollFormula } from '../dice.js'
import {
  CONDITIONS, AMMO_STATES, STRESS_MAX, RESOLVE_MAX, STRESS_THRESHOLDS,
  abilityMod, fmtMod, profBonus, hpStatus, applyDamage, applyHealing,
  setStress, blank, num, clamp, hasSpellcasting, suggestedArmorAc,
} from '../model.js'

export default function CombatTab({ char, edit, onJumpTab }) {
  const [amount, setAmount] = useState('')
  const [customCond, setCustomCond] = useState('')
  const [showAllConds, setShowAllConds] = useState(false)

  const hp = char.hp
  const st = hpStatus(hp)
  const amt = num(amount, 0)
  const init = abilityMod(char.abilities.dex)
  const pb = profBonus(char.level)
  const armorHint = suggestedArmorAc(char)

  const doDamage = (n) => edit((d) => { d.hp = applyDamage(d.hp, n) })
  const doHeal = (n) => edit((d) => { d.hp = applyHealing(d.hp, n) })
  const setStressTo = (n) => edit((d) => {
    const r = setStress(d, n)
    d.stress = r.stress
    d.resolve = r.resolve
  })

  const onAttacksChange = (list) => edit((d) => {
    const keptWeaponIds = new Set(list.map((a) => a.linkedWeaponId).filter(Boolean))
    for (const w of d.gear?.weapons || []) {
      if (w.inCombat !== false && !keptWeaponIds.has(w.id)) w.inCombat = false
    }
    d.attacks = list
  })

  const activeConds = char.conditions || []
  const toggleCond = (c) => edit((d) => {
    d.conditions = d.conditions.includes(c)
      ? d.conditions.filter((x) => x !== c)
      : [...d.conditions, c]
  })
  const customActive = activeConds.filter((c) => !CONDITIONS.includes(c))

  const stress = num(char.stress)
  const resolve = num(char.resolve)
  const nextThreshold = STRESS_THRESHOLDS.find((t) => t > stress)
  const ds = char.deathSaves || { successes: 0, failures: 0 }
  const isDown = num(hp.current) <= 0

  return (
    <div className="tab-grid-combat">
      {/* Left / Primary Combat Column */}
      <div className="col-stack">
        {/* Defense & Movement */}
        <Section
          title="Defense & Mobility"
          icon="shield"
          right={
            armorHint.hasArmor && char.ac !== armorHint.ac ? (
              <Btn kind="gold small" onClick={() => edit((d) => { d.ac = armorHint.ac })}>
                Sync Armor AC ({armorHint.ac})
              </Btn>
            ) : null
          }
        >
          <div className="defense-grid">
            <AcShield
              value={char.ac}
              suggested={armorHint.hasArmor ? armorHint.ac : null}
              onChange={(v) => edit((d) => { d.ac = v })}
            />
            <div className="defense-right">
              <div className="defense-quick-stats">
                <StatTile
                  label="Initiative"
                  value={fmtMod(init)}
                  sub="Roll d20"
                  icon="d20"
                  accent="gold"
                  onClick={() => rollD20(init, 'Initiative')}
                />
                <StatTile
                  label="Proficiency"
                  value={fmtMod(pb)}
                  sub={`Lv ${char.level || 1}`}
                  icon="award"
                />
              </div>
              <div className="speeds-grid">
                {[['walk', 'Walk'], ['swim', 'Swim'], ['climb', 'Climb'], ['fly', 'Fly']].map(([k, lbl]) => (
                  <Field
                    key={k}
                    label={lbl}
                    type="number"
                    suffix="ft"
                    value={char.speeds?.[k]}
                    onChange={(v) => edit((d) => { d.speeds[k] = v })}
                  />
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* Hit Points & Death Saves */}
        <Section
          title="Hit Points & Trauma"
          icon="health"
          right={
            <Badge tone={st.key === 'healthy' ? 'good' : st.key === 'bloodied' ? 'warn' : 'danger'}>
              {st.label}{st.key === 'bloodied' ? ' (≤50%)' : st.key === 'critical' ? ' (≤25%)' : ''}
            </Badge>
          }
        >
          <HpBar hp={hp} />

          <div className="grid3 mt-sm">
            <Field label="Current HP" type="number" value={hp.current} onChange={(v) => edit((d) => { d.hp.current = v === '' ? '' : Math.max(0, v) })} />
            <Field label="Max HP" type="number" value={hp.max} onChange={(v) => edit((d) => { d.hp.max = v === '' ? '' : Math.max(1, v) })} />
            <Field label="Temp HP" type="number" value={hp.temp} onChange={(v) => edit((d) => { d.hp.temp = v === '' ? '' : Math.max(0, v) })} />
          </div>

          <div className="hp-quick-row">
            <Btn kind="danger small" onClick={() => doDamage(5)}>−5</Btn>
            <Btn kind="danger small" onClick={() => doDamage(1)}>−1</Btn>
            <input
              className="hp-amt-input num"
              type="number"
              inputMode="numeric"
              placeholder="Amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Btn kind="danger small" disabled={!amt} onClick={() => { doDamage(amt); setAmount('') }}>Damage</Btn>
            <Btn kind="good small" disabled={!amt} onClick={() => { doHeal(amt); setAmount('') }}>Heal</Btn>
            <Btn kind="good small" onClick={() => doHeal(1)}>+1</Btn>
          </div>

          <div className={`death-saves-box ${isDown ? 'urgent' : ''}`}>
            <div className="ds-head">
              <span><Icon name="skull" size={14} /> Death Saving Throws</span>
              <div className="ds-head-right">
                {ds.failures >= 3 && <Badge tone="danger">Dead</Badge>}
                {ds.failures < 3 && ds.successes >= 3 && <Badge tone="good">Stable</Badge>}
                {ds.failures < 3 && ds.successes < 3 && isDown && <Badge tone="danger">Dying — Roll Each Turn</Badge>}
                {(ds.successes > 0 || ds.failures > 0) && (
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => edit((d) => { d.deathSaves = { successes: 0, failures: 0 } })}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div className="ds-tracks">
              <div className="ds-track">
                <small>Successes</small>
                <Pips kind="good" count={3} value={ds.successes} onChange={(n) => edit((d) => { d.deathSaves.successes = n })} />
              </div>
              <div className="ds-track">
                <small>Failures</small>
                <Pips kind="bad" count={3} value={ds.failures} onChange={(n) => edit((d) => { d.deathSaves.failures = n })} />
              </div>
              <Btn kind="ghost small" icon="d20" onClick={() => rollD20(0, 'Death Saving Throw')}>Roll Save</Btn>
            </div>
          </div>
        </Section>

        {/* Attacks & Weapons */}
        <Section
          title="Attacks & Weapons"
          subtitle="Click To-Hit or Damage to roll · Weapons in Inventory sync automatically"
          icon="combat"
        >
          <ListEditor
            items={char.attacks || []}
            onChange={onAttacksChange}
            makeBlank={blank.attack}
            addLabel="Add Custom Attack"
            empty="No attacks configured yet."
            emptyIcon="weapon"
            renderSummary={(atk, _idx, patch) => (
              <div className="attack-summary">
                <div className="attack-summary-head">
                  <div className="attack-name-wrap">
                    <b>{atk.name || 'Unnamed Attack'}</b>
                    {atk.linkedWeaponId && (
                      <span className="linked-tag" title="Automatically synced with Equipped Weapons">
                        <Icon name="link" size={11} /> Gear
                      </span>
                    )}
                  </div>
                  <div className="qa-rolls" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="roll-chip hit num"
                      onClick={() => rollD20(num(atk.bonus), `${atk.name} — Attack`)}
                      title={`Roll To-Hit (${fmtMod(num(atk.bonus))})`}
                    >
                      <Icon name="d20" size={12} /> {fmtMod(num(atk.bonus))}
                    </button>
                    {atk.damage && (
                      <button
                        type="button"
                        className="roll-chip dmg num"
                        onClick={() => rollFormula(atk.damage, `${atk.name} — Damage`)}
                        title={`Roll Damage (${atk.damage})`}
                      >
                        {atk.damage}{atk.type ? ` ${atk.type}` : ''}
                      </button>
                    )}
                  </div>
                </div>
                {atk.notes && <p className="item-summary-desc">{atk.notes}</p>}
                {atk.usesAmmo && (
                  <div className="ammo-inline" onClick={(e) => e.stopPropagation()}>
                    <span className="ammo-lbl">Ammo</span>
                    <div className="seg mini-seg">
                      {AMMO_STATES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`seg-btn ammo-${s.toLowerCase()} ${atk.ammo === s ? 'on' : ''}`}
                          onClick={() => {
                            patch({ ammo: s })
                            if (atk.linkedWeaponId) {
                              edit((d) => {
                                const w = d.gear.weapons.find((x) => x.id === atk.linkedWeaponId)
                                if (w) w.ammo = s
                              })
                            }
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            fields={[
              { key: 'name', label: 'Attack / Weapon' },
              { key: 'bonus', label: 'To Hit', type: 'number' },
              { key: 'damage', label: 'Damage' },
              { key: 'type', label: 'Damage Type' },
              { key: 'usesAmmo', label: 'Uses Ammo', type: 'check' },
              { key: 'notes', label: 'Notes', span: 2 },
            ]}
            extra={(atk, _i, patch) => (
              <>
                {atk.linkedWeaponId && (
                  <div className="linked-banner">
                    <Icon name="link" size={12} /> Linked to weapon in Inventory &amp; Gear
                  </div>
                )}
                {atk.usesAmmo && (
                  <div className="ammo-inline mt-xs">
                    <span className="ammo-lbl">Ammo</span>
                    <div className="seg mini-seg">
                      {AMMO_STATES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`seg-btn ammo-${s.toLowerCase()} ${atk.ammo === s ? 'on' : ''}`}
                          onClick={() => {
                            patch({ ammo: s })
                            if (atk.linkedWeaponId) {
                              edit((d) => {
                                const w = d.gear.weapons.find((x) => x.id === atk.linkedWeaponId)
                                if (w) w.ammo = s
                              })
                            }
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          />
        </Section>

        {/* Arcane Quick-Cast (for Casters) */}
        {hasSpellcasting(char) && <CombatQuickCast char={char} edit={edit} onJumpTab={onJumpTab} />}
      </div>

      {/* Right / Tactical Sidebar Column */}
      <div className="col-stack">
        {/* Stress & Resolve */}
        <Section
          title="Stress & Resolve"
          icon="stress"
          right={<span className="num muted-inline">{stress}/{STRESS_MAX} · {resolve}/{RESOLVE_MAX}</span>}
        >
          <div className="meter-group">
            <div className="meter-head-row">
              <span className="meter-lbl"><Icon name="stress" size={13} className="txt-amber" /> Stress</span>
              <div className="stepper">
                <button type="button" className="step-btn" onClick={() => setStressTo(stress - 1)} disabled={stress <= 0}>
                  <Icon name="minus" size={13} />
                </button>
                <b className="num">{stress}</b>
                <button type="button" className="step-btn" onClick={() => setStressTo(stress + 1)} disabled={stress >= STRESS_MAX}>
                  <Icon name="plus" size={13} />
                </button>
              </div>
            </div>
            <StressMeter value={stress} onSet={setStressTo} />
            <p className="micro-hint">
              {nextThreshold ? `Stress ${nextThreshold} costs 1 Resolve. Lowering Stress never restores Resolve.` : 'Maximum Stress reached.'}
            </p>
          </div>

          <div className="meter-group">
            <div className="meter-head-row">
              <span className="meter-lbl">
                <Icon name="resolve" size={13} className="txt-stamina" /> Resolve
                {resolve === 0 && <Badge tone="danger">Shattered</Badge>}
              </span>
              <div className="stepper">
                <button type="button" className="step-btn" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) - 1, 0, RESOLVE_MAX) })} disabled={resolve <= 0}>
                  <Icon name="minus" size={13} />
                </button>
                <b className="num">{resolve}</b>
                <button type="button" className="step-btn" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) + 1, 0, RESOLVE_MAX) })} disabled={resolve >= RESOLVE_MAX}>
                  <Icon name="plus" size={13} />
                </button>
              </div>
            </div>
            <ResolveMeter value={resolve} onSet={(n) => edit((d) => { d.resolve = n })} />
          </div>
        </Section>

        {/* Conditions & Temporary Effects */}
        <Section
          title="Conditions & Effects"
          icon="warn"
          right={
            <div className="row-inline">
              {activeConds.length > 0 && <Badge tone="danger">{activeConds.length} active</Badge>}
              <button type="button" className="btn-link" onClick={() => setShowAllConds((v) => !v)}>
                {showAllConds ? 'Compact' : 'All'}
              </button>
            </div>
          }
        >
          {(char.features?.afflictions?.length || 0) > 0 && (
            <div className="affliction-strip">
              {char.features.afflictions.map((a) => (
                <div key={a.id} className="aff-pill" title={a.desc}>
                  <Icon name="skull" size={12} />
                  <b>{a.name}</b>
                  {a.desc && <small>{a.desc}</small>}
                </div>
              ))}
            </div>
          )}

          <div className="chip-row">
            {[...CONDITIONS, ...customActive]
              .filter((c) => showAllConds || activeConds.includes(c) || ['Blinded', 'Charmed', 'Frightened', 'Grappled', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious', 'Bleeding'].includes(c))
              .map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`chip ${activeConds.includes(c) ? 'on bad' : ''}`}
                  onClick={() => toggleCond(c)}
                >
                  {c}
                </button>
              ))}
          </div>

          <div className="chip-add mt-sm">
            <input
              value={customCond}
              placeholder="Add custom condition or buff…"
              onChange={(e) => setCustomCond(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customCond.trim()) {
                  e.preventDefault()
                  toggleCond(customCond.trim())
                  setCustomCond('')
                }
              }}
            />
            <Btn
              kind="small"
              icon="plus"
              disabled={!customCond.trim()}
              onClick={() => { toggleCond(customCond.trim()); setCustomCond('') }}
            >
              Add
            </Btn>
          </div>
        </Section>

        {/* Embedded Combat Dice Roller */}
        <section className="panel">
          <DiceTrayPanel inline />
        </section>
      </div>
    </div>
  )
}

function CombatQuickCast({ char, edit, onJumpTab }) {
  const pb = profBonus(char.level)
  const mod = abilityMod(char.abilities[char.magic?.ability || 'int'])
  const dc = 8 + pb + mod
  const atk = pb + mod
  const prepped = (char.magic?.spells || []).filter((s) => s.prepared || num(s.level) === 0)
  const activeSlotLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((l) => num(char.magic?.slots?.[l]?.max, 0) > 0)

  return (
    <Section
      title="Arcane Quick-Cast"
      icon="magicka"
      right={
        <div className="row-inline">
          <span className="num muted-inline">DC {dc}</span>
          <button
            type="button"
            className="roll-chip hit num"
            onClick={() => rollD20(atk, 'Spell Attack')}
            title="Roll Spell Attack"
          >
            <Icon name="d20" size={12} /> {fmtMod(atk)}
          </button>
          <Btn kind="ghost small" onClick={() => onJumpTab('magic')}>Grimoire</Btn>
        </div>
      }
    >
      {activeSlotLevels.length > 0 && (
        <div className="quick-slots-strip">
          {activeSlotLevels.map((lvl) => {
            const s = char.magic.slots[lvl]
            const max = num(s.max)
            const avail = Math.max(0, max - num(s.used))
            return (
              <div key={lvl} className="quick-slot-item">
                <span className="qs-lvl num">Lv {lvl}</span>
                <Pips
                  kind="slot"
                  count={Math.min(max, 12)}
                  value={avail}
                  onChange={(n) => edit((d) => { d.magic.slots[lvl].used = max - n })}
                />
              </div>
            )
          })}
        </div>
      )}

      {prepped.length === 0 ? (
        <p className="muted-inline">No prepared spells yet — manage spells in Magic &amp; Abilities.</p>
      ) : (
        <div className="quick-spell-grid">
          {prepped.map((sp) => (
            <button
              type="button"
              key={sp.id}
              className="qs-pill"
              onClick={() => onJumpTab('magic')}
              title={sp.desc || sp.name}
            >
              <b>{sp.name}</b>
              <small>
                {num(sp.level) === 0 ? 'Cantrip' : `Lv ${sp.level}`}
                {sp.castTime ? ` · ${sp.castTime}` : ''}
                {sp.range ? ` · ${sp.range}` : ''}
              </small>
            </button>
          ))}
        </div>
      )}
    </Section>
  )
}
