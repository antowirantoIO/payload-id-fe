'use client'

import { useEffect, useRef, useState } from 'react'

/** The caller keys its provider by workspace so a change of account resets the snapshot. */
export function usePartnerDemoState<T>(
  key: string,
  seed: () => T,
  parse: (value: unknown) => T | undefined,
) {
  const [value, setValue] = useState(seed)
  const [ready, setReady] = useState(false)
  const current = useRef(value)
  useEffect(() => {
    try {
      const restored = parse(JSON.parse(sessionStorage.getItem(key) ?? 'null'))
      if (restored !== undefined) {
        current.current = restored
        setValue(restored)
      }
    } catch {
      // Invalid or unavailable storage falls back to the in-memory fixture.
    }
    setReady(true)
  }, [key, parse])
  function commit(next: T) {
    if (!ready || current.current === next) return false
    current.current = next
    setValue(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      // The demo still works in memory when storage is unavailable.
    }
    return true
  }
  return { value, current, ready, commit }
}
