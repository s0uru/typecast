export type SaveResult = 'saved' | 'shared' | 'cancelled' | 'needsTap' | 'blocked'

const IN_APP_BROWSER = /Instagram|FBAN|FBAV|FB_IAB|Messenger|TikTok|musical_ly|Snapchat|Pinterest\//i

export async function saveFile(file: File): Promise<SaveResult> {
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      const name = error instanceof DOMException ? error.name : ''
      if (name === 'AbortError') return 'cancelled'
      if (name === 'NotAllowedError' && !navigator.userActivation?.isActive) return 'needsTap'
    }
  }
  if (IN_APP_BROWSER.test(navigator.userAgent)) return 'blocked'
  download(file)
  return 'saved'
}

function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
