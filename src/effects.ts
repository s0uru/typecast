import type { AsciiOptions } from './ascii'

export type FrameEffects = {
  light: (column: number, row: number) => number
  char: (column: number, row: number, char: string, level: number) => string
}

type Wave = {
  x: number
  y: number
  start: number
  previous?: AsciiOptions
}

export type Sweep = { x: number; y: number; radius: number; options: AsciiOptions }

const SCRAMBLE = '#%&@$*+=?/<>0123456789'
const WAVE_TIME = 1300
const WAVE_WIDTH = 9
const MAX_SWEEPS = 2
const POINTER_RADIUS = 13
const ROW_HEIGHT = 1.82

export class PictureEffects {
  private readonly enabled = !matchMedia('(prefers-reduced-motion: reduce)').matches
  private waves: Wave[] = []
  private pointer: { x: number; y: number } | null = null
  private pointerLight = 0
  private revealing = this.enabled
  private revealStart: number | null = null
  private previousRamp: string | null = null

  reveal(previousRamp: string | null) {
    this.revealing = this.enabled
    this.revealStart = null
    this.previousRamp = previousRamp
  }

  ripple(x: number, y: number) {
    if (this.enabled) this.waves.push({ x, y, start: performance.now() })
  }

  sweep(previous: AsciiOptions) {
    const wave = this.waves.at(-1)
    if (!wave) return
    wave.previous = previous
    const carrying = this.waves.filter((item) => item.previous)
    if (carrying.length > MAX_SWEEPS) carrying[0].previous = undefined
  }

  sweeps(aspect: number): Sweep[] {
    const now = performance.now()
    return this.waves.flatMap((wave) => {
      const age = (now - wave.start) / WAVE_TIME
      if (!wave.previous || age >= 1) return []
      const { x, y, previous } = wave
      return { x, y, options: previous, radius: waveRadius(wave, Math.max(0, age), aspect) }
    })
  }

  point(position: { x: number; y: number } | null) {
    this.pointer = this.enabled ? (position ?? this.pointer) : null
    this.pointerLight = this.enabled && position ? 1 : 0
  }

  get busy(): boolean {
    return this.revealing || this.waves.length > 0 || this.pointerLight > 0
  }

  frame(now: number, columns: number, rows: number): FrameEffects | null {
    this.waves = this.waves.filter((wave) => now - wave.start < WAVE_TIME)
    if (this.revealing) this.revealStart ??= now
    const duration = this.previousRamp ? 750 : 1500
    const progress = this.revealing ? ((now - this.revealStart!) / duration) * 1.2 : 2
    if (progress >= 1.2) this.revealing = false

    const pointer = this.pointerLight ? this.pointer : null
    if (!this.revealing && !this.waves.length && !pointer) return null

    const waves = this.waves.map((wave) => {
      const age = Math.max(0, now - wave.start) / WAVE_TIME
      return {
        x: wave.x * columns,
        y: wave.y * rows,
        radius: waveRadius(wave, age, (rows * ROW_HEIGHT) / columns) * columns,
        strength: wave.previous ? 1 - age * 0.5 : 1 - age,
        changes: wave.previous !== undefined,
      }
    })
    const farthest = Math.hypot(columns / 2, (rows / 2) * ROW_HEIGHT)
    const tick = Math.floor(now / 70)
    const order = (column: number, row: number) =>
      0.7 * (Math.hypot(column - columns / 2, (row - rows / 2) * ROW_HEIGHT) / farthest) +
      0.3 * noise(column, row)

    return {
      light: (column, row) => {
        let light = 0
        for (const wave of waves) {
          const distance = Math.hypot(column - wave.x, (row - wave.y) * ROW_HEIGHT)
          const offset = Math.abs(distance - wave.radius) / WAVE_WIDTH
          if (offset < 1) light += (1 - offset) * wave.strength
        }
        if (pointer) {
          const distance = Math.hypot(
            column - pointer.x * columns,
            (row - pointer.y * rows) * ROW_HEIGHT,
          )
          if (distance < POINTER_RADIUS) light += 0.55 * (1 - distance / POINTER_RADIUS) ** 2
        }
        if (progress < 1.2) {
          const age = progress - order(column, row)
          if (age > 0 && age < 0.2) light += 0.6 * (1 - age / 0.2)
        }
        return light
      },
      char: (column, row, char, level) => {
        for (const wave of waves) {
          if (!wave.changes) continue
          const distance = Math.hypot(column - wave.x, (row - wave.y) * ROW_HEIGHT)
          if (Math.abs(distance - wave.radius) < 2) return scramble(column, row, tick)
        }
        if (progress >= 1.2) return char
        const age = progress - order(column, row)
        if (age >= 0.2) return char
        if (age > 0) return scramble(column, row, tick)
        const ramp = this.previousRamp
        return ramp ? ramp[Math.round(level * (ramp.length - 1))] : ' '
      },
    }
  }
}

function waveRadius(wave: Wave, age: number, aspect: number): number {
  const reach = wave.previous
    ? Math.hypot(Math.max(wave.x, 1 - wave.x), Math.max(wave.y, 1 - wave.y) * aspect) * 1.03
    : 0.85
  return (1 - (1 - age) ** 2) * reach
}

function scramble(column: number, row: number, tick: number): string {
  return SCRAMBLE[Math.floor(noise(column + tick, row) * SCRAMBLE.length)]
}

function noise(x: number, y: number): number {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return value - Math.floor(value)
}

export function rippleKeys(deck: Element, pressed: Element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const origin = center(pressed)
  for (const key of deck.querySelectorAll('.key')) {
    const { x, y } = center(key)
    const distance = Math.hypot(x - origin.x, y - origin.y)
    const strength = 1 + 1.3 / (1 + distance / 260)
    key.animate(
      [{ filter: 'none' }, { filter: `brightness(${strength})`, offset: 0.3 }, { filter: 'none' }],
      { duration: 480, delay: distance * 0.7, easing: 'ease-out' },
    )
  }
}

function center(element: Element) {
  const box = element.getBoundingClientRect()
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
