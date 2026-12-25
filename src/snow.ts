import type { Frame } from './ascii'

const WIDTH = 480
const HEIGHT = 270

type Flake = { x: number; y: number; size: number; speed: number; phase: number }

export function createSnowScene(): (seconds: number, height?: number) => Frame {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!
  const landscape = drawLandscape()

  const stars = Array.from({ length: 70 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random(),
    phase: Math.random() * Math.PI * 2,
  }))
  const flakes: Flake[] = Array.from({ length: 170 }, () => {
    const near = Math.random() ** 2
    return {
      x: Math.random() * WIDTH,
      y: Math.random(),
      size: 0.9 + near * 2.3,
      speed: 9 + near * 34,
      phase: Math.random() * Math.PI * 2,
    }
  })

  return (seconds, height = HEIGHT) => {
    if (canvas.height !== height) canvas.height = height
    drawSky(context, height)
    for (const star of stars) {
      const light = 0.45 + 0.35 * Math.sin(seconds * 1.4 + star.phase)
      context.fillStyle = `rgb(205 220 255 / ${light})`
      context.fillRect(star.x, star.y * height * 0.55, 2.4, 2.4)
    }
    drawAurora(context, seconds, height)
    drawShootingStar(context, seconds, height)
    drawMoon(context, height)

    context.save()
    context.translate(0, height - HEIGHT)
    drawSmoke(context, seconds)
    context.drawImage(landscape, 0, 0)
    drawLights(context, seconds)
    context.restore()

    for (const flake of flakes) {
      const x = flake.x + Math.sin(seconds * 0.7 + flake.phase) * 9
      const y = (flake.y * height + seconds * flake.speed) % height
      context.fillStyle = `rgb(255 255 255 / ${0.3 + flake.size * 0.26})`
      context.beginPath()
      context.arc(x, y, flake.size, 0, Math.PI * 2)
      context.fill()
    }
    return { image: canvas, width: WIDTH, height }
  }
}

function drawSky(context: CanvasRenderingContext2D, height: number) {
  const sky = context.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#050818')
  sky.addColorStop(0.8, '#13224a')
  context.fillStyle = sky
  context.fillRect(0, 0, WIDTH, height)
}

function drawAurora(context: CanvasRenderingContext2D, seconds: number, height: number) {
  const curtains = [
    { base: 0.43, length: 0.34, phase: 0, speed: 0.16, colors: ['70 255 165', '60 190 230'] },
    { base: 0.3, length: 0.28, phase: 2.6, speed: 0.11, colors: ['90 230 210', '165 90 255'] },
  ]
  context.save()
  context.globalCompositeOperation = 'lighter'
  for (const { base, length, phase, speed, colors } of curtains) {
    for (let x = 0; x < WIDTH; x += 4) {
      const t = seconds * speed + phase
      const wave = Math.sin(x * 0.011 + t * 2) * 0.05 + Math.sin(x * 0.027 - t * 3) * 0.022
      const folds = 0.55 + 0.45 * Math.sin(x * 0.075 + Math.sin(x * 0.02 + t) * 4 + t * 4)
      const patches = 0.68 + 0.32 * Math.sin(x * 0.013 - t * 1.7 + phase)
      const strength = 0.95 * folds * patches
      if (strength < 0.02) continue

      const bottom = (base + wave) * height
      const top = bottom - length * height * (0.65 + 0.35 * folds)
      const light = context.createLinearGradient(0, bottom, 0, top)
      light.addColorStop(0, `rgb(${colors[0]} / 0)`)
      light.addColorStop(0.12, `rgb(${colors[0]} / ${strength})`)
      light.addColorStop(0.55, `rgb(${colors[1]} / ${strength * 0.45})`)
      light.addColorStop(1, `rgb(${colors[1]} / 0)`)
      context.fillStyle = light
      context.fillRect(x, top, 4, bottom - top)
    }
  }
  context.restore()
}

function drawShootingStar(context: CanvasRenderingContext2D, seconds: number, height: number) {
  const every = 6
  const age = (seconds % every) / 1.1
  if (age > 1) return
  const turn = Math.floor(seconds / every)
  const x = 30 + ((turn * 137) % 300) + age * 170
  const y = height * (0.04 + ((turn * 53) % 20) / 100) + age * 48
  const tail = context.createLinearGradient(x, y, x - 75, y - 21)
  tail.addColorStop(0, `rgb(255 255 255 / ${Math.sin(age * Math.PI)})`)
  tail.addColorStop(1, 'rgb(150 200 255 / 0)')
  context.strokeStyle = tail
  context.lineWidth = 4
  context.beginPath()
  context.moveTo(x, y)
  context.lineTo(x - 75, y - 21)
  context.stroke()
}

function drawMoon(context: CanvasRenderingContext2D, height: number) {
  const x = 398
  const y = 24 + height * 0.09
  const halo = context.createRadialGradient(x, y, 14, x, y, 62)
  halo.addColorStop(0, 'rgb(255 240 200 / 45%)')
  halo.addColorStop(1, 'rgb(255 240 200 / 0%)')
  context.fillStyle = halo
  context.fillRect(x - 62, y - 62, 124, 124)
  circle(context, x, y, 19, '#fff3cf')
  circle(context, x - 6, y - 4, 4, '#dccb9c')
  circle(context, x + 6, y + 6, 3, '#dccb9c')
}

function drawSmoke(context: CanvasRenderingContext2D, seconds: number) {
  const puffs = 10
  for (let i = 0; i < puffs; i++) {
    const age = (seconds * 0.09 + i / puffs) % 1
    const x = 269 + Math.sin(age * 6 + seconds * 0.3) * 6 * age + age * 34
    circle(context, x, 138 - age * 75, 3 + age * 10, `rgb(190 200 225 / ${0.42 * (1 - age)})`)
  }
}

function drawLights(context: CanvasRenderingContext2D, seconds: number) {
  const colors = ['#ff5a4d', '#ffd24a', '#5ec8ff', '#ff8ad0']
  for (let i = 0; i < 17; i++) {
    const row = Math.floor(i / 3)
    const reach = 5 + row * 5.2
    const x = TREE.x + ((i % 3) - 1) * reach + (row % 2) * 4 - 2
    const y = TREE.base - TREE.height + 20 + row * 15
    const light = 0.5 + 0.5 * Math.sin(seconds * 2.2 + i * 2.4)
    context.globalAlpha = 0.45 + 0.55 * light
    circle(context, x, y, 3.3, colors[i % colors.length])
  }
  context.globalAlpha = 1
  circle(context, TREE.x, TREE.base - TREE.height, 4.5, '#fff0a0')

  const fire = 0.1 + 0.07 * Math.sin(seconds * 7) + 0.05 * Math.sin(seconds * 11.3)
  context.fillStyle = `rgb(255 120 30 / ${fire})`
  context.fillRect(208, 184, 20, 17)
  context.fillRect(254, 184, 20, 17)
}

const TREE = { x: 338, base: 238, height: 118 }

function drawLandscape(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!

  drawMountains(context, '#35528c', '#b9cdf5', [
    [-20, 200], [45, 128], [82, 158], [128, 112], [182, 168], [236, 134], [292, 172],
    [352, 118], [404, 160], [448, 130], [510, 200],
  ])

  for (let x = -4; x < WIDTH; x += 9) {
    const height = 20 + 9 * Math.sin(x * 0.7) + 6 * Math.sin(x * 0.23)
    triangle(context, x, 208 - height, 7, height + 8, '#0f2436')
  }

  const snow = context.createLinearGradient(0, 195, 0, HEIGHT)
  snow.addColorStop(0, '#c4d6fa')
  snow.addColorStop(0.5, '#93addf')
  snow.addColorStop(1, '#6480bb')
  context.fillStyle = snow
  context.beginPath()
  context.moveTo(0, 212)
  context.bezierCurveTo(90, 188, 170, 214, 250, 211)
  context.bezierCurveTo(340, 208, 400, 194, WIDTH, 206)
  context.lineTo(WIDTH, HEIGHT)
  context.lineTo(0, HEIGHT)
  context.fill()

  context.save()
  context.translate(241, 226)
  context.scale(1, 0.3)
  const warm = context.createRadialGradient(0, 0, 8, 0, 0, 105)
  warm.addColorStop(0, 'rgb(255 190 80 / 90%)')
  warm.addColorStop(1, 'rgb(255 170 60 / 0%)')
  context.fillStyle = warm
  context.fillRect(-105, -105, 210, 210)
  context.restore()

  drawTree(context, 22, 226, 96)
  drawTree(context, 128, 216, 62)
  drawTree(context, 78, 236, 124)
  drawTree(context, 398, 220, 72)
  drawTree(context, 452, 240, 128)
  drawHouse(context)
  drawTree(context, TREE.x, TREE.base, TREE.height)
  return canvas
}

function drawMountains(
  context: CanvasRenderingContext2D,
  rock: string,
  snow: string,
  points: [number, number][],
) {
  context.fillStyle = rock
  context.beginPath()
  context.moveTo(-20, HEIGHT)
  for (const [x, y] of points) context.lineTo(x, y)
  context.lineTo(WIDTH + 20, HEIGHT)
  context.fill()

  context.fillStyle = snow
  for (let i = 1; i < points.length - 1; i += 2) {
    const [x, y] = points[i]
    const [leftX, leftY] = points[i - 1]
    const [rightX, rightY] = points[i + 1]
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + (rightX - x) * 0.55, y + (rightY - y) * 0.55)
    context.lineTo(x + 5, y + 13)
    context.lineTo(x - 3, y + 22)
    context.lineTo(x + (leftX - x) * 0.45, y + (leftY - y) * 0.45)
    context.fill()
  }
}

function drawHouse(context: CanvasRenderingContext2D) {
  context.fillStyle = '#7a4a34'
  context.fillRect(263, 142, 12, 26)
  context.fillStyle = '#f2f6ff'
  context.fillRect(261, 139, 16, 5)
  context.fillStyle = '#6a3d2a'
  context.fillRect(197, 172, 88, 46)
  context.fillStyle = '#3a2018'
  context.fillRect(234, 186, 14, 32)
  context.fillStyle = '#ffd766'
  context.fillRect(208, 184, 20, 17)
  context.fillRect(254, 184, 20, 17)

  context.fillStyle = '#f2f6ff'
  context.beginPath()
  context.moveTo(184, 177)
  context.quadraticCurveTo(222, 158, 241, 136)
  context.quadraticCurveTo(260, 158, 298, 177)
  context.quadraticCurveTo(241, 168, 184, 177)
  context.fill()
}

function drawTree(context: CanvasRenderingContext2D, x: number, base: number, height: number) {
  const layers = 5
  context.fillStyle = '#3b2a22'
  context.fillRect(x - height * 0.03, base - height * 0.1, height * 0.06, height * 0.12)
  for (let layer = layers - 1; layer >= 0; layer--) {
    const top = base - height + layer * height * 0.165
    const half = height * (0.1 + layer * 0.05)
    const tall = height * 0.27
    triangle(context, x, top, half, tall, '#1f6b52')
    context.fillStyle = '#cfe0ff'
    context.beginPath()
    context.moveTo(x, top)
    context.lineTo(x - half, top + tall)
    context.lineTo(x - half * 0.45, top + tall * 0.86)
    context.lineTo(x + half * 0.12, top + tall * 0.4)
    context.fill()
  }
}

function triangle(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  half: number,
  height: number,
  color: string,
) {
  context.fillStyle = color
  context.beginPath()
  context.moveTo(x, top)
  context.lineTo(x + half, top + height)
  context.lineTo(x - half, top + height)
  context.fill()
}

function circle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
) {
  context.fillStyle = color
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.fill()
}
