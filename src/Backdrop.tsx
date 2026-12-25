import { useEffect, useRef } from 'react'

const FONT_SIZE = 13
const CELL_HEIGHT = 18
const FRAME_INTERVAL = 1000 / 20
const LINE = '.:-=+*#'
const LINES = 3.2
const POINTER_RADIUS = 210

export function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const context = canvas.getContext('2d')!
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, strength: 0 }

    const draw = (seconds: number) => {
      const { clientWidth: width, clientHeight: height } = canvas
      if (!width || !height) return
      const scale = Math.min(devicePixelRatio, 1.5)
      const pixelWidth = Math.round(width * scale)
      const pixelHeight = Math.round(height * scale)
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight
      context.setTransform(scale, 0, 0, scale, 0, 0)
      context.clearRect(0, 0, width, height)
      context.font = `${FONT_SIZE}px Consolas, "Cascadia Mono", Menlo, monospace`
      context.textBaseline = 'top'
      context.fillStyle = '#fff'

      pointer.x += (pointer.targetX - pointer.x) * 0.12
      pointer.y += (pointer.targetY - pointer.y) * 0.12

      const cellWidth = context.measureText('M').width
      const columns = Math.ceil(width / cellWidth)
      for (let y = 0; y < height; y += CELL_HEIGHT) {
        let line = ''
        for (let column = 0; column < columns; column++) {
          const x = column * cellWidth
          const distance = ((x - pointer.x) ** 2 + (y - pointer.y) ** 2) / POINTER_RADIUS ** 2
          const hill = pointer.strength * Math.exp(-distance * 2)
          const position = (terrain(x, y, seconds) + hill) * LINES - seconds * 0.07
          const closeness = Math.abs((position - Math.floor(position)) * 2 - 1)
          const level = (closeness - 0.55) / 0.45
          line += level > 0 ? LINE[Math.min(LINE.length - 1, Math.floor(level * LINE.length))] : ' '
        }
        context.fillText(line, 0, y)
      }

      const shift = Math.sin(seconds * 0.12) * width * 0.25
      const colors = context.createLinearGradient(shift, 0, width + shift, height)
      colors.addColorStop(0, '#123a52')
      colors.addColorStop(0.45, '#26316b')
      colors.addColorStop(0.75, '#45296b')
      colors.addColorStop(1, '#143f4c')
      context.globalCompositeOperation = 'source-in'
      context.fillStyle = colors
      context.fillRect(0, 0, width, height)
      context.globalCompositeOperation = 'source-over'
    }

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const redraw = () => draw(20)
      redraw()
      window.addEventListener('resize', redraw)
      return () => window.removeEventListener('resize', redraw)
    }

    const follow = (event: PointerEvent) => {
      pointer.targetX = event.clientX
      pointer.targetY = event.clientY
      if (!pointer.strength) {
        pointer.x = event.clientX
        pointer.y = event.clientY
      }
      pointer.strength = 0.45
    }
    let request = 0
    let last = -Infinity
    const loop = (now: number) => {
      request = requestAnimationFrame(loop)
      if (now - last < FRAME_INTERVAL - 2) return
      last = now
      draw(now / 1000 + 20)
    }
    request = requestAnimationFrame(loop)
    window.addEventListener('pointermove', follow)
    return () => {
      cancelAnimationFrame(request)
      window.removeEventListener('pointermove', follow)
    }
  }, [])

  return <canvas ref={canvasRef} className="backdrop" aria-hidden="true" />
}

function terrain(x: number, y: number, seconds: number): number {
  const bend = Math.sin(y * 0.006 + seconds * 0.11) * 0.9
  return (
    0.5 * Math.sin(x * 0.0052 + bend + seconds * 0.05) +
    0.35 * Math.sin(y * 0.0085 - x * 0.0031 - seconds * 0.08) +
    0.2 * Math.sin((x + y) * 0.011 + seconds * 0.13)
  )
}
