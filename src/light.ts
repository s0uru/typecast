import type { Frame } from './ascii'

const canvas = document.createElement('canvas')
canvas.width = 32
canvas.height = 18
const context = canvas.getContext('2d', { willReadFrequently: true })!

export function lightKeys(frame: Frame, app: HTMLElement) {
  const { width, height } = canvas
  context.globalAlpha = 0.2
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

  const { data } = context.getImageData(0, 0, width, height)
  app.style.setProperty('--light', legendColor(data))
}

function legendColor(data: Uint8ClampedArray): string {
  const sum = [0, 0, 0]
  for (let i = 0; i < data.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) sum[channel] += data[i + channel]
  }
  const strongest = Math.max(...sum, 1)
  const [r, g, b] = sum.map((value) => Math.round(150 + 105 * (value / strongest) ** 2.5))
  return `rgb(${r} ${g} ${b})`
}
