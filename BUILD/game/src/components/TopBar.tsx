// 頂部工具列（v2.3 §10-3）：只留 3 顆世界觀鈕（便條 [Tab]、通話紀錄、設定／音量）；
// 自動播放／英文字幕／雨霧／時間模式／演出精簡全部收進設定彈窗（點外部或 Esc 關閉）。
// v2.2：floating 模式＝透明頂部漸層，融進 2.5D 辦公室拱窗上方陰影。
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { SUB_EN_READY, useEngine } from '../engine'
import type { TimeMode } from '../data/types'
import { useDismiss } from './useDismiss'
import { useOfficeView } from '../office3d/pref'
import type { OfficeView } from '../office3d/pref'

export const TIME_MODES: { id: TimeMode; label: string; hint: string }[] = [
  { id: 'standard', label: '標準', hint: '思考時現場時鐘 1/10 流速・補救 40 秒' },
  { id: 'relaxed', label: '寬鬆', hint: '1/20 流速・補救 80 秒' },
  { id: 'untimed', label: '不計時', hint: '行動節拍：只有請求線索會推進時鐘' },
]

/** 單色細線圖示（取代彩色 Emoji）。 */
export function Icon({ name, className = '' }: { name: 'note' | 'book' | 'log' | 'sound' | 'mute' | 'check' | 'copy' | 'download' | 'rain' | 'expand' | 'shrink'; className?: string }) {
  const p: Record<string, ReactNode> = {
    note: <path d="M4 3h8l4 4v10H4zM12 3v4h4M7 10h6M7 13h4" />,
    book: <path d="M3.5 4.5h5a2 2 0 0 1 2 2v10a1.5 1.5 0 0 0-1.5-1.5h-5.5zM16.5 4.5h-5a2 2 0 0 0-2 2v10a1.5 1.5 0 0 1 1.5-1.5h5.5z" />,
    log: <path d="M3 5h14M3 10h14M3 15h9" />,
    sound: <path d="M3 8h3l4-3v10l-4-3H3zM13 7.5a3.5 3.5 0 0 1 0 5M15 5a7 7 0 0 1 0 10" />,
    mute: <path d="M3 8h3l4-3v10l-4-3H3zM13 8l4 4M17 8l-4 4" />,
    check: <path d="M4 10.5l3.5 3.5L16 6" />,
    copy: <path d="M7 7h9v10H7zM4 13V3h9" />,
    download: <path d="M10 3v10M6 9l4 4 4-4M4 17h12" />,
    rain: <path d="M6 3l-2 5M11 3l-2 5M16 3l-2 5M8 11l-2 5M13 11l-2 5" />,
    expand: <path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5" />,
    shrink: <path d="M8 3v5H3M17 8h-5V3M12 17v-5h5M3 12h5v5" />,
  }
  return (
    <svg viewBox="0 0 20 20" className={`inline-block h-[14px] w-[14px] ${className}`} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {p[name]}
    </svg>
  )
}

/** 動態漫畫格雨霧特效的全域開關（收進設定彈窗）。 */
let rainOn = true
const rainSubs = new Set<(v: boolean) => void>()
export function useRainOverlay(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(rainOn)
  useEffect(() => {
    rainSubs.add(setV)
    return () => {
      rainSubs.delete(setV)
    }
  }, [])
  const set = useCallback((x: boolean) => {
    rainOn = x
    rainSubs.forEach((f) => f(x))
  }, [])
  return [v, set]
}

const ambSubs = new Set<(v: boolean) => void>()
function useAmbientSetting(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(audio.ambientEnabled)
  useEffect(() => {
    ambSubs.add(setV)
    return () => {
      ambSubs.delete(setV)
    }
  }, [])
  const set = useCallback((x: boolean) => {
    audio.setAmbientEnabled(x)
    ambSubs.forEach((f) => f(x))
  }, [])
  return [v, set]
}

/** 真正的全螢幕（Fullscreen API，只能由使用者點擊觸發）；Esc 或瀏覽器自己的退出都會同步按鈕狀態。不支援時提示 F11。 */
export function useFullscreen() {
  const [on, setOn] = useState(() => !!document.fullscreenElement)
  const [tip, setTip] = useState(false)
  useEffect(() => {
    const f = () => setOn(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  useEffect(() => {
    if (!tip) return
    const t = window.setTimeout(() => setTip(false), 3600)
    return () => window.clearTimeout(t)
  }, [tip])
  const toggle = useCallback(() => {
    const d = document
    if (d.fullscreenElement) {
      void d.exitFullscreen().catch(() => setTip(true))
      return
    }
    const el = d.documentElement
    if (!d.fullscreenEnabled || !el.requestFullscreen) {
      setTip(true)
      return
    }
    el.requestFullscreen({ navigationUI: 'hide' }).catch(() => setTip(true))
    // 有些內嵌瀏覽器既不進全螢幕也不回報失敗：一秒半後還沒進去就提示 F11
    window.setTimeout(() => {
      if (!document.fullscreenElement) setTip(true)
    }, 1500)
  }, [])
  return { on, toggle, tip }
}

export function TopBar({ extra, rightExtra, floating = false, center, title, subtitle }: { extra?: ReactNode; rightExtra?: ReactNode; floating?: boolean; showRain?: boolean; center?: ReactNode; title?: string; subtitle?: string }) {
  const { gs, patch, activeChapter, setNoteOpen, noteOpen, notebookOpen, setNotebookOpen, notebookUnread, autoPlay, setAutoPlay, subEn, setSubEn, logOpen, setLogOpen, cinema, setCinema } = useEngine()
  const [muted, setMuted] = useState(audio.muted)
  const [vol, setVol] = useState(audio.volume)
  const [ambOn, setAmbOn] = useAmbientSetting()
  const [bgm, setBgm] = useState(audio.musicMode)
  const [bgmVol, setBgmVol] = useState(audio.musicVolume)
  const [open, setOpen] = useState(false)
  const [rain, setRain] = useRainOverlay()
  const office = useOfficeView()
  const boxRef = useRef<HTMLDivElement>(null)
  const fs = useFullscreen()
  const close = useCallback(() => setOpen(false), [])
  useDismiss(boxRef, open, close)
  const showTheoNote = activeChapter === 1 || activeChapter === 2
  return (
    <div
      className={`relative flex shrink-0 items-center justify-between px-5 text-[13px] ${
        floating ? `absolute inset-x-0 top-0 ${open ? 'z-[50]' : 'z-30'} h-12 items-start pt-3` : 'h-10'
      }`}
      style={floating ? { background: 'linear-gradient(180deg, rgba(11,17,23,0.82) 0%, rgba(11,17,23,0.32) 60%, transparent 100%)' } : undefined}
    >
      {/* 左：無框電影場景地標（工作站顯示地點與日期；辦公室保持乾淨留白） */}
      <div className="flex items-baseline gap-3">
        {title && (
          <span className="font-serif-tc text-[14.5px] tracking-[0.3em] text-[#E5DDD0]/92">
            {title}
          </span>
        )}
        {subtitle && (
          <span className="hidden font-serif-tc text-[11.5px] tracking-[0.2em] text-[#8E9BA3] sm:inline">
            {subtitle}
          </span>
        )}
        {extra}
      </div>

      {center && <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">{center}</div>}

      {/* 右：極簡無框純文字操作（去網頁按鈕盒感） */}
      <div className="flex items-center gap-5 font-serif-tc text-[13px] tracking-[0.16em]">
        {rightExtra}
        {showTheoNote && (
          <button
            className={`inline-flex items-center gap-1.5 transition-colors ${noteOpen ? 'text-[#F5EFE3] underline decoration-[#8C2D2A] decoration-2 underline-offset-4' : 'text-[#A6B1B8] hover:text-[#F5EFE3]'}`}
            onClick={() => {
              audio.paperFlip()
              setNoteOpen((v) => !v)
            }}
            title="提奧多的便條（Tab）"
            data-testid="theo-note-btn"
          >
            <Icon name="note" className="opacity-75" />
            <span>提奧多的便條</span>
            <span className="font-mono text-[10px] tracking-normal opacity-55">[Tab]</span>
          </button>
        )}

        <button
          className={`relative inline-flex items-center gap-1.5 transition-colors ${notebookOpen ? 'text-[#F5EFE3] underline decoration-[#8C2D2A] decoration-2 underline-offset-4' : 'text-[#A6B1B8] hover:text-[#F5EFE3]'}`}
          onClick={() => {
            audio.folderOpen()
            setNotebookOpen((v) => !v)
          }}
          title="艾達的筆記本（N）"
          data-testid="notebook-btn"
        >
          <Icon name="book" className="opacity-75" />
          <span>艾達的筆記本</span>
          <span className="font-mono text-[10px] tracking-normal opacity-55">[N]</span>
          {notebookUnread && <span className="h-1.5 w-1.5 rounded-full bg-[#C8A679]" aria-label="有新人物解鎖" data-testid="notebook-dot" />}
        </button>

        <button
          className={`inline-flex items-center gap-1.5 transition-colors ${logOpen ? 'text-[#F5EFE3] underline decoration-[#8C2D2A] decoration-2 underline-offset-4' : 'text-[#A6B1B8] hover:text-[#F5EFE3]'}`}
          onClick={() => setLogOpen((v) => !v)}
          data-testid="log-btn"
        >
          <Icon name="log" className="opacity-75" />
          <span>通話紀錄</span>
        </button>

        <div className="relative">
          <button
            className={`inline-flex items-center gap-1.5 transition-colors ${fs.on ? 'text-[#F5EFE3]' : 'text-[#A6B1B8] hover:text-[#F5EFE3]'}`}
            onClick={(e) => {
              ;(e.currentTarget as HTMLElement).blur()
              fs.toggle()
            }}
            aria-pressed={fs.on}
            title={fs.on ? '離開全螢幕（Esc）' : '全螢幕'}
            data-testid="fullscreen-btn"
          >
            <Icon name={fs.on ? 'shrink' : 'expand'} className="opacity-75" />
            <span>{fs.on ? '離開全螢幕' : '全螢幕'}</span>
          </button>
          {fs.tip && (
            <div className="absolute right-0 top-full z-50 mt-2 whitespace-nowrap bg-[#131C24] px-3 py-1.5 font-sans text-[12px] tracking-normal text-[#D6CEBE] shadow-lg" role="status" data-testid="fullscreen-tip">
              這個瀏覽器不讓網頁切換全螢幕，請按 F11。
            </div>
          )}
        </div>

        <div className="relative" ref={boxRef}>
          <button
            className={`inline-flex items-center gap-1.5 transition-colors ${open ? 'text-[#F5EFE3] underline decoration-[#8C2D2A] decoration-2 underline-offset-4' : 'text-[#A6B1B8] hover:text-[#F5EFE3]'}`}
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            data-testid="settings-btn"
          >
            <Icon name={muted ? 'mute' : 'sound'} className="opacity-75" />
            <span>設定</span>
          </button>
          {open && (
            <div className="absolute right-0 z-50 mt-2 w-[300px] bg-[#131C24] p-4 font-sans text-[12.5px] tracking-normal shadow-[0_20px_50px_rgba(0,0,0,0.75)]" role="dialog" aria-label="設定" data-testid="settings-pop">
              <div className="mb-1.5 font-serif-tc text-[11px] tracking-[0.28em] text-[#8FA1AB]">對話</div>
              <Row label="自動播放" hint="關：每句說完停住，點擊或按 Space 繼續">
                <Seg value={autoPlay ? 'on' : 'off'} opts={[['off', '關'], ['on', '開']]} onChange={(v) => setAutoPlay(v === 'on')} />
              </Row>
              {SUB_EN_READY && (
                <Row label="字幕附加英文">
                  <Seg value={subEn ? 'on' : 'off'} opts={[['off', '關'], ['on', '開']]} onChange={(v) => setSubEn(v === 'on')} />
                </Row>
              )}
              <div className="mb-1.5 mt-3 font-serif-tc text-[11px] tracking-[0.28em] text-[#8FA1AB]">演出</div>
              <Row label="演出" hint="精簡：關鍵決定不展開全螢幕動態漫畫，便於重刷路線">
                <Seg value={cinema} opts={[['full', '完整'], ['lite', '精簡']]} onChange={(v) => setCinema(v as 'full' | 'lite')} testid="cinema" />
              </Row>
              <Row label="雨霧特效" hint="動態漫畫格的三景深雨霧">
                <Seg value={rain ? 'on' : 'off'} opts={[['off', '關'], ['on', '開']]} onChange={(v) => setRain(v === 'on')} />
              </Row>
              <Row label="辦公室場景" hint={office.locked ? '這次由網址的 ?office= 指定' : '2.5D：人物會被家具擋住、被燈照到；平面：原本的畫法，較省電。畫不出 2.5D 時自動用平面'}>
                <Seg value={office.shown} disabled={office.locked} opts={[['flat', '平面'], ['25d', '2.5D']]} onChange={(v) => office.set(v as OfficeView)} testid="office-view" />
              </Row>
              <Row label="時間模式" hint={gs.phase === 'REMEDY_RT' ? '補救倒數進行中，結束後可切換' : TIME_MODES.find((m) => m.id === gs.timeMode)?.hint}>
                <Seg value={gs.timeMode} disabled={gs.phase === 'REMEDY_RT'} opts={TIME_MODES.map((m) => [m.id, m.label])} onChange={(v) => patch({ timeMode: v as TimeMode })} />
              </Row>
              <div className="mb-1.5 mt-3 font-serif-tc text-[11px] tracking-[0.28em] text-[#8FA1AB]">音量</div>
              <Row label="配樂" hint="原版：只有環境音，片尾放原本那首；關：連片尾也不放音樂">
                <Seg
                  value={bgm}
                  opts={[['off', '關'], ['classic', '原版'], ['new', '新版']]}
                  onChange={(v) => {
                    setBgm(v as typeof bgm)
                    audio.setMusicMode(v as typeof bgm)
                  }}
                  testid="bgm-mode"
                />
              </Row>
              <Row label="配樂音量">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={bgmVol}
                  disabled={bgm !== 'new'}
                  aria-label="配樂音量"
                  className="w-[118px] accent-[#A33632] disabled:opacity-40"
                  onChange={(e) => {
                    setBgmVol(Number(e.target.value))
                    audio.setMusicVolume(Number(e.target.value))
                  }}
                />
              </Row>
              <Row label="環境底音" hint="深夜雨聲與空間共鳴（不影響互動音效與片尾音樂）">
                <Seg value={ambOn ? 'on' : 'off'} opts={[['off', '關'], ['on', '開']]} onChange={(v) => setAmbOn(v === 'on')} testid="ambient-toggle" />
              </Row>
              <label className="mt-1.5 flex items-center gap-2 text-[#E4DFD4]">
                <input
                  type="checkbox"
                  checked={muted}
                  className="accent-[#A33632]"
                  onChange={(e) => {
                    setMuted(e.target.checked)
                    audio.setMuted(e.target.checked)
                  }}
                />
                靜音
                <span className="ml-auto font-mono tabular text-[#8FA1AB]">{Math.round(vol * 100)}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={vol}
                aria-label="主音量"
                className="mt-1.5 w-full accent-[#A33632]"
                onChange={(e) => {
                  const v = Number(e.target.value)
                  setVol(v)
                  audio.setVolume(v)
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5" title={hint}>
      <span className="text-[#E4DFD4]">{label}</span>
      {children}
    </div>
  )
}

function Seg({ value, opts, onChange, disabled, testid }: { value: string; opts: (readonly [string, string] | string[])[]; onChange: (v: string) => void; disabled?: boolean; testid?: string }) {
  return (
    <div className="flex" role="radiogroup" data-testid={testid}>
      {opts.map(([id, label]) => (
        <button
          key={id}
          role="radio"
          aria-checked={value === id}
          disabled={disabled}
          data-opt={id}
          className={`border px-2 py-px text-[12px] transition-colors disabled:opacity-40 ${value === id ? 'border-[#D6CEBE]/55 bg-[#283743] text-[#D6CEBE]' : 'border-[#2F404B] text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
