// Shared 6 single-digit code boxes (Reset / Verify screens).
// Digits auto-advance; Backspace on an empty box moves back.

import { useEffect, useRef } from 'react'

export default function CodeBoxes({
  value,
  onChange,
  autoFocusFirst = false,
}: {
  value: string[]
  onChange: (v: string[]) => void
  autoFocusFirst?: boolean
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (autoFocusFirst) refs.current[0]?.focus()
  }, [autoFocusFirst])

  const setDigit = (i: number, d: string) => {
    const next = [...value]
    next[i] = d.replace(/\D/g, '').slice(-1)
    onChange(next)
    if (d && i < value.length - 1) refs.current[i + 1]?.focus()
  }
  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus()
  }
  return (
    <div className="code-boxes">
      {value.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={d}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          inputMode="numeric"
          maxLength={1}
          aria-label={`${i + 1}`}
        />
      ))}
    </div>
  )
}
