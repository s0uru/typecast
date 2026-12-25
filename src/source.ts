import { createGif } from './gif'
import type { AsciiOptions } from './ascii'
import { findPicture, seekTo } from './video'
import type { Area } from './video'

export type Source =
  | { kind: 'snow' }
  | { kind: 'image'; name: string; bitmap: ImageBitmap }
  | { kind: 'video'; name: string; element: HTMLVideoElement; picture: Area }

export async function loadSource(file: File): Promise<Source> {
  if (!file.type.startsWith('video/')) {
    return { kind: 'image', name: file.name, bitmap: await createImageBitmap(file) }
  }

  const element = document.createElement('video')
  element.muted = true
  element.loop = true
  element.playsInline = true
  element.src = URL.createObjectURL(file)
  try {
    await new Promise<void>((resolve, reject) => {
      element.onloadeddata = () => resolve()
      element.onerror = () => reject(new Error('Nieobsługiwany format wideo'))
    })
    if (!element.videoWidth) throw new Error('Plik nie zawiera obrazu')
  } catch (error) {
    URL.revokeObjectURL(element.src)
    throw error
  }
  const picture = await findPicture(element)
  await element.play().catch(() => {})
  return { kind: 'video', name: file.name, element, picture }
}

export async function gifFromVideo(
  video: HTMLVideoElement,
  picture: Area,
  length: number,
  options: AsciiOptions,
  onProgress: (fraction: number) => void,
): Promise<Blob> {
  const wasPlaying = !video.paused
  const start = video.currentTime
  const duration = Math.min(length, video.duration - start)
  video.pause()
  try {
    return await createGif(
      async (seconds) => {
        await seekTo(video, start + seconds)
        return { image: video, ...picture }
      },
      duration,
      options,
      onProgress,
    )
  } finally {
    video.currentTime = start
    if (wasPlaying) void video.play()
  }
}
