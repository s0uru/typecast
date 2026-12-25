import type { ReactNode } from 'react'
import { text } from './language'

type KeyProps = {
  shortcut: string
  children: ReactNode
  onClick: () => void
  pressed?: boolean
  disabled?: boolean
  title?: string
  className?: string
}

export function Key({ shortcut, children, onClick, pressed, disabled, title, className = '' }: KeyProps) {
  return (
    <button
      type="button"
      className={`key ${className}`}
      aria-keyshortcuts={shortcut}
      aria-pressed={pressed}
      disabled={disabled}
      title={title}
      onClick={onClick}
      onMouseDown={(event) => event.preventDefault()}
    >
      <kbd>{shortcut === 'Space' ? text.space : shortcut}</kbd>
      {children}
    </button>
  )
}
