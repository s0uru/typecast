import type { CSSProperties } from 'react'

type RangeProps = {
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  label?: string
  valueText?: string
}

export function Range({ value, min, max, step, onChange, label, valueText }: RangeProps) {
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={valueText}
      style={{ '--fill': `${fill}%` } as CSSProperties}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  )
}
