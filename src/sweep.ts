import { renderAscii } from './ascii'
import type { AsciiOptions, Exposure, Frame } from './ascii'
import type { PictureEffects } from './effects'

const oldPicture = document.createElement('canvas')

export function renderSweep(
  frame: Frame,
  output: HTMLCanvasElement,
  options: AsciiOptions,
  exposure: Exposure,
  effects: PictureEffects,
): string {
  const text = renderAscii(frame, output, options, exposure, effects)
  const { width, height } = output
  const sweeps = effects.sweeps(height / width)
  if (!sweeps.length) return text

  const context = output.getContext('2d')!
  context.save()
  for (const sweep of sweeps.reverse()) {
    renderAscii(frame, oldPicture, sweep.options, { levels: null }, effects)
    context.beginPath()
    context.rect(0, 0, width, height)
    context.arc(sweep.x * width, sweep.y * height, sweep.radius * width, 0, Math.PI * 2)
    context.clip('evenodd')
    context.drawImage(oldPicture, 0, 0, width, height)
  }
  context.restore()
  return text
}
