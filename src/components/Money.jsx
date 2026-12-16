import { useEffect, useRef, useState } from 'react'
import { rupiah } from '../lib/format'

const noMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Angka bergerak dari nilai sebelumnya ke nilai baru; hasil akhirnya selalu tepat
export default function Money({ value }) {
  const target = Number(value) || 0
  const [shown, setShown] = useState(noMotion() ? target : 0)
  const from = useRef(shown)

  useEffect(() => {
    if (noMotion()) {
      setShown(target)
      return undefined
    }
    const start = from.current
    const began = performance.now()
    let frame
    const step = (now) => {
      const t = Math.min(1, (now - began) / 700)
      const next = t === 1 ? target : Math.round(start + (target - start) * (1 - (1 - t) ** 3))
      from.current = next
      setShown(next)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target])

  return rupiah(shown)
}
