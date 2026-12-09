// ---------------------------------------------------------------
// OverviewTab.jsx - At-a-glance Character Dossier & Quick Actions
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { Section, Field, Btn, StatTile, Badge, Pips, ResourceBar } from '../ui.jsx'
import { HpBar, StressMeter, ResolveMeter } from '../art.jsx'
import { Icon } from '../icons.jsx'
import { rollD20, rollFormula } from '../dice.js'
import { useDb } from '../db.js'
import { useAuth, useFeatureAdmin } from '../store.js'
import {
  resolveCharacterFeatures, resolveResourcePools, computeCharacterModifiers,
} from '../featureEngine.js'
import AbilityCard from '../components/AbilityCard.jsx'
import FeatureEditorModal from '../components/FeatureEditorModal.jsx'
import RestModal from '../components/RestModal.jsx'
import {
  SKILLS, STANDINGS, STRESS_MAX, RESOLVE_MAX, STRESS_THRESHOLDS,
  abilityMod, fmtMod, profBonus, skillBonus, hpStatus,
  applyDamage, applyHealing, setStress, num, clamp,
  hasSpellcasting, syncAllWeaponsToAttacks, carriedWeight, carryCapacity,
} from '../model.js'

export default function OverviewTab({ char, edit, onJumpTab }) {
  const [editingId, setEditingId] = useState(false)
  const [hpAmt, setHpAmt] = useState('')
  const [editingFeature, setEditingFeature] = useState(null)
  const [restOpen, setRestOpen] = useState(null)
  const { isDm } = useAuth()
  const { customFeatures, campaignOverrides } = useFeatureAdmin()
  const { data: baseFeatures } = useDb('features_2014', true)

  const featureCatalog = useMemo(
    () => [...(baseFeatures || []), ...(customFeatures || [])],
    [baseFeatures, customFeatures]
  )
  const resolvedFeatures = useMemo(
    () => resolveCharacterFeatures(char, featureCatalog, { campaignOverrides, isDm }),
    [char, featureCatalog, campaignOverrides, isDm]
  )
  const pools = useMemo(() => resolveResourcePools(char, resolvedFeatures), [char, resolvedFeatures])
  const mods = useMemo(() => computeCharacterModifiers(char, resolvedFeatures), [char, resolvedFeatures])

  const quickAbilities = useMemo(() => {
    const pinned = resolvedFeatures.filter((f) => f.pinned)
    const activeIds = new Set((char.activeEffects || []).map((e) => e.featureId))
    const prioritized = resolvedFeatures.filter((f) => {
      if (f.pinned) return true
      if (activeIds.has(f.id)) return true
      if (f.resourcePool && pools[f.resourcePool]) return true
      if (f.tempEffect) return true
      if (f.origin === 'racial' && f.actionType !== 'Passive') return true
      return false
    })
    const combined = [...pinned, ...prioritized.filter((f) => !f.pinned)]
    return combined.slice(0, 8)
  }, [resolvedFeatures, pools, char.activeEffects])

  const togglePin = (f) => {
    edit((d) => {
      if (!d.featurePinned) d.featurePinned = []
      if (d.featurePinned.includes(f.id)) {
        d.featurePinned = d.featurePinned.filter((x) => x !== f.id)
      } else {
        d.featurePinned.push(f.id)
      }
    })
  }

  const pb = profBonus(char.level)
  const init = abilityMod(char.abilities.dex) + mods.initBonus + (mods.jackOfAllTrades ? Math.floor(pb / 2) : mods.remarkableAthlete ? Math.ceil(pb / 2) : 0)
  const passivePerc = 10 + skillBonus(char, SKILLS.find((s) => s.key === 'perception'), mods)
  const effectiveAc = num(char.ac) + mods.acBonus
  const effectiveWalk = num(char.speeds?.walk, 30) + mods.walkSpeedBonus
  const hpSt = hpStatus(char.hp)
  const canCast = hasSpellcasting(char)
  const spellMod = abilityMod(char.abilities[char.magic?.ability || 'int'])
  const standing = STANDINGS.find((s) => s.value === char.standing) || STANDINGS[2]
  const stress = num(char.stress)
  const resolve = num(char.resolve)
  const nextThreshold = STRESS_THRESHOLDS.find((t) => t > stress)

  const setField = (k) => (v) => edit((d) => { d[k] = v })
  const doDamage = (n) => edit((d) => { d.hp = applyDamage(d.hp, n) })
  const doHeal = (n) => edit((d) => { d.hp = applyHealing(d.hp, n) })
  const setStressTo = (n) => edit((d) => {
    const r = setStress(d, n)
    d.stress = r.stress
    d.resolve = r.resolve
  })

  const preppedSpells = canCast
    ? (char.magic?.spells || []).filter((s) => s.prepared || num(s.level) === 0).slice(0, 8)
    : []

  const carried = carriedWeight(char)
  const cap = carryCapacity(char)

  // Compute total available spell slots for overview bar
  let slotAvail = 0
  let slotTotal = 0
  if (canCast) {
    for (let i = 1; i <= 9; i++) {
      const m = num(char.magic?.slots?.[i]?.max, 0)
      const u = num(char.magic?.slots?.[i]?.used, 0)
      slotTotal += m
      slotAvail += Math.max(0, m - u)
    }
    slotTotal += num(char.magic?.pact?.max, 0)
    slotAvail += Math.max(0, num(char.magic?.pact?.max, 0) - num(char.magic?.pact?.used, 0))
  }

  const ds = char.deathSaves || { successes: 0, failures: 0 }
  const showDeathSaves = num(char.hp.current) <= 0 || ds.successes > 0 || ds.failures > 0

  return (
    <div className="tab-grid-overview">
      {/* Top Character Identity Banner */}
      <section className="panel identity-hero span-full">
        <div className="id-hero-main">
          <button
            type="button"
            className="avatar lg id-portrait"
            onClick={() => onJumpTab('biography')}
            title="Edit portrait in Biography"
          >
            {char.bio?.portrait ? (
              <img src={char.bio.portrait} alt={`Portrait of ${char.name}`} />
            ) : (
              <span>{(char.name || '?')[0]}</span>
            )}
          </button>

          <div className="id-hero-info">
            <div className="id-hero-top">
              <div>
                <h2 className="char-display-name">{char.name || 'Unnamed Adventurer'}</h2>
                <p className="char-display-meta">
                  {[
                    [char.race, char.subrace && char.subrace !== char.race ? `(${char.subrace})` : ''].filter(Boolean).join(' '),
                    [char.class, char.subclass].filter(Boolean).join(' — '),
                    `Level ${char.level || 1}`,
                  ].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="row-inline">
                <Btn kind="ghost small" icon="moon" onClick={() => setRestOpen('short')}>Short Rest</Btn>
                <Btn kind="gold small" icon="sun" onClick={() => setRestOpen('long')}>Long Rest</Btn>
                <Btn
                  kind={editingId ? 'gold small' : 'ghost small'}
                  icon={editingId ? 'check' : 'edit'}
                  onClick={() => setEditingId((v) => !v)}
                >
                  {editingId ? 'Done' : 'Edit Identity'}
                </Btn>
              </div>
            </div>

            <div className="id-hero-tags">
              {char.birthsign && (
                <span className="meta-pill">
                  <Icon name="constellation" size={13} className="txt-gold" />
                  <span>{char.birthsign}</span>
                </span>
              )}
              {char.deity && char.deity.trim().toLowerCase() !== 'none' && (
                <span className="meta-pill">
                  <Icon name="shrine" size={13} className="txt-gold" />
                  <span>{char.deity} · {standing.label}</span>
                </span>
              )}
              {char.player && (
                <span className="meta-pill">
                  <Icon name="user" size={13} className="txt-muted" />
                  <span>Player: {char.player}</span>
                </span>
              )}
              <span className="meta-pill num">
                <Icon name="septim" size={13} className="txt-gold" />
                <span>{num(char.gear?.septims).toLocaleString()} Septims</span>
              </span>
              <span className="meta-pill num">
                <Icon name="inventory" size={13} className="txt-muted" />
                <span>{carried} / {cap} lb</span>
              </span>
            </div>
          </div>
        </div>

        {editingId && (
          <div className="id-edit-drawer">
            <div className="grid3">
              <Field className="span2" label="Character Name" value={char.name} onChange={setField('name')} />
              <Field
                label="Level"
                type="number"
                value={char.level}
                min={1}
                max={20}
                onChange={(v) => edit((d) => {
                  d.level = v === '' ? '' : clamp(v, 1, 20)
                  syncAllWeaponsToAttacks(d)
                })}
              />
              <Field label="Player" value={char.player} onChange={setField('player')} />
              <Field label="Race" value={char.race} onChange={setField('race')} />
              <Field label="Subrace" value={char.subrace} onChange={setField('subrace')} />
              <Field label="Class" value={char.class} onChange={setField('class')} />
              <Field label="Subclass" value={char.subclass} onChange={setField('subclass')} />
              <Field label="Birthsign" value={char.birthsign} onChange={setField('birthsign')} />
              <Field label="Patron Deity" value={char.deity} onChange={setField('deity')} />
            </div>
          </div>
        )}
      </section>

      {/* Essential Combat & Exploration Stats Strip */}
      <div className="stat-strip span-full">
        <StatTile
          label="Armor Class"
          value={effectiveAc}
          sub={mods.acBonus ? `Base ${char.ac} ${mods.acBonus > 0 ? `+${mods.acBonus}` : mods.acBonus} temp` : undefined}
          icon="shield"
          accent="silver"
          onClick={() => onJumpTab('combat')}
          title="Open Combat tab"
        />
        <StatTile
          label="Initiative"
          value={fmtMod(init)}
          sub={mods.initAdvantage ? 'Advantage · Click to roll' : 'Click to roll'}
          icon="d20"
          accent="gold"
          onClick={() => rollD20(init, 'Initiative')}
        />
        <StatTile
          label="Speed"
          value={`${effectiveWalk} ft`}
          sub={[
            mods.walkSpeedBonus ? `+${mods.walkSpeedBonus} ft bonus` : '',
            num(char.speeds?.fly) > 0 ? `Fly ${char.speeds.fly}` : '',
            num(char.speeds?.swim) > 0 ? `Swim ${char.speeds.swim}` : '',
            num(char.speeds?.climb) > 0 ? `Climb ${char.speeds.climb}` : '',
          ].filter(Boolean).join(' · ') || 'Walking'}
          icon="speed"
        />
        <StatTile
          label="Proficiency"
          value={fmtMod(pb)}
          sub={`Level ${char.level || 1}`}
          icon="award"
        />
        <StatTile
          label="Passive Perc."
          value={passivePerc}
          sub="10 + Perception"
          icon="eye"
          onClick={() => onJumpTab('attributes')}
        />
        {canCast && (
          <StatTile
            label="Spell DC / Atk"
            value={`${8 + pb + spellMod}`}
            sub={`Atk ${fmtMod(pb + spellMod)} · ${(char.magic?.ability || 'int').toUpperCase()}`}
            icon="magicka"
            accent="magicka"
            onClick={() => rollD20(pb + spellMod, 'Spell Attack')}
          />
        )}
      </div>

      {/* Left Column: Primary Resources (Vitals + Stress/Resolve) */}
      <div className="col-stack">
        <Section
          title="Vitality & Hit Points"
          icon="health"
          right={
            <Badge tone={hpSt.key === 'healthy' ? 'good' : hpSt.key === 'bloodied' ? 'warn' : 'danger'}>
              {hpSt.label}
            </Badge>
          }
        >
          <HpBar hp={char.hp} />

          <div className="hp-quick-row">
            <Btn kind="danger small" onClick={() => doDamage(1)}>−1</Btn>
            <Btn kind="good small" onClick={() => doHeal(1)}>+1</Btn>
            <input
              className="hp-amt-input num"
              type="number"
              inputMode="numeric"
              placeholder="Amt"
              aria-label="Damage or healing amount"
              value={hpAmt}
              onChange={(e) => setHpAmt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && num(hpAmt)) {
                  doDamage(num(hpAmt))
                  setHpAmt('')
                }
              }}
            />
            <Btn kind="danger small" disabled={!num(hpAmt)} onClick={() => { doDamage(num(hpAmt)); setHpAmt('') }}>
              Damage
            </Btn>
            <Btn kind="good small" disabled={!num(hpAmt)} onClick={() => { doHeal(num(hpAmt)); setHpAmt('') }}>
              Heal
            </Btn>
          </div>

          {showDeathSaves && (
            <div className="death-saves-box">
              <div className="ds-head">
                <span><Icon name="skull" size={14} /> Death Saves</span>
                {ds.failures >= 3 ? (
                  <Badge tone="danger">Dead</Badge>
                ) : ds.successes >= 3 ? (
                  <Badge tone="good">Stabilized</Badge>
                ) : (
                  <Badge tone="danger">Dying</Badge>
                )}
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
              </div>
            </div>
          )}

          {canCast && slotTotal > 0 && (
            <div className="overview-magicka">
              <ResourceBar
                tone="magicka"
                value={slotAvail}
                max={slotTotal}
                label="Spell Slots Remaining"
                rightText={`${slotAvail} / ${slotTotal}`}
                compact
              />
            </div>
          )}
        </Section>

        <Section
          title="Stress & Resolve"
          icon="stress"
          right={
            <span className="num muted-inline">
              Stress {stress}/{STRESS_MAX} · Resolve {resolve}/{RESOLVE_MAX}
            </span>
          }
        >
          <div className="meter-group">
            <div className="meter-head-row">
              <span className="meter-lbl"><Icon name="stress" size={13} className="txt-amber" /> Stress</span>
              <div className="stepper">
                <button type="button" className="step-btn" onClick={() => setStressTo(stress - 1)} disabled={stress <= 0} aria-label="Decrease stress">
                  <Icon name="minus" size={13} />
                </button>
                <b className="num">{stress}</b>
                <button type="button" className="step-btn" onClick={() => setStressTo(stress + 1)} disabled={stress >= STRESS_MAX} aria-label="Increase stress">
                  <Icon name="plus" size={13} />
                </button>
              </div>
            </div>
            <StressMeter value={stress} onSet={setStressTo} />
            <p className="micro-hint">
              {nextThreshold ? `Reaching Stress ${nextThreshold} deducts 1 Resolve.` : 'Maximum Stress reached.'}
            </p>
          </div>

          <div className="meter-group">
            <div className="meter-head-row">
              <span className="meter-lbl">
                <Icon name="resolve" size={13} className="txt-stamina" /> Resolve
                {resolve === 0 && <Badge tone="danger">Shattered</Badge>}
                {resolve > 0 && resolve <= 2 && <Badge tone="warn">Shaky</Badge>}
              </span>
              <div className="stepper">
                <button type="button" className="step-btn" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) - 1, 0, RESOLVE_MAX) })} disabled={resolve <= 0} aria-label="Decrease resolve">
                  <Icon name="minus" size={13} />
                </button>
                <b className="num">{resolve}</b>
                <button type="button" className="step-btn" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) + 1, 0, RESOLVE_MAX) })} disabled={resolve >= RESOLVE_MAX} aria-label="Increase resolve">
                  <Icon name="plus" size={13} />
                </button>
              </div>
            </div>
            <ResolveMeter value={resolve} onSet={(n) => edit((d) => { d.resolve = n })} />
          </div>
        </Section>
      </div>

      {/* Right Column: Quick Abilities, Quick Actions, Active Conditions & Standing */}
      <div className="col-stack">
        <Section
          title="Quick Abilities & Resources"
          icon="award"
          right={<Btn kind="ghost small" onClick={() => onJumpTab('magic')}>All Abilities</Btn>}
        >
          {(char.activeEffects?.length || 0) > 0 && (
            <div className="active-effects-strip mb-sm">
              {char.activeEffects.map((eff) => (
                <div key={eff.id} className="active-eff-pill">
                  <Icon name="flame" size={12} />
                  <span><b>{eff.label}</b>{eff.duration ? ` · ${eff.duration}` : ''}</span>
                  <button
                    type="button"
                    onClick={() => edit((d) => { d.activeEffects = (d.activeEffects || []).filter((x) => x.id !== eff.id) })}
                    title="End effect"
                    aria-label={`End ${eff.label}`}
                  >
                    <Icon name="close" size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {quickAbilities.length === 0 ? (
            <p className="muted-inline">No active or limited-use abilities pinned yet. Pin abilities from Magic &amp; Abilities.</p>
          ) : (
            <div className="quick-abilities-grid">
              {quickAbilities.map((f) => (
                <AbilityCard
                  key={f.id}
                  feature={f}
                  pool={f.resourcePool ? pools[f.resourcePool] : null}
                  char={char}
                  edit={edit}
                  compact
                  isDm={isDm}
                  onEditFeature={setEditingFeature}
                  onTogglePin={togglePin}
                />
              ))}
            </div>
          )}
        </Section>

        <Section
          title="Frequent Actions & Attacks"
          icon="combat"
          right={<Btn kind="ghost small" onClick={() => onJumpTab('combat')}>Full Combat</Btn>}
        >
          {(char.attacks || []).length === 0 ? (
            <p className="muted-inline">No attacks configured yet. Equip a weapon in Inventory or add an attack in Combat.</p>
          ) : (
            <div className="quick-atk-list">
              {char.attacks.map((atk) => (
                <div className="quick-atk-row" key={atk.id}>
                  <div className="qa-info">
                    <b>{atk.name}</b>
                    <small>
                      {[atk.type, atk.usesAmmo ? `Ammo: ${atk.ammo || 'Sufficient'}` : '', atk.notes]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                  <div className="qa-rolls">
                    <button
                      type="button"
                      className="roll-chip hit num"
                      onClick={() => rollD20(num(atk.bonus), `${atk.name} (To Hit)`)}
                      title={`Roll to hit (${fmtMod(num(atk.bonus))})`}
                    >
                      <Icon name="d20" size={12} /> {fmtMod(num(atk.bonus))}
                    </button>
                    {atk.damage && (
                      <button
                        type="button"
                        className="roll-chip dmg num"
                        onClick={() => rollFormula(atk.damage, `${atk.name} Damage`)}
                        title={`Roll damage (${atk.damage})`}
                      >
                        {atk.damage}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {canCast && preppedSpells.length > 0 && (
            <div className="overview-spells-wrap">
              <div className="subhead-row">
                <h4>Prepared Spells</h4>
                <button type="button" className="btn-link" onClick={() => onJumpTab('magic')}>
                  Open Grimoire →
                </button>
              </div>
              <div className="quick-spell-grid">
                {preppedSpells.map((sp) => (
                  <button
                    type="button"
                    key={sp.id}
                    className="qs-pill"
                    onClick={() => onJumpTab('magic')}
                    title={sp.desc || sp.name}
                  >
                    <b>{sp.name}</b>
                    <small>{num(sp.level) === 0 ? 'Cantrip' : `Lv ${sp.level}`}{sp.castTime ? ` · ${sp.castTime}` : ''}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Section>

        <Section
          title="Active Conditions & Afflictions"
          icon="warn"
          right={<Btn kind="ghost small" onClick={() => onJumpTab('combat')}>Manage</Btn>}
        >
          {(char.conditions?.length || 0) === 0 && (char.features?.afflictions?.length || 0) === 0 ? (
            <p className="muted-inline">No active conditions or afflictions.</p>
          ) : (
            <div className="chip-row">
              {(char.conditions || []).map((c) => (
                <button
                  key={c}
                  type="button"
                  className="chip on bad"
                  onClick={() => edit((d) => { d.conditions = d.conditions.filter((x) => x !== c) })}
                  title="Click to remove condition"
                >
                  <span>{c}</span>
                  <Icon name="close" size={12} />
                </button>
              ))}
              {(char.features?.afflictions || []).map((a) => (
                <Badge key={a.id} tone="danger" icon="skull">
                  {a.name}
                </Badge>
              ))}
            </div>
          )}
        </Section>

        <Section
          title="Divine Favor & Standing"
          icon="shrine"
          right={
            <Badge tone={standing.value > 0 ? 'gold' : standing.value < 0 ? 'danger' : 'neutral'}>
              {standing.label} ({standing.value > 0 ? '+' : ''}{standing.value})
            </Badge>
          }
        >
          <div className="standing-track">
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
          {char.favorNote && <p className="favor-quote">“{char.favorNote}”</p>}
        </Section>
      </div>

      {editingFeature && (
        <FeatureEditorModal
          feature={editingFeature}
          pool={editingFeature.resourcePool ? pools[editingFeature.resourcePool] : null}
          char={char}
          edit={edit}
          isDm={isDm}
          onClose={() => setEditingFeature(null)}
        />
      )}

      {restOpen && (
        <RestModal
          char={char}
          edit={edit}
          pools={pools}
          catalog={featureCatalog}
          isDm={isDm}
          initialType={restOpen}
          onClose={() => setRestOpen(null)}
        />
      )}
    </div>
  )
}
