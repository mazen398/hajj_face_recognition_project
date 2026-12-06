import { useEffect, useState } from 'react'

/**
 * Advances the simulation one step every `intervalMs` while `running` is true
 * and the browser tab is visible. Returns the current tick.
 */
export function useSimulationTick(running: boolean, intervalMs = 4000) {
  const [tick, setTick] = useState(0)
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (!running || !visible) return
    const timer = window.setInterval(() => setTick((current) => current + 1), intervalMs)
    return () => window.clearInterval(timer)
  }, [running, visible, intervalMs])

  return tick
}
