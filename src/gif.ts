import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import { renderAscii } from './ascii'
import type { AsciiOptions, Exposure, Frame } from './ascii'

const MAX_SIZE = 640
const FRAME_DELAY = 80
const PALETTE_SAMPLES = 6

export async function createGif(
  getFrame: (seconds: number) => Frame | Promise<Frame>,
  duration: number,
  options: AsciiOptions,
  onProgress: (fraction: number) => void,
): Promise<Blob> {
  const count = Math.max(1, Math.floor((duration * 1000) / FRAME_DELAY))
  const ascii = document.createElement('canvas')
  const small = document.createElement('canvas')
  const context = small.getContext('2d', { willReadFrequently: true })!
  const frames: Uint8ClampedArray[] = []
  const exposure: Exposure = { levels: null }

  for (let i = 0; i < count; i++) {
    renderAscii(await getFrame((i * FRAME_DELAY) / 1000), ascii, options, exposure)
    if (i === 0) {
      const scale = MAX_SIZE / Math.max(ascii.width, ascii.height)
      small.width = Math.round(ascii.width * scale)
      small.height = Math.round(ascii.height * scale)
      context.imageSmoothingQuality = 'high'
    }
    context.drawImage(ascii, 0, 0, small.width, small.height)
    frames.push(context.getImageData(0, 0, small.width, small.height).data)
    onProgress(((i + 1) / count) * 0.5)
    await nextTask()
  }

  const palette = quantize(sampleFrames(frames), 256)
  const gif = GIFEncoder()
  for (let i = 0; i < count; i++) {
    gif.writeFrame(applyPalette(frames[i], palette), small.width, small.height, {
      palette: i === 0 ? palette : undefined,
      delay: FRAME_DELAY,
    })
    onProgress(0.5 + ((i + 1) / count) * 0.5)
    await nextTask()
  }
  gif.finish()
  return new Blob([gif.bytes()], { type: 'image/gif' })
}

function sampleFrames(frames: Uint8ClampedArray[]): Uint8ClampedArray {
  const samples = Math.min(PALETTE_SAMPLES, frames.length)
  const size = frames[0].length
  const result = new Uint8ClampedArray(samples * size)
  for (let i = 0; i < samples; i++) {
    result.set(frames[Math.floor((i * frames.length) / samples)], i * size)
  }
  return result
}

function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve))
}
