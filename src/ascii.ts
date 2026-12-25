import type { PictureEffects } from './effects'

export type AsciiOptions = {
  columns: number
  ramp: string
  contrast: number
  invert: boolean
  color: boolean
  brighten: boolean
}

export type Frame = {
  image: CanvasImageSource
  x?: number
  y?: number
  width: number
  height: number
}

export type Exposure = { levels: Levels | null }

type Levels = { black: number; white: number; gamma: number }

const GLOW = 0.2
const TARGET_LIGHT = 0.42
const MIN_GAMMA = 0.5
const OUTPUT_WIDTH = 1600
const FONT = 'Consolas, "Cascadia Mono", Menlo, monospace'
const BACKGROUND = '#080b14'
const FOREGROUND = '#e8ecf5'

const sampler = document.createElement('canvas')
const samplerContext = sampler.getContext('2d', { willReadFrequently: true })!

export function renderAscii(
  frame: Frame,
  output: HTMLCanvasElement,
  options: AsciiOptions,
  exposure: Exposure = { levels: null },
  effects?: PictureEffects,
): string {
  const context = output.getContext('2d')!
  const { columns, ramp, contrast, invert, color } = options

  context.font = `100px ${FONT}`
  const charRatio = context.measureText('M').width / 100
  const cellWidth = OUTPUT_WIDTH / columns
  const cellHeight = cellWidth / charRatio
  const rows = Math.max(
    1,
    Math.round((columns * frame.height * charRatio) / frame.width),
  )

  if (sampler.width !== columns) sampler.width = columns
  if (sampler.height !== rows) sampler.height = rows
  samplerContext.imageSmoothingQuality = 'high'
  samplerContext.fillStyle = '#000'
  samplerContext.fillRect(0, 0, columns, rows)
  samplerContext.drawImage(
    frame.image,
    frame.x ?? 0,
    frame.y ?? 0,
    frame.width,
    frame.height,
    0,
    0,
    columns,
    rows,
  )
  const imageData = samplerContext.getImageData(0, 0, columns, rows)
  const pixels = imageData.data
  if (options.brighten) {
    brightenPixels(pixels, exposure)
  }

  const height = Math.round(rows * cellHeight)
  if (output.width !== OUTPUT_WIDTH) output.width = OUTPUT_WIDTH
  if (output.height !== height) output.height = height
  context.clearRect(0, 0, OUTPUT_WIDTH, height)
  context.font = `${cellHeight}px ${FONT}`
  context.textBaseline = 'middle'
  context.fillStyle = FOREGROUND

  const active = effects?.frame(performance.now(), columns, rows)
  const lines: string[] = []
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * cellHeight
    let line = ''

    for (let column = 0; column < columns; column++) {
      const i = (row * columns + column) * 4
      const extra = active ? active.light(column, row) : 0
      const r = Math.min(255, pixels[i] + extra * 110)
      const g = Math.min(255, pixels[i + 1] + extra * 125)
      const b = Math.min(255, pixels[i + 2] + extra * 150)

      const light = luminance(r, g, b)
      const adjusted = (light - 0.5) * contrast + 0.5
      const clamped = Math.min(1, Math.max(0, adjusted))
      const level = invert ? 1 - clamped : clamped
      if (color) {
        const boost = Math.min(255 / Math.max(r, g, b, 1), (1 / Math.max(light, 0.02)) ** 0.45)
        pixels[i] = r * boost
        pixels[i + 1] = g * boost
        pixels[i + 2] = b * boost
      }
      const char = ramp[Math.round(level * (ramp.length - 1))]
      line += active ? active.char(column, row, char, level) : char
    }

    context.fillText(line, 0, y)
    lines.push(line)
  }

  if (color) {
    samplerContext.putImageData(imageData, 0, 0)
    context.globalCompositeOperation = 'source-in'
    context.imageSmoothingEnabled = false
    context.drawImage(sampler, 0, 0, OUTPUT_WIDTH, height)
  }

  context.globalCompositeOperation = 'destination-over'
  if (color) {
    context.globalAlpha = GLOW
    context.imageSmoothingEnabled = true
    context.drawImage(sampler, 0, 0, OUTPUT_WIDTH, height)
    context.globalAlpha = 1
  }
  context.fillStyle = BACKGROUND
  context.fillRect(0, 0, OUTPUT_WIDTH, height)
  context.globalCompositeOperation = 'source-over'

  return lines.join('\n')
}

export function luminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

export function brightenPixels(pixels: Uint8ClampedArray, exposure: Exposure) {
  const wanted = measureLevels(pixels)
  const previous = exposure.levels ?? wanted
  const blend = (from: number, to: number) => from + (to - from) * 0.25
  const levels = {
    black: blend(previous.black, wanted.black),
    white: blend(previous.white, wanted.white),
    gamma: blend(previous.gamma, wanted.gamma),
  }
  exposure.levels = levels

  const table = new Uint8ClampedArray(256)
  for (let value = 0; value < 256; value++) {
    table[value] = 255 * applyLevels(value / 255, levels)
  }
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = table[pixels[i]]
    pixels[i + 1] = table[pixels[i + 1]]
    pixels[i + 2] = table[pixels[i + 2]]
  }
}

function applyLevels(light: number, { black, white, gamma }: Levels): number {
  return Math.min(1, Math.max(0, (light - black) / (white - black))) ** gamma
}

function measureLevels(pixels: Uint8ClampedArray): Levels {
  const lights = new Float32Array(pixels.length / 4)
  for (let i = 0; i < lights.length; i++) {
    lights[i] = luminance(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2])
  }
  lights.sort()

  const black = Math.min(0.12, lights[Math.floor(lights.length * 0.03)])
  const white = Math.max(0.4, lights[Math.floor(lights.length * 0.97)])

  let sum = 0
  for (const light of lights) sum += applyLevels(light, { black, white, gamma: 1 })
  const average = Math.min(0.99, Math.max(0.001, sum / lights.length))
  const gamma = Math.min(1, Math.max(MIN_GAMMA, Math.log(TARGET_LIGHT) / Math.log(average)))
  return { black, white, gamma }
}
