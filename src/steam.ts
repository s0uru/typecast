import { brightenPixels, luminance } from './ascii'
import type { AsciiOptions, Exposure, Frame } from './ascii'

export const STEAM_LIMIT = 1000
const CHAR_BYTES = 3
const LINE_BYTES = 2
const MAX_COLUMNS = 40
const MAX_RATIO = 1.5
const MIN_RATIO = 0.7
const CHAR_WIDTH = 9.8
const LINE_HEIGHT = 18

const DOTS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
]
const EMPTY = 0x2800
const FILLER = 0x2804

const canvas = document.createElement('canvas')
const context = canvas.getContext('2d', { willReadFrequently: true })!

export type View = { zoom: number; x: number; y: number }

type Size = { x?: number; y?: number; width: number; height: number }

export function cropToView(size: Size, view: View): Required<Size> {
  const width = Math.min(size.width, size.height * MAX_RATIO) / view.zoom
  const height = Math.min(size.height, size.width / MIN_RATIO) / view.zoom
  const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value))
  return {
    x: (size.x ?? 0) + clamp(size.width * view.x - width / 2, size.width - width),
    y: (size.y ?? 0) + clamp(size.height * view.y - height / 2, size.height - height),
    width,
    height,
  }
}

export function steamSize(width: number, height: number) {
  for (let columns = MAX_COLUMNS; ; columns--) {
    const rows = Math.max(1, Math.round((columns * CHAR_WIDTH * height) / (LINE_HEIGHT * width)))
    const bytes = columns * rows * CHAR_BYTES + (rows - 1) * LINE_BYTES
    if (bytes <= STEAM_LIMIT || columns === 1) return { columns, rows, bytes }
  }
}

export function renderSteam(frame: Frame, options: AsciiOptions, exposure: Exposure): string {
  const { columns, rows } = steamSize(frame.width, frame.height)
  const width = columns * 2
  const height = rows * 4
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  context.imageSmoothingQuality = 'high'
  context.fillStyle = '#000'
  context.fillRect(0, 0, width, height)
  context.drawImage(
    frame.image,
    frame.x ?? 0,
    frame.y ?? 0,
    frame.width,
    frame.height,
    0,
    0,
    width,
    height,
  )
  const pixels = context.getImageData(0, 0, width, height).data
  if (options.brighten) brightenPixels(pixels, exposure)

  const light = new Float32Array(width * height)
  for (let i = 0; i < light.length; i++) {
    light[i] = luminance(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2])
  }
  const dots = dither(sharpen(light, width, height), width, height, options)

  const lines: string[] = []
  for (let row = 0; row < rows; row++) {
    let line = ''
    for (let column = 0; column < columns; column++) {
      let code = EMPTY
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 2; x++) {
          if (dots[(row * 4 + y) * width + column * 2 + x]) code |= DOTS[y][x]
        }
      }
      line += String.fromCharCode(code === EMPTY ? FILLER : code)
    }
    lines.push(line)
  }
  return lines.join('\n')
}

function sharpen(light: Float32Array, width: number, height: number): Float32Array {
  const result = new Float32Array(light.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      let count = 0
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          sum += light[ny * width + nx]
          count++
        }
      }
      const value = light[y * width + x]
      result[y * width + x] = value + (value - sum / count) * 1.3
    }
  }
  return result
}

function dither(
  light: Float32Array,
  width: number,
  height: number,
  { contrast, invert }: AsciiOptions,
): Uint8Array {
  const values = light.map((value) => {
    const level = Math.min(1, Math.max(0, (value - 0.5) * contrast * 1.7 + 0.5))
    return invert ? 1 - level : level
  })
  const dots = new Uint8Array(values.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      dots[i] = values[i] > 0.5 ? 1 : 0
      const error = values[i] - dots[i]
      if (x + 1 < width) values[i + 1] += (error * 7) / 16
      if (y + 1 < height) {
        if (x > 0) values[i + width - 1] += (error * 3) / 16
        values[i + width] += (error * 5) / 16
        if (x + 1 < width) values[i + width + 1] += error / 16
      }
    }
  }
  return dots
}
