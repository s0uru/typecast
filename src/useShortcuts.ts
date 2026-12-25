import { useEffect } from 'react'

export function useShortcuts() {
  useEffect(() => {
    const held = new Map<string, Element>()

    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      const target = event.target as HTMLElement
      if (target.matches('select')) return
      if (event.key === ' ' && target.matches('button, input[type=file]')) return

      const name = event.key === ' ' ? 'Space' : event.key.toUpperCase()
      if (!/^([A-Z0-9]|Space)$/.test(name)) return
      const control = document.querySelector<HTMLElement>(`[aria-keyshortcuts="${name}"]`)
      if (!control || control.matches(':disabled')) return

      event.preventDefault()
      const key = control.closest('.key')
      if (key) {
        key.classList.add('down')
        held.set(event.code, key)
      }
      control.click()
    }
    const up = (event: KeyboardEvent) => {
      held.get(event.code)?.classList.remove('down')
      held.delete(event.code)
    }
    const release = () => {
      held.forEach((key) => key.classList.remove('down'))
      held.clear()
    }

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', release)
    }
  }, [])
}
