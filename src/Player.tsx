import { useEffect, useState } from 'react'
import { formatTime } from './format'
import { Key } from './Key'
import { text } from './language'
import { Range } from './Range'

function togglePlay(video: HTMLVideoElement) {
  if (video.paused) void video.play()
  else video.pause()
}

function toggleSound(video: HTMLVideoElement) {
  video.muted = !video.muted
}

function seek(video: HTMLVideoElement, seconds: number) {
  video.currentTime = seconds
}

export function Player({ video }: { video: HTMLVideoElement }) {
  const [paused, setPaused] = useState(video.paused)
  const [muted, setMuted] = useState(video.muted)
  const [time, setTime] = useState(video.currentTime)

  useEffect(() => {
    const sync = () => {
      setPaused(video.paused)
      setMuted(video.muted)
      setTime(video.currentTime)
    }
    const events = ['play', 'pause', 'timeupdate', 'volumechange', 'seeked']
    events.forEach((name) => video.addEventListener(name, sync))
    return () => events.forEach((name) => video.removeEventListener(name, sync))
  }, [video])

  const duration = Number.isFinite(video.duration) ? video.duration : 0

  return (
    <div className="player">
      <Key shortcut="Space" onClick={() => togglePlay(video)}>
        {paused ? text.play : text.pause}
      </Key>
      <div className="timeline">
        <Range
          label={text.position}
          valueText={formatTime(time)}
          min={0}
          max={duration}
          step={0.1}
          value={time}
          onChange={(seconds) => {
            seek(video, seconds)
            setTime(seconds)
          }}
        />
        <span>
          {formatTime(time)} / {formatTime(duration)}
        </span>
      </div>
      <Key shortcut="M" pressed={!muted} onClick={() => toggleSound(video)}>
        {text.sound}
      </Key>
    </div>
  )
}
