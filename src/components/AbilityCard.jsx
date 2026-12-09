// ---------------------------------------------------------------
// components/AbilityCard.jsx - Reusable Interactive Ability Card
// Connects directly to the shared resource pool & active effect state.
// ---------------------------------------------------------------
import React, { useState } from 'react'
import { Icon } from '../icons.jsx'
import { Badge, Btn, Pips, ResourceBar } from '../ui.jsx'
import { rollFormula, rollD20 } from '../dice.js'
import { num } from '../model.js'
import {
  spendResource, restoreResource, createActiveEffect,
} from '../featureEngine.js'

const RECOVERY_LABELS = {
  short: 'Short Rest',
  long: 'Long Rest',
  turn: 'Per Turn',
  round: 'Per Round',
  manual: 'Manual',
  special: 'Special',
  none: '',
}

export default function AbilityCard({
  feature,
  pool,
  char,
  edit,
  compact = false,
  isDm = false,
  onEditFeature,
  onTogglePin,
  onNotify,
}) {
  const [expanded, setExpanded] = useState(false)
  const [selectedOpt, setSelectedOpt] = useState(feature.options?.[0]?.id || '')
  const [layAmt, setLayAmt] = useState('5')
  const [lastUndo, setLastUndo] = useState(null)

  const hasPool = Boolean(pool)
  const isUnlimited = Boolean(pool?.unlimited)
  const avail = hasPool ? (isUnlimited ? 999 : pool.available) : null
  const max = hasPool ? pool.max : 0
  const exhausted = hasPool && !isUnlimited && avail <= 0

  const activeEffect = (char.activeEffects || []).find(
    (e) => e.featureId === feature.id || (feature.tempEffect?.id && e.id === feature.tempEffect.id)
  )
  const isActive = Boolean(activeEffect)

  const behavior = feature.behavior || []
  const isPassiveOnly = behavior.length === 1 && behavior[0] === 'passive' && !feature.resolvedDice && !feature.tempEffect && !hasPool
  const isMastersFlourish = feature.id === '2014_bard_swords_blade-flourish' &&
    (feature.assignedClassLevel >= 14 || num(char.level) >= 14)

  const statusTone = isActive
    ? 'good'
    : exhausted
      ? 'danger'
      : isPassiveOnly
        ? 'neutral'
        : 'gold'

  const statusLabel = isActive
    ? 'Active'
    : exhausted
      ? 'Exhausted'
      : isPassiveOnly
        ? 'Passive'
        : hasPool
          ? (isUnlimited ? 'Unlimited' : `${avail}/${max}`)
          : 'Ready'

  const handleUseOrActivate = () => {
    // Special: Blade Flourish with option + optional Master's Flourish free 1d6
    if (feature.id === '2014_bard_swords_blade-flourish') {
      const opt = feature.options?.find((o) => o.id === selectedOpt) || feature.options?.[0]
      const useFreeD6 = isMastersFlourish && exhausted
      const die = useFreeD6 ? '1d6' : (pool?.die || feature.resolvedDice || '1d6')
      const res = rollFormula(die, `Blade Flourish: ${opt?.name || 'Flourish'}`)
      const rolledVal = res?.total || 0

      edit((d) => {
        if (!useFreeD6 && pool && !isUnlimited && pool.available > 0) {
          spendResource(d, pool.id, 1, pool.max)
        }
        if (opt?.tempEffect?.acBonusFromRoll && rolledVal > 0) {
          d.activeEffects = (d.activeEffects || []).filter((e) => e.id !== opt.tempEffect.id)
          d.activeEffects.push({
            id: opt.tempEffect.id,
            featureId: feature.id,
            label: `Defensive Flourish (+${rolledVal} AC)`,
            duration: 'Until start of next turn',
            modifiers: {},
            acBonus: rolledVal,
            startedAt: Date.now(),
            clearOnShortRest: true,
          })
        }
      })
      setLastUndo({ poolId: !useFreeD6 && pool ? pool.id : null, cost: 1, effectId: opt?.tempEffect?.id })
      onNotify?.(`${opt?.name || 'Blade Flourish'}: rolled ${rolledVal}${useFreeD6 ? " (Master's Flourish d6)" : ''}`)
      return
    }

    // Special: Lay on Hands variable HP spend
    if (feature.id === '2014_paladin_lay-on-hands') {
      const amt = Math.max(1, Math.min(avail || 0, num(layAmt, 1)))
      if (amt <= 0) return
      edit((d) => {
        spendResource(d, pool.id, amt, pool.max)
      })
      setLastUndo({ poolId: pool.id, cost: amt })
      onNotify?.(`Lay on Hands: spent ${amt} HP from pool`)
      return
    }

    // Standard resource / active / roll ability
    if (exhausted) return
    const cost = num(feature.resourceCost, 1) || 1
    let rolled = null
    if (feature.resolvedDice) {
      if (feature.resolvedDice === '1d20' || feature.resolvedDice === '1d100') {
        rolled = rollFormula(feature.resolvedDice, feature.name)
      } else {
        rolled = rollFormula(feature.resolvedDice, feature.name)
      }
    }

    edit((d) => {
      if (hasPool && !isUnlimited) {
        spendResource(d, pool.id, cost, pool.max)
      }
      if (feature.tempEffect) {
        d.activeEffects = (d.activeEffects || []).filter((e) => e.id !== feature.tempEffect.id)
        d.activeEffects.push(createActiveEffect(feature))
      }
    })
    setLastUndo({
      poolId: hasPool && !isUnlimited ? pool.id : null,
      cost,
      effectId: feature.tempEffect?.id || null,
    })
    if (rolled) {
      onNotify?.(`${feature.name}: rolled ${rolled.total}`)
    }
  }

  const handleDeactivate = () => {
    if (!activeEffect) return
    edit((d) => {
      d.activeEffects = (d.activeEffects || []).filter((e) => e.id !== activeEffect.id)
    })
  }

  const handleUndo = () => {
    if (!lastUndo) return
    edit((d) => {
      if (lastUndo.poolId) restoreResource(d, lastUndo.poolId, lastUndo.cost)
      if (lastUndo.effectId) {
        d.activeEffects = (d.activeEffects || []).filter((e) => e.id !== lastUndo.effectId)
      }
    })
    setLastUndo(null)
  }

  const originMeta = [
    feature.class ? `${feature.class}${feature.level ? ` Lv ${feature.level}` : ''}` : '',
    feature.subclass || '',
    feature.actionType && feature.actionType !== 'Passive' ? feature.actionType : '',
    RECOVERY_LABELS[feature.recovery] || '',
  ].filter(Boolean).join(' · ')

  return (
    <article className={`ability-card ${compact ? 'compact' : ''} ${isActive ? 'is-active' : ''} ${exhausted ? 'is-exhausted' : ''}`}>
      <div className="ab-head">
        <button
          type="button"
          className="ab-title-btn"
          onClick={() => setExpanded((v) => !v)}
          title="Click to expand details"
        >
          <span className={`ab-icon ${isActive ? 'active' : exhausted ? 'exhausted' : ''}`}>
            <Icon name={feature.icon || 'award'} size={compact ? 15 : 17} />
          </span>
          <span className="ab-titles">
            <span className="ab-name-row">
              <b>{feature.name}</b>
              <Badge tone={statusTone}>{statusLabel}</Badge>
              {feature.optional && <Badge tone="silver">Optional</Badge>}
            </span>
            {originMeta && <small className="ab-meta">{originMeta}</small>}
          </span>
        </button>

        <div className="ab-head-actions">
          {onTogglePin && (
            <button
              type="button"
              className={`icon-btn subtle ${feature.pinned ? 'pinned' : ''}`}
              onClick={() => onTogglePin(feature)}
              title={feature.pinned ? 'Unpin from Overview' : 'Pin to Overview'}
              aria-label={feature.pinned ? 'Unpin from Overview' : 'Pin to Overview'}
            >
              <Icon name={feature.pinned ? 'pin' : 'pinOff'} size={13} />
            </button>
          )}
          {onEditFeature && (
            <button
              type="button"
              className="icon-btn subtle"
              onClick={() => onEditFeature(feature)}
              title={isDm ? 'Edit Feature / DM Override' : 'Inspect / Notes / Edit'}
              aria-label="Edit feature"
            >
              <Icon name="edit" size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Resource Visualization (Shared Pool) */}
      {hasPool && !isUnlimited && max > 0 && (
        <div className="ab-resource">
          {max <= 8 && pool.unit !== 'hp' ? (
            <div className="ab-pips-row">
              <Pips
                kind="gold"
                count={max}
                value={avail}
                onChange={(nextAvail) => edit((d) => {
                  if (!d.resources) d.resources = {}
                  d.resources[pool.id] = { ...(d.resources[pool.id] || {}), used: Math.max(0, max - nextAvail) }
                })}
              />
              {pool.die && <span className="ab-die-tag num">{pool.die}</span>}
            </div>
          ) : (
            <ResourceBar
              tone={pool.tone || 'gold'}
              value={avail}
              max={max}
              label={pool.name}
              rightText={`${avail} / ${max} ${pool.unit}${pool.die ? ` (${pool.die})` : ''}`}
              compact
            />
          )}
        </div>
      )}

      {/* Short Mechanical Summary */}
      {!compact && feature.summary && (
        <p className="ab-summary">{feature.summary}</p>
      )}

      {/* Special Interactive Controls */}
      {!isPassiveOnly && (
        <div className="ab-controls">
          {feature.options?.length > 0 && (
            <select
              className="ab-opt-select"
              value={selectedOpt}
              onChange={(e) => setSelectedOpt(e.target.value)}
              aria-label={`Select option for ${feature.name}`}
            >
              {feature.options.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          )}

          {feature.id === '2014_paladin_lay-on-hands' && (
            <div className="ab-lay-row">
              <input
                type="number"
                className="ab-amt-input num"
                min={1}
                max={Math.max(1, avail || 1)}
                value={layAmt}
                onChange={(e) => setLayAmt(e.target.value)}
                aria-label="Lay on Hands HP amount"
              />
              <Btn kind="good small" disabled={exhausted} onClick={handleUseOrActivate}>
                Heal HP
              </Btn>
              <Btn
                kind="ghost small"
                disabled={(avail || 0) < 5}
                onClick={() => {
                  edit((d) => spendResource(d, pool.id, 5, pool.max))
                  setLastUndo({ poolId: pool.id, cost: 5 })
                  onNotify?.('Lay on Hands: spent 5 HP to cure disease/poison')
                }}
              >
                Cure (5)
              </Btn>
            </div>
          )}

          {feature.id !== '2014_paladin_lay-on-hands' && (
            <div className="ab-btn-row">
              {isActive ? (
                <Btn kind="danger small" icon="close" onClick={handleDeactivate}>
                  End {feature.tempEffect?.label || 'Effect'}
                </Btn>
              ) : (
                <Btn
                  kind={exhausted && !isMastersFlourish ? 'ghost small' : 'gold small'}
                  icon={feature.resolvedDice ? 'd20' : 'lightning'}
                  disabled={exhausted && !isMastersFlourish}
                  onClick={handleUseOrActivate}
                >
                  {isMastersFlourish && exhausted
                    ? "Master's Flourish (1d6)"
                    : feature.tempEffect
                      ? `Activate${feature.resolvedDice ? ` (${feature.resolvedDice})` : ''}`
                      : feature.resolvedDice
                        ? `Use / Roll (${feature.resolvedDice})`
                        : hasPool
                          ? 'Use'
                          : 'Activate'}
                </Btn>
              )}

              {hasPool && !isUnlimited && pool.used > 0 && (
                <button
                  type="button"
                  className="ab-mini-restore"
                  onClick={() => edit((d) => restoreResource(d, pool.id, 1))}
                  title="Restore 1 use"
                >
                  +1
                </button>
              )}

              {lastUndo && (
                <button
                  type="button"
                  className="ab-mini-restore"
                  onClick={handleUndo}
                  title="Undo last use"
                >
                  <Icon name="undo" size={11} /> Undo
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Expandable Full Details */}
      {expanded && (
        <div className="ab-details">
          {feature.desc && <p className="ab-desc">{feature.desc}</p>}
          {feature.scalingSummary && (
            <p className="ab-meta-line"><b>Scaling:</b> {feature.scalingSummary}</p>
          )}
          {feature.duration && (
            <p className="ab-meta-line"><b>Duration:</b> {feature.duration}</p>
          )}
          {feature.prereq && (
            <p className="ab-meta-line"><b>Prerequisites:</b> {feature.prereq}</p>
          )}
          {feature.personalNotes && (
            <p className="ab-note-box"><b>Notes:</b> {feature.personalNotes}</p>
          )}
          <div className="ab-footer-meta">
            <span>Source: {feature.source || 'PHB (2014)'}</span>
            {feature.license && <span>· {feature.license}</span>}
          </div>
        </div>
      )}
    </article>
  )
}
