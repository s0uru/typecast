import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, CSSProperties, DragEvent, MouseEvent, PointerEvent } from 'react'
import type { AsciiOptions, Exposure, Frame } from './ascii'
import { Backdrop } from './Backdrop'
import { PictureEffects, rippleKeys } from './effects'
import { formatTime } from './format'
import { createGif } from './gif'
import { Key } from './Key'
import { formatDecimal, text } from './language'
import { lightKeys } from './light'
import { Player } from './Player'
import { Range } from './Range'
import { saveFile } from './save'
import { createSnowScene } from './snow'
import { gifFromVideo, loadSource } from './source'
import type { Source } from './source'
import { cropToView, renderSteam, STEAM_LIMIT, steamSize } from './steam'
import type { View } from './steam'
import { renderSweep } from './sweep'
import { Title } from './Title'
import { useShortcuts } from './useShortcuts'

const RAMPS = [
  { name: text.classic, sample: '@#*', chars: ' .:-=+*#%@' },
  {
    name: text.letters,
    sample: '&kr',
    chars: " .'^,:;Il!i~+?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@",
  },
  { name: text.blocks, sample: '█▓░', chars: ' ░▒▓█' },
  { name: text.binary, sample: '101', chars: ' 10' },
]

const WHOLE_PICTURE: View = { zoom: 1, x: 0.5, y: 0.5 }
const SNOW_SIZE = { width: 480, height: 270 }
const GIF_LENGTHS = [2, 3, 5]
const FRAME_INTERVAL = 1000 / 30

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const screenRef = useRef<HTMLElement>(null)
  const appRef = useRef<HTMLDivElement>(null)
  const commentRef = useRef<HTMLPreElement>(null)
  const textRef = useRef('')
  const [effects] = useState(() => new PictureEffects())
  const requestRef = useRef(0)
  const [source, setSource] = useState<Source>({ kind: 'snow' })
  const [options, setOptions] = useState<AsciiOptions>({
    columns: 160,
    ramp: RAMPS[0].chars,
    contrast: 1.2,
    invert: false,
    color: true,
    brighten: true,
  })
  const [steam, setSteam] = useState(false)
  const [view, setView] = useState(WHOLE_PICTURE)
  const [snowScene] = useState(createSnowScene)
  const [message, setMessage] = useState('')
  const [gifLength, setGifLength] = useState(3)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [saving, setSaving] = useState(false)
  const [readyGif, setReadyGif] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)

  useShortcuts()

  useEffect(() => {
    const canvas = canvasRef.current!
    const exposure: Exposure = { levels: null }
    const active = source.kind === 'snow' ? { ...options, brighten: false } : options
    const draw = (frame: Frame) => {
      if (steam) {
        const part = { ...frame, ...cropToView(frame, view) }
        textRef.current = renderSteam(part, active, exposure)
        commentRef.current!.textContent = textRef.current
      } else {
        textRef.current = renderSweep(frame, canvas, active, exposure, effects)
      }
      lightKeys(frame, appRef.current!)
    }

    if (source.kind === 'image') {
      const { bitmap } = source
      const frame = { image: bitmap, width: bitmap.width, height: bitmap.height }
      let request = 0
      let animated = true
      const loop = () => {
        const busy = effects.busy && !steam
        if (busy || animated) draw(frame)
        animated = busy
        request = requestAnimationFrame(loop)
      }
      loop()
      return () => cancelAnimationFrame(request)
    }

    const snow = source.kind === 'snow' ? snowScene : null
    const snowHeight = () => {
      const { clientWidth, clientHeight } = canvas
      if (steam || !clientWidth) return SNOW_SIZE.height
      return Math.round(Math.min(900, Math.max(210, (480 * clientHeight) / clientWidth)))
    }
    if (snow && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(snow(0, snowHeight()))
      return
    }

    let request = 0
    let last = -Infinity
    const interval = steam ? 100 : FRAME_INTERVAL
    const loop = (now: number) => {
      request = requestAnimationFrame(loop)
      if (now - last < interval - 2) return
      last = now
      if (snow) {
        draw(snow(now / 1000, snowHeight()))
      } else if (source.kind === 'video' && source.element.readyState >= 2) {
        draw({ image: source.element, ...source.picture })
      }
    }
    request = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(request)
  }, [source, options, effects, steam, view, snowScene])

  function replaceSource(next: Source) {
    if (source.kind === 'video') {
      source.element.pause()
      URL.revokeObjectURL(source.element.src)
    }
    effects.reveal(null)
    setView(WHOLE_PICTURE)
    setReadyGif(null)
    setSource(next)
  }

  function closeFile() {
    requestRef.current++
    setMessage('')
    replaceSource({ kind: 'snow' })
  }

  async function openFile(file: File | undefined) {
    if (!file) return
    const request = ++requestRef.current
    setMessage(text.loading)
    try {
      const next = await loadSource(file)
      if (request !== requestRef.current) return
      replaceSource(next)
      setMessage('')
    } catch {
      if (request !== requestRef.current) return
      setMessage(text.badFile)
    }
  }

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (saving) return
      event.preventDefault()
      const file = event.clipboardData?.files[0]
      if (!file) {
        setMessage(text.nothingToPaste)
        return
      }
      const name = file.name === 'image.png' ? text.pastedName : file.name
      void openFile(new File([file], name, { type: file.type }))
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  })

  useEffect(() => {
    if (!menu) return
    const close = (event: Event) => {
      const inside = (event.target as Element).closest?.('.menu')
      if (inside && !(event instanceof KeyboardEvent && event.key === 'Escape')) return
      setMenu(null)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', close)
    }
  }, [menu])

  async function pasteImage() {
    setMenu(null)
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((name) => name.startsWith('image/'))
        if (!type) continue
        await openFile(new File([await item.getType(type)], text.pastedName, { type }))
        return
      }
      setMessage(text.nothingToPaste)
    } catch {
      setMessage(text.clipboardBlocked)
    }
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    void openFile(event.target.files?.[0])
    event.target.value = ''
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    if (!saving) void openFile(event.dataTransfer.files[0])
  }

  function change(patch: Partial<AsciiOptions>) {
    setMessage('')
    setReadyGif(null)
    if (patch.ramp && patch.ramp !== options.ramp) effects.reveal(options.ramp)
    const switched = 'color' in patch || 'invert' in patch || 'brighten' in patch
    if (switched && !steam) effects.sweep({ ...options, brighten: options.brighten && source.kind !== 'snow' })
    setOptions((current) => ({ ...current, ...patch }))
  }

  function toPicture(clientX: number, clientY: number) {
    const canvas = canvasRef.current!
    const box = canvas.getBoundingClientRect()
    const fit = source.kind === 'snow' ? Math.max : Math.min
    const scale = fit(box.width / canvas.width, box.height / canvas.height)
    return {
      x: 0.5 + (clientX - box.x - box.width / 2) / (canvas.width * scale),
      y: 0.5 + (clientY - box.y - box.height / 2) / (canvas.height * scale),
    }
  }

  function handleScreenClick(event: MouseEvent) {
    if (steam) return
    const { x, y } = toPicture(event.clientX, event.clientY)
    effects.ripple(x, y)
  }

  function handlePointerMove(event: PointerEvent) {
    if (!steam) {
      effects.point(toPicture(event.clientX, event.clientY))
      return
    }
    const box = commentRef.current!.getBoundingClientRect()
    if (!event.buttons || !box.width) return
    const moveX = ((event.movementX / box.width) * crop.width) / picture.width
    const moveY = ((event.movementY / box.height) * crop.height) / picture.height
    const halfX = crop.width / picture.width / 2
    const halfY = crop.height / picture.height / 2
    setView(({ zoom, x, y }) => ({
      zoom,
      x: Math.min(1 - halfX, Math.max(halfX, x - moveX)),
      y: Math.min(1 - halfY, Math.max(halfY, y - moveY)),
    }))
  }

  function handleKeyClick(event: MouseEvent<HTMLElement>) {
    const key = (event.target as Element).closest('.key')
    if (!key) return
    rippleKeys(event.currentTarget, key)
    if (steam || key.matches('.ramp')) return
    const box = key.getBoundingClientRect()
    effects.ripple(toPicture(box.x + box.width / 2, 0).x, 1)
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(textRef.current)
      setMessage(steam ? text.copiedForSteam : text.copied)
    } catch {
      setMessage(text.copyBlocked)
    }
  }

  function toggleSteam() {
    setMessage('')
    effects.point(null)
    if (steam) effects.reveal(null)
    setSteam(!steam)
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await screenRef.current!.requestFullscreen()
    } catch {
      setMessage(text.fullscreenBlocked)
    }
  }

  function savePng() {
    canvasRef.current!.toBlob(async (blob) => {
      if (!blob) return
      const result = await saveFile(new File([blob], 'typecast.png', { type: 'image/png' }))
      const messages = {
        saved: text.pngSaved,
        shared: '',
        cancelled: '',
        needsTap: text.tapAgain,
        blocked: text.saveBlocked,
      }
      setMessage(messages[result])
    })
  }

  async function offerGif(file: File) {
    const result = await saveFile(file)
    setReadyGif(result === 'needsTap' || result === 'cancelled' ? file : null)
    if (result === 'needsTap') setMessage(text.gifReady)
    else if (result === 'blocked') setMessage(text.saveBlocked)
    else if (result !== 'saved') setMessage('')
    return result
  }

  async function saveGif() {
    if (readyGif) {
      await offerGif(readyGif)
      return
    }
    if (source.kind === 'image') return
    setSaving(true)
    const from = source.kind === 'video' ? formatTime(source.element.currentTime) : undefined
    const showProgress = (fraction: number) =>
      setMessage(text.makingGif(Math.round(fraction * 100), from))
    showProgress(0)
    try {
      const blob =
        source.kind === 'video'
          ? await gifFromVideo(source.element, source.picture, gifLength, options, showProgress)
          : await createGif(
              createSnowScene(),
              gifLength,
              { ...options, brighten: false },
              showProgress,
            )
      const file = new File([blob], 'typecast.gif', { type: 'image/gif' })
      if ((await offerGif(file)) !== 'saved') return
      const tip = options.columns > 120 ? ` ${text.gifTip}` : ''
      setMessage(text.gifSaved(formatDecimal(blob.size / 1e6)) + tip)
    } catch {
      setMessage(text.gifFailed)
    } finally {
      setSaving(false)
    }
  }

  const picture =
    source.kind === 'video' ? source.picture : source.kind === 'image' ? source.bitmap : SNOW_SIZE
  const crop = cropToView(picture, view)
  const status = message || (steam ? text.steamInfo : source.kind === 'snow' ? text.intro : '')

  return (
    <div
      ref={appRef}
      className="app"
      onClickCapture={handleKeyClick}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={handleDrop}
    >
      <Backdrop />

      <header>
        <Title text="Typecast" />
        <p role="status">{status}</p>
        <Key shortcut="V" disabled={saving} onClick={pasteImage}>
          {text.pasteImage}
        </Key>
        <label className="key open">
          <kbd>O</kbd>
          {text.openFile}
          <input
            type="file"
            accept="image/*,video/*"
            aria-keyshortcuts="O"
            disabled={saving}
            onChange={handleInput}
          />
        </label>
      </header>

      <div
        className="stage"
        style={{ '--ratio': picture.width / picture.height } as CSSProperties}
      >
        <section className={`window ${steam ? 'steam' : source.kind}`}>
          <div className="bar">
            <h2>{source.kind === 'snow' ? text.snowName : source.name}</h2>
            <Key shortcut="S" pressed={steam} onClick={toggleSteam}>
              Steam
            </Key>
            <Key shortcut="F" onClick={toggleFullscreen}>
              {text.fullscreen}
            </Key>
            {source.kind !== 'snow' && (
              <button
                type="button"
                className="close"
                aria-label={text.closeFile}
                title={text.closeFile}
                disabled={saving}
                onClick={closeFile}
              />
            )}
          </div>
          <main
            ref={screenRef}
            className="screen"
            onClick={handleScreenClick}
            onContextMenu={(event) => {
              event.preventDefault()
              if (!saving) setMenu({ x: event.clientX, y: event.clientY })
            }}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => effects.point(null)}
          >
            <canvas ref={canvasRef} role="img" aria-label={text.picture} />
            {steam && (
              <div className="comment">
                <div className="avatar" aria-hidden="true" />
                <div>
                  <p>
                    <strong>{text.you}</strong> {text.justNow}
                    <span>
                      {text.bytes(steamSize(crop.width, crop.height).bytes, STEAM_LIMIT)}
                    </span>
                  </p>
                  <pre ref={commentRef} role="img" aria-label={text.steamPreview} />
                </div>
              </div>
            )}
            {menu && (
              <div
                className="menu"
                style={{ left: `min(${menu.x}px, 100vw - 210px)`, top: menu.y }}
                onClick={(event) => event.stopPropagation()}
              >
                <button type="button" autoFocus onClick={pasteImage}>
                  {text.pasteImage} <kbd>Ctrl+V</kbd>
                </button>
              </div>
            )}
            {dragging && <p className="drop">{text.drop}</p>}
          </main>
          {source.kind === 'video' && (
            <fieldset disabled={saving}>
              <Player key={source.element.src} video={source.element} />
            </fieldset>
          )}
        </section>
      </div>

      <div className="deck">
        <fieldset disabled={saving}>
          <div className="row">
            {!steam &&
              RAMPS.map((ramp, index) => (
                <Key
                  key={ramp.name}
                  shortcut={String(index + 1)}
                  className="ramp"
                  pressed={options.ramp === ramp.chars}
                  onClick={() => change({ ramp: ramp.chars })}
                >
                  <span className="sample" aria-hidden="true">
                    {ramp.sample}
                  </span>
                  {ramp.name}
                </Key>
              ))}
            {!steam && (
              <Key shortcut="K" pressed={options.color} onClick={() => change({ color: !options.color })}>
                {text.colors}
              </Key>
            )}
            <Key
              shortcut="N"
              pressed={options.invert}
              onClick={() => change({ invert: !options.invert })}
            >
              {text.negative}
            </Key>
            <Key
              shortcut="R"
              pressed={options.brighten && source.kind !== 'snow'}
              disabled={source.kind === 'snow'}
              title={text.brightenTip}
              onClick={() => change({ brighten: !options.brighten })}
            >
              {text.brighten}
            </Key>
          </div>

          <div className="row main">
            {steam ? (
              <label className="slider">
                <span>
                  {text.zoom} <output>{formatDecimal(view.zoom)}×</output>
                </span>
                <Range
                  min={1}
                  max={5}
                  step={0.1}
                  value={view.zoom}
                  onChange={(zoom) => setView({ ...view, zoom })}
                />
              </label>
            ) : (
              <label className="slider">
                <span>
                  {text.columns} <output>{options.columns}</output>
                </span>
                <Range
                  min={40}
                  max={240}
                  step={10}
                  value={options.columns}
                  onChange={(columns) => change({ columns })}
                />
              </label>
            )}
            <label className="slider">
              <span>
                {text.contrast} <output>{formatDecimal(options.contrast)}</output>
              </span>
              <Range
                min={0.5}
                max={3}
                step={0.1}
                value={options.contrast}
                onChange={(contrast) => change({ contrast })}
              />
            </label>
            <Key shortcut="C" onClick={copyText}>
              {text.copyText}
            </Key>
            <Key shortcut="P" disabled={steam} onClick={savePng}>
              {text.savePng}
            </Key>
            <Key
              shortcut="G"
              disabled={steam || source.kind === 'image'}
              title={text.saveGifTip}
              onClick={saveGif}
            >
              {readyGif ? text.downloadGif : text.saveGif}
            </Key>
            <label className="length">
              <span>{text.length}</span>
              <select
                value={gifLength}
                disabled={source.kind === 'image'}
                onChange={(event) => {
                  setReadyGif(null)
                  setGifLength(Number(event.target.value))
                }}
              >
                {GIF_LENGTHS.map((seconds) => (
                  <option key={seconds} value={seconds}>
                    {seconds} s
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
      </div>
    </div>
  )
}
