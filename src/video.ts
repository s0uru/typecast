export type Area = { x: number; y: number; width: number; height: number }

const SAMPLES = 10
const SAMPLE_SIZE = 270
const BLACK = 20

export function seekTo(video: HTMLVideoElement, seconds: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer)
      video.removeEventListener('seeked', onSeeked)
      if (error) reject(error)
      else resolve()
    }
    const onSeeked = () => finish()
    const timer = setTimeout(() => finish(new Error('Film nie odpowiada')), 5000)
    video.addEventListener('seeked', onSeeked)
    video.currentTime = seconds
  })
}

export async function findPicture(video: HTMLVideoElement): Promise<Area> {
  const full = { x: 0, y: 0, width: video.videoWidth, height: video.videoHeight }
  if (!Number.isFinite(video.duration)) return full

  const canvas = document.createElement('canvas')
  canvas.width = SAMPLE_SIZE
  canvas.height = SAMPLE_SIZE
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  let barX = SAMPLE_SIZE
  let barY = SAMPLE_SIZE

  try {
    for (let i = 0; i < SAMPLES; i++) {
      await seekTo(video, (video.duration * (i + 0.5)) / SAMPLES)
      context.drawImage(video, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
      const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
      for (let p = 0; p < SAMPLE_SIZE * SAMPLE_SIZE; p++) {
        const light = 0.2126 * data[p * 4] + 0.7152 * data[p * 4 + 1] + 0.0722 * data[p * 4 + 2]
        if (light <= BLACK) continue
        const x = p % SAMPLE_SIZE
        const y = Math.floor(p / SAMPLE_SIZE)
        barX = Math.min(barX, x, SAMPLE_SIZE - 1 - x)
        barY = Math.min(barY, y, SAMPLE_SIZE - 1 - y)
      }
    }
    await seekTo(video, 0)
  } catch {
    return full
  }

  const x = Math.round(full.width * barFraction(barX))
  const y = Math.round(full.height * barFraction(barY))
  return { x, y, width: full.width - 2 * x, height: full.height - 2 * y }
}

function barFraction(bar: number): number {
  const fraction = bar / SAMPLE_SIZE
  if (fraction < 0.015 || fraction > 0.35) return 0
  return (bar + 1) / SAMPLE_SIZE
}
