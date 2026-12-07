// ---------------------------------------------------------------
// db.js - loads & caches the compendium JSON files from /db/
// ---------------------------------------------------------------
import { useEffect, useState } from 'react'

const cache = {}
const pending = {}

export function loadDb(name) {
  if (cache[name]) return Promise.resolve(cache[name])
  if (!pending[name]) {
    pending[name] = fetch(`${import.meta.env.BASE_URL}db/${name}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`Could not load ${name} database`)
        return r.json()
      })
      .then((data) => {
        cache[name] = data
        return data
      })
  }
  return pending[name]
}

export function useDb(name, active = true) {
  const [data, setData] = useState(cache[name] || null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(active && !cache[name])

  useEffect(() => {
    if (!active || cache[name]) {
      if (cache[name]) { setData(cache[name]); setLoading(false) }
      return
    }
    let alive = true
    setLoading(true)
    loadDb(name)
      .then((d) => { if (alive) { setData(d); setLoading(false) } })
      .catch((e) => { if (alive) { setError(e.message || 'Load failed'); setLoading(false) } })
    return () => { alive = false }
  }, [name, active])

  return { data, loading, error }
}
