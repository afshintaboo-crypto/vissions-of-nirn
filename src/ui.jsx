// ---------------------------------------------------------------
// ui.jsx - Unified Design System Primitives (Obsidian & Gold)
// Reusable building blocks shared across every screen & tab.
// ---------------------------------------------------------------
import React, { useEffect, useState } from 'react'
import { Icon } from './icons.jsx'

export function Section({
  title,
  subtitle,
  right,
  children,
  className = '',
  icon,
  collapsible = false,
  defaultOpen = true,
  compact = false,
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`panel ${compact ? 'panel-compact' : ''} ${className} ${collapsible && !open ? 'collapsed' : ''}`}>
      {(title || right) && (
        <header className="panel-head">
          {collapsible ? (
            <button
              type="button"
              className="panel-toggle"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
            >
              <span className="panel-title-wrap">
                {icon && <span className="panel-ico">{typeof icon === 'string' ? <Icon name={icon} size={15} /> : icon}</span>}
                <span className="panel-titles">
                  <h3>{title}</h3>
                  {subtitle && <small className="panel-sub">{subtitle}</small>}
                </span>
              </span>
              <span className="panel-chev">
                <Icon name={open ? 'chevronDown' : 'forward'} size={15} />
              </span>
            </button>
          ) : (
            <div className="panel-title-wrap">
              {icon && <span className="panel-ico">{typeof icon === 'string' ? <Icon name={icon} size={15} /> : icon}</span>}
              <span className="panel-titles">
                <h3>{title}</h3>
                {subtitle && <small className="panel-sub">{subtitle}</small>}
              </span>
            </div>
          )}
          {right && <div className="panel-right">{right}</div>}
        </header>
      )}
      {(!collapsible || open) && <div className="panel-body">{children}</div>}
    </section>
  )
}

export function Divider({ label }) {
  return (
    <div className="orn-divider" role="separator" aria-hidden={!label}>
      <span className="orn-line" />
      {label ? (
        <span className="orn-label">{label}</span>
      ) : (
        <span className="orn-gem" aria-hidden="true" />
      )}
      <span className="orn-line" />
    </div>
  )
}

export function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  className = '',
  inputMode,
  min,
  max,
  suffix,
  autoFocus,
  disabled,
}) {
  const isNum = type === 'number'
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      <span className="field-box">
        <input
          type={isNum ? 'number' : type}
          inputMode={isNum ? inputMode || 'numeric' : inputMode}
          value={value ?? ''}
          min={min}
          max={max}
          placeholder={placeholder}
          autoFocus={autoFocus}
          disabled={disabled}
          onChange={(e) => {
            const v = e.target.value
            onChange(isNum ? (v === '' || v === '-' ? '' : Number(v)) : v)
          }}
          onFocus={(e) => { if (isNum) e.target.select() }}
        />
        {suffix && <span className="suffix">{suffix}</span>}
      </span>
    </label>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search…', autoFocus = false, className = '' }) {
  return (
    <div className={`search-box ${className}`}>
      <Icon name="search" size={15} className="search-ico" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" className="search-clear" onClick={() => onChange('')} aria-label="Clear search">
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  )
}

export function TextArea({ label, value, onChange, rows = 3, placeholder, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      <textarea
        rows={rows}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

export function Select({ label, value, onChange, options, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      <span className="field-box select-box">
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => {
            const v = typeof o === 'object' ? o.value : o
            const l = typeof o === 'object' ? o.label : o
            return <option key={v} value={v}>{l}</option>
          })}
        </select>
        <Icon name="chevronDown" size={14} className="select-caret" />
      </span>
    </label>
  )
}

// Two-tap destructive confirmation button
export function DeleteBtn({ onConfirm, label, title = 'Delete', iconOnly = false }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 2800)
    return () => clearTimeout(t)
  }, [armed])

  return (
    <button
      type="button"
      className={`btn-del ${armed ? 'armed' : ''} ${iconOnly ? 'icon-only' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        if (armed) {
          setArmed(false)
          onConfirm()
        } else {
          setArmed(true)
        }
      }}
      aria-label={armed ? 'Confirm delete' : title}
      title={armed ? 'Click again to confirm' : title}
    >
      <Icon name="trash" size={14} />
      {armed ? <span>Confirm?</span> : (label && !iconOnly ? <span>{label}</span> : null)}
    </button>
  )
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div className="modal-backdrop" onClick={onCancel} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="modal-head-title">
            <Icon name={danger ? 'warn' : 'info'} size={17} className={danger ? 'txt-danger' : 'txt-gold'} />
            <h3 id="confirm-title">{title}</h3>
          </div>
          <button type="button" className="modal-close" onClick={onCancel} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>
        <div className="modal-body confirm-body">
          <p>{message}</p>
        </div>
        <footer className="modal-foot">
          <Btn kind="ghost" onClick={onCancel}>{cancelLabel}</Btn>
          <Btn kind={danger ? 'danger' : 'gold'} onClick={onConfirm}>{confirmLabel}</Btn>
        </footer>
      </div>
    </div>
  )
}

export function Btn({ children, onClick, kind = '', className = '', icon, ...rest }) {
  return (
    <button type="button" className={`btn ${kind} ${className}`} onClick={onClick} {...rest}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </button>
  )
}

export function Badge({ children, tone = 'neutral', icon, className = '' }) {
  return (
    <span className={`badge tone-${tone} ${className}`}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  )
}

export function StatTile({ label, value, sub, icon, accent = '', onClick, title }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`stat-tile ${accent} ${onClick ? 'interactive' : ''}`}
      onClick={onClick}
      title={title}
    >
      <div className="stat-tile-top">
        {icon && <Icon name={icon} size={13} className="stat-tile-ico" />}
        <span className="stat-tile-label">{label}</span>
      </div>
      <b className="stat-tile-val num">{value}</b>
      {sub && <small className="stat-tile-sub">{sub}</small>}
    </Tag>
  )
}

export function ResourceBar({ value, max, temp = 0, tone = 'health', label, rightText, compact = false }) {
  const safeMax = Math.max(1, Number(max) || 1)
  const safeVal = Math.max(0, Math.min(safeMax, Number(value) || 0))
  const pct = (safeVal / safeMax) * 100
  const tempPct = temp > 0 ? Math.min(100 - pct, (temp / safeMax) * 100) : 0
  return (
    <div className={`res-bar-wrap ${compact ? 'compact' : ''}`}>
      {(label || rightText) && (
        <div className="res-bar-meta">
          {label && <span className="res-bar-label">{label}</span>}
          {rightText && <span className="res-bar-num num">{rightText}</span>}
        </div>
      )}
      <div className={`res-bar tone-${tone}`} role="progressbar" aria-valuenow={safeVal} aria-valuemin={0} aria-valuemax={safeMax}>
        <span className="res-bar-fill" style={{ width: `${pct}%` }} />
        {tempPct > 0 && <span className="res-bar-temp" style={{ left: `${pct}%`, width: `${tempPct}%` }} />}
      </div>
    </div>
  )
}

export function EmptyState({ icon = 'diamond', title, hint, action }) {
  return (
    <div className="empty-state">
      <Icon name={icon} size={22} className="empty-ico" />
      <p className="empty-title">{title}</p>
      {hint && <p className="empty-hint">{hint}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

// Progressive-disclosure list editor: displays clean scannable cards that
// expand to full edit inputs only when opened, dramatically reducing clutter.
export function ListEditor({
  items,
  onChange,
  makeBlank,
  fields,
  addLabel = 'Add',
  empty = 'Nothing recorded yet.',
  emptyIcon = 'diamond',
  extra,
  renderSummary,
  defaultExpanded = false,
}) {
  const [editingIds, setEditingIds] = useState({})
  const update = (idx, key, value) => {
    const next = items.map((it, i) => (i === idx ? { ...it, [key]: value } : it))
    onChange(next)
  }
  const toggleEdit = (id) => setEditingIds((m) => ({ ...m, [id]: !m[id] }))
  const addNew = () => {
    const fresh = makeBlank()
    onChange([...items, fresh])
    setEditingIds((m) => ({ ...m, [fresh.id]: true }))
  }

  const nameField = fields[0]
  const rest = fields.slice(1)

  return (
    <div className="list-editor">
      {items.length === 0 && <EmptyState icon={emptyIcon} title={empty} />}
      {items.map((it, idx) => {
        const key = it.id || idx
        const isEditing = defaultExpanded || !!editingIds[key] || !(it[nameField.key] || '').toString().trim()
        const descField = rest.find((f) => f.type === 'textarea')
        const subMeta = rest
          .filter((f) => f.type !== 'textarea' && f.type !== 'check' && it[f.key] !== '' && it[f.key] !== undefined && it[f.key] !== null)
          .slice(0, 3)
          .map((f) => {
            const val = it[f.key]
            if (f.key === 'weight') return `${val} lb`
            if (f.key === 'qty') return `×${val}`
            return String(val)
          })
          .join(' · ')

        return (
          <div className={`item-card ${isEditing ? 'editing' : ''}`} key={key}>
            {!isEditing ? (
              <div className="item-summary" onClick={() => toggleEdit(key)}>
                <div className="item-summary-main">
                  {renderSummary ? renderSummary(it, idx, (patch) => onChange(items.map((x, i) => (i === idx ? { ...x, ...patch } : x)))) : (
                    <>
                      <div className="item-summary-title">
                        <b>{it[nameField.key] || 'Untitled'}</b>
                        {subMeta && <small>{subMeta}</small>}
                      </div>
                      {descField && it[descField.key] && (
                        <p className="item-summary-desc">{it[descField.key]}</p>
                      )}
                    </>
                  )}
                </div>
                <div className="item-summary-actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="icon-btn" onClick={() => toggleEdit(key)} aria-label="Edit" title="Edit">
                    <Icon name="edit" size={14} />
                  </button>
                  <DeleteBtn iconOnly onConfirm={() => onChange(items.filter((_, i) => i !== idx))} />
                </div>
              </div>
            ) : (
              <div className="item-edit-body">
                <div className="card-top">
                  <Field
                    className="grow"
                    label={nameField.label}
                    value={it[nameField.key]}
                    onChange={(v) => update(idx, nameField.key, v)}
                    type={nameField.type === 'number' ? 'number' : 'text'}
                  />
                  {!defaultExpanded && (
                    <button
                      type="button"
                      className="icon-btn done-btn"
                      onClick={() => toggleEdit(key)}
                      title="Done editing"
                      aria-label="Done editing"
                    >
                      <Icon name="check" size={15} />
                    </button>
                  )}
                  <DeleteBtn iconOnly onConfirm={() => onChange(items.filter((_, i) => i !== idx))} />
                </div>
                <div className="card-grid">
                  {rest.map((f) => {
                    const common = { label: f.label, value: it[f.key], className: f.span === 2 ? 'span2' : '' }
                    if (f.type === 'textarea') return <TextArea key={f.key} {...common} rows={f.rows || 2} onChange={(v) => update(idx, f.key, v)} />
                    if (f.type === 'select') return <Select key={f.key} {...common} options={f.options} onChange={(v) => update(idx, f.key, v)} />
                    if (f.type === 'number') return <Field key={f.key} {...common} type="number" onChange={(v) => update(idx, f.key, v)} />
                    if (f.type === 'check') {
                      return (
                        <label key={f.key} className="check">
                          <input type="checkbox" checked={!!it[f.key]} onChange={(e) => update(idx, f.key, e.target.checked)} />
                          <span>{f.label}</span>
                        </label>
                      )
                    }
                    return <Field key={f.key} {...common} onChange={(v) => update(idx, f.key, v)} />
                  })}
                </div>
                {extra && extra(it, idx, (patch) => onChange(items.map((x, i) => (i === idx ? { ...x, ...patch } : x))))}
              </div>
            )}
          </div>
        )
      })}
      <Btn kind="add" icon="plus" onClick={addNew}>{addLabel}</Btn>
    </div>
  )
}

// Tag-style list (languages, conditions...). Click to remove, type to add.
export function Chips({ values, onChange, placeholder = 'Add…', suggestions }) {
  const [text, setText] = useState('')
  const add = (v) => {
    const t = v.trim()
    if (t && !values.includes(t)) onChange([...values, t])
    setText('')
  }
  return (
    <div className="chips">
      <div className="chip-row">
        {values.map((v) => (
          <button type="button" key={v} className="chip on" onClick={() => onChange(values.filter((x) => x !== v))} title="Click to remove">
            <span>{v}</span>
            <Icon name="close" size={12} />
          </button>
        ))}
        {values.length === 0 && <span className="muted-inline">None recorded</span>}
      </div>
      <div className="chip-add">
        <input
          value={text}
          placeholder={placeholder}
          list={suggestions ? 'sugg' : undefined}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text) } }}
        />
        <Btn kind="small" icon="plus" onClick={() => add(text)} disabled={!text.trim()}>Add</Btn>
      </div>
    </div>
  )
}

// Angular diamond pips: click pip n to set value to n (click current to decrement)
export function Pips({ count, value, onChange, kind = '' }) {
  return (
    <div className={`pips ${kind}`}>
      {Array.from({ length: count }, (_, i) => (
        <button
          type="button"
          key={i}
          className={`pip ${i < value ? 'on' : ''}`}
          aria-label={`${i + 1} of ${count}`}
          aria-pressed={i < value}
          onClick={() => onChange(value === i + 1 ? i : i + 1)}
        />
      ))}
    </div>
  )
}

export function Toast({ messages }) {
  if (!messages.length) return null
  return (
    <div className="toasts" role="status" aria-live="polite">
      {messages.map((m) => (
        <div key={m.id} className={`toast ${m.kind || ''}`}>
          <Icon name={m.kind === 'bad' ? 'warn' : m.kind === 'good' ? 'checkCircle' : 'diamond'} size={15} />
          <span>{m.text}</span>
        </div>
      ))}
    </div>
  )
}
