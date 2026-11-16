import { useEffect, useState } from 'react'
import { Captions, Pause, Play, Sparkles } from 'lucide-react'
import { captionScript, courseById, recordings, transcript } from '../../data/mock'
import { Modal, fmtDate } from '../../components/ui'

/* The recording player with captions (EN/BM), speed and a clickable transcript. Opens over the course page. */
export function RecordingPlayer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const current = recordings.find((r) => r.id === id)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0) // seconds
  const [speed, setSpeed] = useState(1)
  const [cc, setCc] = useState(true)
  const [lang, setLang] = useState<'en' | 'bm'>('en')
  const total = current ? parseInt(current.duration) * 60 : 1

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => setPos((p) => Math.min(total, p + speed * 4)), 250)
    return () => clearInterval(t)
  }, [playing, speed, total])

  useEffect(() => {
    setPos(0)
    setPlaying(!!id)
  }, [id])

  const toSec = (t: string) => {
    const [m, s] = t.split(':').map(Number)
    return m * 60 + s
  }
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  const lineIdx = transcript.reduce((acc, l, i) => (toSec(l.t) <= pos ? i : acc), 0)
  const c = current ? courseById(current.courseId) : undefined

  return (
    <Modal open={!!current} onClose={onClose} wide title={current?.title ?? ''} sub={current ? `${c?.code}, ${fmtDate(current.date)}, ${current.duration}` : ''}>
      {current && c && (
        <div className="player-wrap">
          <div className="player" style={{ ['--c' as string]: c.color }}>
            <div className="player-slide">
              <span className="xs">{c.code}</span>
              <strong>{current.title.split(': ')[1] ?? current.title}</strong>
            </div>
            {cc && <div className="player-cc">{captionScript[lineIdx % captionScript.length][lang]}</div>}
            <div className="player-bar">
              <button className="player-btn" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}>
                {playing ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <input type="range" min={0} max={total} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Seek" className="player-seek" />
              <span className="num xs">
                {fmt(pos)} / {current.duration.replace(' min', ':00')}
              </span>
              <button className={`player-btn ${cc ? 'on' : ''}`} onClick={() => setCc((v) => !v)} aria-label="Captions">
                <Captions size={18} />
              </button>
              <button className="player-btn txt" onClick={() => setLang((l) => (l === 'en' ? 'bm' : 'en'))}>
                {lang.toUpperCase()}
              </button>
              <button className="player-btn txt" onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}>
                {speed}x
              </button>
            </div>
          </div>
          <div className="transcript">
            <div className="row between" style={{ marginBottom: 8 }}>
              <strong className="small">Transcript</strong>
              <span className="xs muted row" style={{ gap: 4 }}>
                <Sparkles size={12} /> Generated automatically
              </span>
            </div>
            {transcript.map((l, i) => (
              <button key={l.t} className={`tr-line ${i === lineIdx ? 'on' : ''}`} onClick={() => setPos(toSec(l.t))}>
                <span className="num">{l.t}</span>
                {l.text}
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  )
}

/** Link to a recording inside its course page. */
export const recordingLink = (id: string) => {
  const r = recordings.find((x) => x.id === id)
  return r ? `/student/courses/${r.courseId}?tab=recordings&play=${r.id}` : '/student/courses'
}
