// ---------------------------------------------------------------
// ui.jsx - small reusable building blocks used on every tab.
// ---------------------------------------------------------------
import React, { useState } from 'react'

export function Section({ title, right, children, className = '', icon, collapsible = false, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`section ${className} ${collapsible && !open ? 'collapsed' : ''}`}>
      {(title || right) && (
        <header className="section-head">
          {collapsible ? (
            <button type="button" className="section-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              <h3>{icon}{title}</h3>
              <span className="chev">{open ? '▾' : '▸'}</span>
            </button>
          ) : (
            <h3>{icon}{title}</h3>
          )}
          {right && <div className="section-right">{right}</div>}
        </header>
      )}
      {(!collapsible || open) && children}
    </section>
  )
}

export function Divider() {
  return <div className="divider" aria-hidden="true" />
}

export function Field({ label, value, onChange, type = 'text', placeholder, className = '', inputMode, min, max, suffix }) {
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
          onChange={(e) => {
            const v = e.target.value
            onChange(isNum ? (v === '' || v === '-' ? '' : Number(v)) : v)
          }}
          onFocus={(e) => e.target.select()}
        />
        {suffix && <span className="suffix">{suffix}</span>}
      </span>
    </label>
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
      <span className="field-box">
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => {
            const v = typeof o === 'object' ? o.value : o
            const l = typeof o === 'object' ? o.label : o
            return <option key={v} value={v}>{l}</option>
          })}
        </select>
      </span>
    </label>
  )
}

// A button that needs two taps (so you can't delete by accident)
export function DeleteBtn({ onConfirm, label = '✕' }) {
  const [armed, setArmed] = useState(false)
  return (
    <button
      type="button"
      className={`btn-del ${armed ? 'armed' : ''}`}
      onClick={() => {
        if (armed) onConfirm()
        else { setArmed(true); setTimeout(() => setArmed(false), 2500) }
      }}
      aria-label="Delete"
    >
      {armed ? 'Sure?' : label}
    </button>
  )
}

export function Btn({ children, onClick, kind = '', className = '', ...rest }) {
  return (
    <button type="button" className={`btn ${kind} ${className}`} onClick={onClick} {...rest}>
      {children}
    </button>
  )
}

// Editable list of cards. `fields` describes each input on a card.
// fields: [{ key, label, type: 'text'|'number'|'textarea'|'select'|'check', options, span }]
export function ListEditor({ items, onChange, makeBlank, fields, addLabel = 'Add', empty = 'Nothing here yet.', title, extra }) {
  const update = (idx, key, value) => {
    const next = items.map((it, i) => (i === idx ? { ...it, [key]: value } : it))
    onChange(next)
  }
  const nameField = fields[0]
  const rest = fields.slice(1)
  return (
    <div className="list-editor">
      {items.length === 0 && <p className="empty">{empty}</p>}
      {items.map((it, idx) => (
        <div className="card" key={it.id || idx}>
          <div className="card-top">
            <Field className="grow" label={nameField.label} value={it[nameField.key]} onChange={(v) => update(idx, nameField.key, v)} type={nameField.type === 'number' ? 'number' : 'text'} />
            <DeleteBtn onConfirm={() => onChange(items.filter((_, i) => i !== idx))} />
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
      ))}
      <Btn kind="add" onClick={() => onChange([...items, makeBlank()])}>＋ {addLabel}</Btn>
    </div>
  )
}

// Tag-style list (languages, conditions...). Tap to remove, type to add.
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
          <button type="button" key={v} className="chip on" onClick={() => onChange(values.filter((x) => x !== v))} title="Tap to remove">
            {v} <span aria-hidden>×</span>
          </button>
        ))}
        {values.length === 0 && <span className="empty">None</span>}
      </div>
      <div className="chip-add">
        <input
          value={text}
          placeholder={placeholder}
          list={suggestions ? 'sugg' : undefined}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text) } }}
        />
        <Btn kind="small" onClick={() => add(text)}>Add</Btn>
      </div>
    </div>
  )
}

// Row of round pips: tap pip n to set the value to n (tap the current one to go down by one)
export function Pips({ count, value, onChange, kind = '' }) {
  return (
    <div className={`pips ${kind}`}>
      {Array.from({ length: count }, (_, i) => (
        <button
          type="button"
          key={i}
          className={`pip ${i < value ? 'on' : ''}`}
          aria-label={`${i + 1}`}
          onClick={() => onChange(value === i + 1 ? i : i + 1)}
        />
      ))}
    </div>
  )
}

export function Toast({ messages }) {
  if (!messages.length) return null
  return (
    <div className="toasts" role="status">
      {messages.map((m) => <div key={m.id} className={`toast ${m.kind || ''}`}>{m.text}</div>)}
    </div>
  )
}
