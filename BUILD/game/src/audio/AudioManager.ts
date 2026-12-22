// Web Audio API AudioManager（BUILD_SPEC §5.1）
// - VO：只載入 media_manifest.json 列出的 ./audio/vo/<id>.(wav|mp3)；不存在 → 回傳 null，呼叫端改用字幕計時。
// - 濾鏡：radio 300–3200Hz + 壓縮 + 粉紅底噪 -32dB + 25ms squelch；pa 400–2800Hz + 0.08s 迴響；phone 350–3000Hz；room 直通。
// - 程序化雨聲（粉紅雜訊低通 + LFO）、籌碼落地、電梯叮、電車、車門、撬開籌碼牌、電話鈴、腳步。
import type { AudioFx, ScriptLine } from '../data/types'
import type { CueAt } from './music/cues'
import { MusicEngine } from './music/engine'

export type RainMode = 'off' | 'indoor' | 'platform' | 'title' | 'street'

export interface VoHandle {
  ended: Promise<void>
  stop: () => void
}

/** 配樂模式：new＝新配樂；classic＝只有原本的環境音與原版片尾；off＝連片尾也不放音樂 */
export type MusicMode = 'new' | 'classic' | 'off'
/** 出廠預設。要全面退回原版只改這一行；單次試聽可在網址加 ?bgm=classic（或 new、off），不會寫進設定。 */
const DEFAULT_MUSIC_MODE: MusicMode = 'new'
const isMode = (v: string | null): v is MusicMode => v === 'new' || v === 'classic' || v === 'off'
const stored = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const store = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* private mode */
  }
}

const dbToGain = (db: number) => Math.pow(10, db / 20)

class AudioManagerImpl {
  ctx: AudioContext | null = null
  private master!: GainNode
  private voBus!: GainNode
  private sfxBus!: GainNode
  private ambBus!: GainNode
  private envBus!: GainNode
  private rainGain!: GainNode
  private rainFilter!: BiquadFilterNode
  private roomToneGain!: GainNode
  private extAmbGain: GainNode | null = null
  private extAmbStarted = false
  private pinkBuf: AudioBuffer | null = null
  private available = new Set<string>()
  private bufferCache = new Map<string, Promise<AudioBuffer | null>>()
  private currentVo: VoHandle | null = null
  private bedStop: (() => void) | null = null
  private endingStop: ((fadeSec?: number) => void) | null = null
  muted = false
  volume = 0.8
  ambientEnabled = (() => {
    try {
      return localStorage.getItem('ci_ambient_on') !== '0'
    } catch {
      return true
    }
  })()
  private rainMode: RainMode = 'off'
  private musicBus!: GainNode
  private music: MusicEngine | null = null
  private musicCue: CueAt = null
  musicMode: MusicMode = (() => {
    // 檢查腳本在 node 裡載入這個檔，沒有 window
    const url = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('bgm')
    const saved = stored('ci_music_mode')
    return isMode(url) ? url : isMode(saved) ? saved : DEFAULT_MUSIC_MODE
  })()
  musicVolume = (() => {
    const v = parseFloat(stored('ci_music_vol') ?? '')
    return v >= 0 && v <= 1 ? v : 0.8
  })()

  setManifest(files: string[]) {
    this.available = new Set(files)
  }

  hasVo(id: string): boolean {
    return this.available.has(`audio/vo/${id}.wav`) || this.available.has(`audio/vo/${id}.mp3`)
  }

  /** 必須在使用者手勢內呼叫（瀏覽器 autoplay 政策）。 */
  async unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ctx = new Ctor()
      this.ctx = ctx
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : this.volume
      this.master.connect(ctx.destination)
      this.voBus = ctx.createGain()
      this.sfxBus = ctx.createGain()
      this.ambBus = ctx.createGain()
      this.envBus = ctx.createGain()
      this.envBus.gain.value = this.ambientEnabled ? 1 : 0
      this.voBus.connect(this.master)
      this.sfxBus.connect(this.master)
      this.ambBus.connect(this.master)
      this.envBus.connect(this.ambBus)
      this.pinkBuf = this.makePink(4)
      this.buildRain()
      this.buildRoomTone()
      this.musicBus = ctx.createGain()
      this.musicBus.gain.value = this.musicVolume
      this.musicBus.connect(this.master)
      document.addEventListener('visibilitychange', () => this.music?.setHidden(document.hidden))
      this.applyMusic()
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined)
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05)
  }

  setVolume(v: number) {
    this.volume = v
    if (this.ctx && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05)
  }

  setAmbientEnabled(on: boolean) {
    this.ambientEnabled = on
    try {
      localStorage.setItem('ci_ambient_on', on ? '1' : '0')
    } catch {
      /* private mode */
    }
    if (this.ctx) this.envBus.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.25)
  }

  // ---------------------------------------------------------------- 配樂（作曲與播放在 ./music）
  /** 告訴配樂現在是哪一段；同一首只換張力，不會重來。還沒解鎖聲音前先記著。 */
  setMusic(cue: CueAt) {
    this.musicCue = cue
    this.applyMusic()
  }

  setMusicMode(m: MusicMode) {
    this.musicMode = m
    store('ci_music_mode', m)
    this.applyMusic()
  }

  setMusicVolume(v: number) {
    this.musicVolume = v
    store('ci_music_vol', String(v))
    if (this.ctx) this.musicBus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05)
  }

  private applyMusic() {
    if (!this.ctx) return
    const cue = this.musicMode === 'new' ? this.musicCue : null
    if (!cue && !this.music) return
    this.music ??= new MusicEngine(this.ctx, this.musicBus)
    this.music.set(cue && cue[0], cue ? cue[1] : 0)
  }

  // ---------------------------------------------------------------- noise
  private makePink(seconds: number): AudioBuffer {
    const ctx = this.ctx!
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.969 * b2 + w * 0.153852
      b3 = 0.8665 * b3 + w * 0.3104856
      b4 = 0.55 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.016898
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
      b6 = w * 0.115926
    }
    return buf
  }

  private noiseSource(loop = true): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource()
    src.buffer = this.pinkBuf
    src.loop = loop
    src.loopStart = Math.random() * 2
    return src
  }

  private buildRain() {
    const ctx = this.ctx!
    const src = this.noiseSource()
    // 雙階柔和低通（360–540Hz）去除白噪刺耳嘶嘶感，保留隔窗細雨的溫暖氛圍
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 95
    hp.Q.value = 0.6
    this.rainFilter = ctx.createBiquadFilter()
    this.rainFilter.type = 'lowpass'
    this.rainFilter.frequency.value = 420
    this.rainFilter.Q.value = 0.55
    const lp2 = ctx.createBiquadFilter()
    lp2.type = 'lowpass'
    lp2.frequency.value = 620
    lp2.Q.value = 0.5
    this.rainGain = ctx.createGain()
    this.rainGain.gain.value = 0
    // 極輕緩的隔窗低頻呼吸感（不產生刺耳起伏）
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.09
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 35
    lfo.connect(lfoGain).connect(this.rainFilter.frequency)
    src.connect(hp).connect(this.rainFilter).connect(lp2).connect(this.rainGain).connect(this.envBus)
    src.start()
    lfo.start()
  }

  /** 極克制的深夜空間底音（Noir Room Tone）：低頻溫暖雙正弦共鳴＋緩慢呼吸起伏，襯托 2304 室深夜靜謐。 */
  private buildRoomTone() {
    const ctx = this.ctx!
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 230
    lp.Q.value = 0.6
    this.roomToneGain = ctx.createGain()
    this.roomToneGain.gain.value = 0
    const breathe = ctx.createGain()
    breathe.gain.value = 1
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.065
    const lfoG = ctx.createGain()
    lfoG.gain.value = 0.16
    lfo.connect(lfoG).connect(breathe.gain)
    // D2 (73.42Hz) + A2 (110Hz) + 極微 D3 (146.83Hz) 溫暖暗房空間共鳴
    for (const [freq, amp] of [
      [73.42, 0.62],
      [110.0, 0.36],
      [146.83, 0.14],
    ] as [number, number][]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = freq
      const g = ctx.createGain()
      g.gain.value = amp
      o.connect(g).connect(lp)
      o.start()
    }
    lp.connect(breathe).connect(this.roomToneGain).connect(this.envBus)
    lfo.start()
  }

  private ensureExternalAmbient() {
    if (this.extAmbStarted || !this.ctx) return false
    const path = this.available.has('audio/bgm/ambient_night.mp3')
      ? 'audio/bgm/ambient_night.mp3'
      : this.available.has('audio/bgm/ambient_night.ogg')
        ? 'audio/bgm/ambient_night.ogg'
        : null
    if (!path) return false
    this.extAmbStarted = true
    const ctx = this.ctx
    const g = ctx.createGain()
    g.gain.value = 0
    g.connect(this.envBus)
    this.extAmbGain = g
    fetch(`./${path}`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab ? ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (!buf) return
        const src = ctx.createBufferSource()
        src.buffer = buf
        src.loop = true
        src.connect(g)
        src.start()
        const target = this.rainMode === 'off' ? 0 : this.rainMode === 'indoor' ? 0.24 : 0.34
        g.gain.setTargetAtTime(target, ctx.currentTime, 0.8)
      })
      .catch(() => {
        this.extAmbStarted = false
        this.extAmbGain = null
      })
    return true
  }

  setRain(mode: RainMode) {
    this.rainMode = mode
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const hasExt = this.extAmbGain !== null || this.ensureExternalAmbient()
    // 柔化降量至舊版約 35%，低通壓在 360–540Hz 暖調範圍
    const cfg: Record<RainMode, [number, number, number]> = {
      off: [0, 380, 0],
      indoor: [0.024, 370, 0.02],
      platform: [0.036, 510, 0.015],
      title: [0.042, 450, 0.022],
      street: [0.04, 540, 0.014],
    }
    const [g, f, rt] = cfg[mode]
    if (hasExt && this.extAmbGain) {
      this.rainGain.gain.setTargetAtTime(0, t, 0.6)
      this.roomToneGain.gain.setTargetAtTime(0, t, 0.6)
      this.extAmbGain.gain.setTargetAtTime(mode === 'off' ? 0 : mode === 'indoor' ? 0.24 : 0.34, t, 0.7)
    } else {
      this.rainGain.gain.setTargetAtTime(g, t, 0.7)
      this.rainFilter.frequency.setTargetAtTime(f, t, 0.7)
      this.roomToneGain.gain.setTargetAtTime(rt, t, 0.9)
    }
  }

  /** 暫時壓低雨聲（籌碼落地留白節拍）。 */
  duckRain(db: number, ms: number) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.ambBus.gain.cancelScheduledValues(t)
    this.ambBus.gain.setTargetAtTime(dbToGain(db), t, 0.05)
    this.ambBus.gain.setTargetAtTime(1, t + ms / 1000, 0.4)
    if (db < 0) this.music?.duck(db, t, ms / 1000)
  }

  // ---------------------------------------------------------------- VO
  private loadBuffer(id: string): Promise<AudioBuffer | null> {
    const path = this.available.has(`audio/vo/${id}.wav`)
      ? `audio/vo/${id}.wav`
      : this.available.has(`audio/vo/${id}.mp3`)
        ? `audio/vo/${id}.mp3`
        : null
    if (!path || !this.ctx) return Promise.resolve(null)
    let p = this.bufferCache.get(path)
    if (!p) {
      const ctx = this.ctx
      p = fetch(`./${path}`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab ? ctx.decodeAudioData(ab) : null))
        .catch(() => null)
      this.bufferCache.set(path, p)
    }
    return p
  }

  private fxChain(fx: AudioFx, input: AudioNode): AudioNode {
    const ctx = this.ctx!
    const bp = (lo: number, hi: number) => {
      const h = ctx.createBiquadFilter()
      h.type = 'highpass'
      h.frequency.value = lo
      h.Q.value = 0.8
      const l = ctx.createBiquadFilter()
      l.type = 'lowpass'
      l.frequency.value = hi
      l.Q.value = 0.8
      input.connect(h).connect(l)
      return l
    }
    if (fx === 'radio') {
      const l = bp(300, 3200)
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -24
      comp.ratio.value = 3
      comp.attack.value = 0.005
      comp.release.value = 0.12
      const g = ctx.createGain()
      g.gain.value = 1.15
      return l.connect(comp).connect(g)
    }
    if (fx === 'pa') {
      const l = bp(400, 2800)
      const out = ctx.createGain()
      const delay = ctx.createDelay(1)
      delay.delayTime.value = 0.08
      const fb = ctx.createGain()
      fb.gain.value = 0.18
      l.connect(out)
      l.connect(delay)
      delay.connect(fb).connect(delay)
      delay.connect(out)
      return out
    }
    if (fx === 'phone') return bp(350, 3000)
    return input
  }

  /** 無線電底噪（帶通粉紅雜訊 -32dB），回傳停止函式。 */
  private radioBed(): () => void {
    const ctx = this.ctx!
    const src = this.noiseSource()
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1500
    f.Q.value = 0.7
    const g = ctx.createGain()
    g.gain.value = 0
    g.gain.setTargetAtTime(dbToGain(-32), ctx.currentTime, 0.02)
    src.connect(f).connect(g).connect(this.voBus)
    src.start()
    return () => {
      const t = ctx.currentTime
      g.gain.setTargetAtTime(0, t, 0.03)
      src.stop(t + 0.2)
    }
  }

  squelch() {
    if (!this.ctx) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = this.noiseSource(false)
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 2200
    f.Q.value = 1.4
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025)
    src.connect(f).connect(g).connect(this.voBus)
    src.start(t)
    src.stop(t + 0.04)
  }

  stopVo() {
    this.currentVo?.stop()
    this.currentVo = null
    this.bedStop?.()
    this.bedStop = null
  }

  /**
   * 播放一句台詞。若有音檔 → 回傳 VoHandle；若無 → 仍為 radio 句播放 squelch＋底噪
   * （持續 fallbackMs），回傳 null 讓呼叫端依字幕計時推進。
   */
  async playLine(line: ScriptLine, fallbackMs: number): Promise<VoHandle | null> {
    this.stopVo()
    if (!this.ctx) return null
    const isRadio = line.audio_fx === 'radio'
    const buf = await this.loadBuffer(line.id)
    if (isRadio) {
      this.squelch()
      this.bedStop = this.radioBed()
    }
    if (!buf) {
      if (isRadio) {
        const stopBed = this.bedStop
        window.setTimeout(() => {
          if (this.bedStop === stopBed) {
            stopBed?.()
            this.bedStop = null
            this.squelch()
          }
        }, fallbackMs)
      }
      return null
    }
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = buf
    this.fxChain(line.audio_fx, src).connect(this.voBus)
    let resolveEnded!: () => void
    const ended = new Promise<void>((r) => (resolveEnded = r))
    let stopped = false
    src.onended = () => {
      if (isRadio && !stopped) {
        this.bedStop?.()
        this.bedStop = null
        this.squelch()
      }
      resolveEnded()
    }
    src.start(ctx.currentTime + (isRadio ? 0.03 : 0))
    const handle: VoHandle = {
      ended,
      stop: () => {
        stopped = true
        try {
          src.stop()
        } catch {
          /* already stopped */
        }
        resolveEnded()
      },
    }
    this.currentVo = handle
    return handle
  }

  // ---------------------------------------------------------------- SFX
  private tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!
    this.duckMusic(gain, start, dur)
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(gain, start + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    o.connect(g).connect(this.sfxBus)
    o.start(start)
    o.stop(start + dur + 0.05)
  }

  private noiseBurst(start: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1) {
    const ctx = this.ctx!
    this.duckMusic(gain, start, dur)
    const src = this.noiseSource(false)
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(gain, start + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    src.connect(f).connect(g).connect(this.sfxBus)
    src.start(start)
    src.stop(start + dur + 0.05)
  }

  /** 音效響時配樂讓開 4 dB；打字、翻紙這類很輕的聲音不觸發，免得音樂一直起伏。 */
  private duckMusic(gain: number, start: number, dur: number) {
    if (gain >= 0.14) this.music?.duck(-4, start, Math.min(dur, 1.2))
  }

  /** 全章最重要音效：清脆高頻短脈衝＋2 次衰減滾動輕敲＋落地停頓；同時雨聲 -6dB 留白。 */
  chipDrop(near = false) {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.duckRain(-6, 1800)
    const base = near ? 2600 : 3400
    this.noiseBurst(t, 0.05, 0.5, 'bandpass', 5200, 3)
    this.tone(base, t, 0.09, 0.22, 'triangle')
    this.tone(base * 1.48, t, 0.06, 0.1, 'sine')
    this.tone(base * 0.92, t + 0.16, 0.06, 0.1, 'triangle')
    this.noiseBurst(t + 0.16, 0.03, 0.18, 'bandpass', 4800, 3)
    this.tone(base * 0.85, t + 0.27, 0.05, 0.05, 'triangle')
    this.noiseBurst(t + 0.27, 0.02, 0.08, 'bandpass', 4400, 3)
  }

  elevatorDing() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.tone(1318.5, t, 1.6, 0.16)
    this.tone(1046.5, t + 0.35, 1.8, 0.14)
  }

  tramArrive() {
    if (!this.ctx) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = this.noiseSource(false)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(90, t)
    f.frequency.linearRampToValueAtTime(240, t + 2.2)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.9, t + 1.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2)
    src.connect(f).connect(g).connect(this.sfxBus)
    src.start(t)
    src.stop(t + 3.4)
    this.tone(55, t + 0.4, 2.4, 0.15, 'sawtooth')
  }

  doorPneumatic() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.noiseBurst(t, 0.6, 0.35, 'bandpass', 1800, 0.6)
  }

  doorBeeps() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < 3; i++) this.tone(880, t + i * 0.32, 0.16, 0.12, 'square')
  }

  plaqueSnap() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.04, 0.6, 'highpass', 2400, 0.7)
    this.tone(1900, t, 0.05, 0.12, 'square')
  }

  phoneRing() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 8; i++) {
        this.tone(440, t + k * 1.0 + i * 0.05, 0.045, 0.05, 'sine')
        this.tone(480, t + k * 1.0 + i * 0.05, 0.045, 0.05, 'sine')
      }
  }

  /** 擴音電話另一頭的蒸氣熨斗：帶通白噪「嘶——」由強轉弱（CH2_011／013）。 */
  steamHiss() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.05
    this.noiseBurst(t, 0.9, 0.09, 'bandpass', 5200, 0.9)
    this.noiseBurst(t + 0.12, 0.55, 0.05, 'highpass', 3800, 0.7)
  }

  /** 醫院那頭掛上話筒：塑膠喀噠＋叉簧回彈＋一小段斷線嘟聲（CH2_069 前）。 */
  phoneHangup() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.03, 0.45, 'bandpass', 1600, 1.2)
    this.tone(240, t, 0.05, 0.12, 'square')
    this.noiseBurst(t + 0.09, 0.02, 0.2, 'bandpass', 2600, 1.5)
    this.tone(425, t + 0.45, 0.22, 0.035, 'sine')
  }

  /** 撥出去的回鈴音：一聲（約 1 秒的 425 Hz），由呼叫端控制間隔（CH2 3.2 撥 408）。 */
  ringback() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.tone(425, t, 0.95, 0.04, 'sine')
  }

  /** 卡住的木抽屜：拉到一半撞上木軌，悶悶的一頓（CH2 3.2）。 */
  woodThunk() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.09, 0.5, 'lowpass', 320, 0.9)
    this.tone(96, t, 0.12, 0.16, 'triangle')
    this.noiseBurst(t + 0.05, 0.03, 0.14, 'bandpass', 900, 1.4)
  }

  /** 黃銅鑰匙在鎖裡轉到底：兩下金屬咔（CH2 3.2）。 */
  keyTurn() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.025, 0.3, 'highpass', 3200, 1.2)
    this.tone(2300, t, 0.03, 0.05, 'square')
    this.noiseBurst(t + 0.16, 0.03, 0.42, 'bandpass', 1800, 1.6)
    this.tone(1400, t + 0.16, 0.05, 0.06, 'triangle')
  }

  /** 木抽屜關上：木軌低頻摩擦＋骰子在抽屜底輕滾三下（CH2_074）。 */
  drawerRoll() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.42, 0.32, 'lowpass', 420, 0.9)
    this.noiseBurst(t + 0.4, 0.05, 0.4, 'lowpass', 900, 1)
    for (let i = 0; i < 3; i++) {
      this.noiseBurst(t + 0.55 + i * 0.16 * (1 + i * 0.35), 0.025, 0.12 - i * 0.03, 'bandpass', 2400 - i * 300, 2.5)
      this.tone(1500 - i * 160, t + 0.55 + i * 0.16 * (1 + i * 0.35), 0.03, 0.03 - i * 0.008, 'triangle')
    }
  }

  footstep(soft = false) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.noiseBurst(t, soft ? 0.09 : 0.05, soft ? 0.08 : 0.16, 'lowpass', soft ? 500 : 1400, 0.8)
  }

  /** CH3 敲杯認牌：金屬戒指輕敲水晶香檳杯 times 下（間隔約 0.58s，帶一點人手的不均勻）；純合成，離線可播。 */
  glassTap(times = 2) {
    if (!this.ctx) return
    const t0 = this.ctx.currentTime + 0.05
    this.duckRain(-8, 900 + times * 620)
    for (let i = 0; i < times; i++) {
      const t = t0 + i * 0.58 + (i % 2 ? 0.035 : 0)
      const f = 2860 + (i % 2) * 22
      // 叩擊瞬態＋三個非整數倍泛音的長衰減（水晶杯的「叮」）
      this.noiseBurst(t, 0.012, 0.22, 'highpass', 4200, 1.2)
      this.tone(f, t, 1.25, 0.11, 'sine')
      this.tone(f * 2.32, t, 0.7, 0.045, 'sine')
      this.tone(f * 4.1, t, 0.32, 0.022, 'sine')
      this.tone(f * 0.5, t, 0.18, 0.018, 'triangle')
    }
  }

  /** CH3 籌碼落在綠絨上：兩三枚輕撞、悶一點的「喀」。 */
  chipClink() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.03, 0.22, 'bandpass', 3600, 2.4)
    this.tone(2300, t, 0.06, 0.07, 'triangle')
    this.noiseBurst(t + 0.07, 0.025, 0.14, 'bandpass', 3200, 2.4)
    this.tone(2050, t + 0.07, 0.05, 0.05, 'triangle')
    this.noiseBurst(t + 0.12, 0.05, 0.08, 'lowpass', 900, 0.8)
  }

  /** CH4 遠方夜車汽笛：低沉雙音（略帶走音的電氣列車號角），用於倫德站與中央站更新。 */
  trainWhistle() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.05
    this.duckRain(-4, 2600)
    for (const [f, d, g] of [[233.1, 0, 0.07], [277.2, 0, 0.055], [233.1, 1.15, 0.06], [293.7, 1.15, 0.05]] as [number, number, number][]) {
      this.tone(f, t + d, 0.95, g, 'sawtooth')
      this.tone(f * 0.5, t + d, 0.95, g * 0.6, 'triangle')
    }
    this.noiseBurst(t, 2.2, 0.04, 'lowpass', 420, 0.7)
  }

  /** CH4 二十秒斷訊：短促靜電嘶聲，戛然而止。 */
  radioDrop() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.42, 0.28, 'bandpass', 2600, 0.8)
    this.noiseBurst(t + 0.05, 0.3, 0.12, 'highpass', 5200, 0.7)
    this.tone(1150, t + 0.38, 0.05, 0.05, 'square')
  }

  /** CH4 鹽倉開合橋警鈴：金屬三連叮叮。 */
  gateBell() {
    if (!this.ctx) return
    const t0 = this.ctx.currentTime + 0.03
    this.duckRain(-6, 2200)
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * 0.42
      this.noiseBurst(t, 0.015, 0.2, 'highpass', 3800, 1)
      this.tone(1760, t, 0.5, 0.09, 'triangle')
      this.tone(1760 * 2.76, t, 0.25, 0.03, 'sine')
      this.tone(1975.5, t + 0.12, 0.42, 0.06, 'triangle')
    }
  }

  /** CH4 投影鏡像快門：低沉微弱的機械喀嚓。 */
  shutterClick() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.03, 0.3, 'bandpass', 1400, 1.4)
    this.tone(320, t, 0.06, 0.08, 'square')
    this.noiseBurst(t + 0.07, 0.025, 0.18, 'bandpass', 900, 1.4)
  }

  uiTick() {
    if (!this.ctx) return
    this.tone(1200, this.ctx.currentTime, 0.04, 0.04, 'sine')
  }

  /** R 終端／雜湊轉碼：極短低沉機械鍵盤喀嗒（低音量不刺耳）。 */
  terminalKey() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.005
    this.noiseBurst(t, 0.018, 0.09, 'bandpass', 1900, 1.8)
    this.tone(290, t, 0.028, 0.045, 'triangle')
  }

  /** R 題通過／單筆存根撤除完成：沉穩冷調低頻雙音確認。 */
  terminalPass() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.tone(329.63, t, 0.16, 0.055, 'sine')
    this.tone(440.0, t + 0.095, 0.28, 0.065, 'sine')
    this.tone(659.25, t + 0.095, 0.18, 0.02, 'triangle')
  }

  /** R 語法錯誤或驗證未過：短促悶啞單低音提醒。 */
  terminalErr() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.tone(174.6, t, 0.15, 0.075, 'triangle')
    this.noiseBurst(t, 0.05, 0.06, 'lowpass', 420, 0.9)
  }

  /** 檔案室、便條、筆記本、卷宗、存根：乾爽厚紙翻頁摩擦。 */
  paperFlip() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.noiseBurst(t, 0.11, 0.12, 'bandpass', 1750, 1.1)
    this.noiseBurst(t + 0.045, 0.13, 0.07, 'bandpass', 3100, 1.3)
  }

  /** 牛皮紙檔案夾／卷宗掀開低頻紙聲。 */
  folderOpen() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.noiseBurst(t, 0.18, 0.16, 'lowpass', 620, 0.8)
    this.noiseBurst(t + 0.05, 0.14, 0.09, 'bandpass', 1450, 1.1)
    this.tone(118, t, 0.09, 0.04, 'triangle')
  }

  /** 全六章結算卡、GV-7 紅章、芬克核准章：厚實橡皮印章壓紙低沉「咚咔」。 */
  stampThud() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.015
    this.noiseBurst(t, 0.085, 0.36, 'lowpass', 290, 0.9)
    this.tone(94, t, 0.13, 0.18, 'triangle')
    this.noiseBurst(t + 0.018, 0.035, 0.18, 'bandpass', 1150, 1.4)
  }

  /** 進場戴上耳機：短促耳機插頭微靜電＋無線電開啟。 */
  headsetClick() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.noiseBurst(t, 0.016, 0.22, 'highpass', 2600, 1.2)
    this.tone(420, t, 0.025, 0.06, 'square')
    this.noiseBurst(t + 0.032, 0.075, 0.1, 'bandpass', 1800, 1.5)
  }

  /** CH1–CH6 章節黑卡轉場：極低沉克制的電影轉場餘韻。 */
  sceneSwell() {
    if (!this.ctx) return
    const ctx = this.ctx
    const t = ctx.currentTime + 0.02
    for (const [f, amp] of [
      [73.42, 0.075],
      [110.0, 0.045],
      [146.83, 0.02],
    ] as [number, number][]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(amp, t + 0.55)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1)
      o.connect(g).connect(this.sfxBus)
      o.start(t)
      o.stop(t + 2.2)
    }
  }

  /** CH2 情報牆：大頭針壓進軟木板短促悶響。 */
  pinPush() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.noiseBurst(t, 0.04, 0.22, 'lowpass', 480, 1.0)
    this.tone(185, t, 0.045, 0.09, 'triangle')
    this.noiseBurst(t + 0.008, 0.015, 0.14, 'highpass', 2900, 1.4)
  }

  /** CH3 牌桌翻牌：硬撲克牌劃過綠絨布的乾脆「唰」聲（dead＝死潮加一絲低沉頓點）。 */
  cardFlip(dead = false) {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.noiseBurst(t, 0.075, 0.14, 'bandpass', 2400, 1.2)
    this.noiseBurst(t + 0.025, 0.055, 0.09, 'highpass', 4000, 0.9)
    if (dead) this.tone(152, t + 0.02, 0.14, 0.08, 'triangle')
  }

  /** CH4 紅隼簡報：老式幻燈投影機機械換片咔嚓。 */
  slideClick() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.noiseBurst(t, 0.024, 0.2, 'bandpass', 1800, 1.6)
    this.tone(360, t, 0.032, 0.06, 'square')
    this.noiseBurst(t + 0.045, 0.09, 0.07, 'bandpass', 720, 1.2)
    this.noiseBurst(t + 0.135, 0.028, 0.22, 'bandpass', 1350, 1.8)
    this.tone(240, t + 0.135, 0.04, 0.07, 'triangle')
  }

  /** CH4 纜車關門：雙扇胡桃木門滑軌合攏＋黃銅門栓上鎖咔噠。 */
  funicularClose() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    // 木門滑軌摩擦
    this.noiseBurst(t, 0.62, 0.22, 'lowpass', 460, 0.85)
    this.noiseBurst(t + 0.12, 0.48, 0.1, 'bandpass', 950, 1.0)
    // 門扇合攏厚重撞擊（對應 0.82s 鎖合微震）
    this.noiseBurst(t + 0.74, 0.09, 0.42, 'lowpass', 300, 0.9)
    this.tone(86, t + 0.74, 0.16, 0.18, 'triangle')
    // 黃銅門栓上鎖咔噠
    this.noiseBurst(t + 0.84, 0.028, 0.26, 'highpass', 2600, 1.5)
    this.tone(1680, t + 0.84, 0.045, 0.06, 'triangle')
  }

  /** CH6 6A 芬克簽名：鋼筆筆尖劃過紙面的細微沙沙聲。 */
  penScratch() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.16, 0.095, 'bandpass', 2900, 1.8)
    this.noiseBurst(t + 0.2, 0.22, 0.11, 'bandpass', 3300, 1.9)
    this.noiseBurst(t + 0.46, 0.14, 0.08, 'bandpass', 2700, 1.7)
  }

  /** CH6 6B 晚宴投影幕：賓客被紅隼誤指亮酒紅瞬間的低沉壓迫頓點。 */
  alertPulse() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.tone(92.5, t, 0.42, 0.14, 'triangle')
    this.tone(130.8, t, 0.34, 0.06, 'sine')
    this.noiseBurst(t, 0.07, 0.14, 'lowpass', 340, 0.9)
  }

  /** CH6 擲骰離手：細微袖口摩擦＋指尖輕鬆。 */
  diceRelease() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.01
    this.noiseBurst(t, 0.14, 0.09, 'bandpass', 1100, 0.9)
    this.noiseBurst(t + 0.06, 0.05, 0.05, 'highpass', 2800, 0.8)
  }

  /** CH6 老式樹脂二十面骰撞擊木桌：木桌低頻悶響＋樹脂輕脆回彈，strength 依一撞／二撞／尾端滾動遞減。 */
  diceBounce(strength = 1) {
    if (!this.ctx) return
    const s = Math.max(0.15, Math.min(1.2, strength))
    const t = this.ctx.currentTime + 0.01
    // 木桌低頻共鳴
    this.noiseBurst(t, 0.055, 0.34 * s, 'lowpass', 380, 0.9)
    this.tone(142 + (1 - s) * 28, t, 0.075, 0.12 * s, 'triangle')
    // 樹脂骰稜角清脆聲
    this.noiseBurst(t, 0.028, 0.24 * s, 'bandpass', 2350 + (1 - s) * 400, 2.6)
    this.tone(1760 + (1 - s) * 260, t, 0.045, 0.065 * s, 'triangle')
    if (s > 0.45) {
      // 緊接一次極短滾稜輕敲
      this.noiseBurst(t + 0.065, 0.022, 0.12 * s, 'bandpass', 2650, 2.8)
      this.tone(1980, t + 0.065, 0.032, 0.035 * s, 'triangle')
    }
  }

  /** CH6 晨光尾聲：輕微翻報紙聲。 */
  paperRustle() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    this.noiseBurst(t, 0.22, 0.075, 'bandpass', 2100, 0.8)
    this.noiseBurst(t + 0.09, 0.28, 0.06, 'highpass', 3400, 0.7)
  }

  /** CH6 片尾窗外遠方電車微鈴（極柔和，不搶配樂）。 */
  tramBellDistant() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.05
    this.tone(1568, t, 0.65, 0.024, 'sine')
    this.tone(1568 * 2.02, t, 0.3, 0.009, 'sine')
    this.tone(1568, t + 0.28, 0.75, 0.02, 'sine')
  }

  /** CH6 片尾月台遠處火車低鳴與蒸氣聲。 */
  trainDistant() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.05
    this.noiseBurst(t, 2.2, 0.035, 'bandpass', 520, 0.7)
    this.tone(146.8, t + 0.3, 1.5, 0.018, 'triangle')
    this.tone(220, t + 0.3, 1.4, 0.012, 'sine')
  }

  /**
   * CH6 電影式片尾配樂（約 46 秒，平靜溫暖的冬日晨光鋼琴＋克制弦樂和聲）。
   * 若 public/audio/bgm/epilogue_morning.(mp3|ogg) 存在則優先播放外掛音檔，否則以 Web Audio 即時合成。
   */
  startEndingMusic() {
    this.stopEndingMusic(0.25)
    if (!this.ctx || this.musicMode === 'off') return
    if (this.musicMode === 'new') {
      this.setMusic(['credits', 0])
      this.endingStop = (fadeSec = 1) => {
        this.endingStop = null
        if (this.musicCue?.[0] === 'credits') this.musicCue = null
        if (this.music?.cue === 'credits') this.music.stopCurrent(fadeSec)
      }
      return
    }
    const ctx = this.ctx
    const bus = ctx.createGain()
    bus.gain.setValueAtTime(0.0001, ctx.currentTime)
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.8)
    bus.connect(this.ambBus)

    let stopped = false
    const nodes: AudioScheduledSourceNode[] = []
    const timers: number[] = []
    const stopFn = (fadeSec = 1.0) => {
      if (stopped) return
      stopped = true
      for (const id of timers) window.clearTimeout(id)
      const now = ctx.currentTime
      try {
        bus.gain.cancelScheduledValues(now)
        bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now)
        bus.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.08, fadeSec))
      } catch {
        /* ignore */
      }
      const killAt = now + Math.max(0.1, fadeSec) + 0.08
      for (const n of nodes) {
        try {
          n.stop(killAt)
        } catch {
          /* already stopped */
        }
      }
      window.setTimeout(() => {
        try {
          bus.disconnect()
        } catch {
          /* ignore */
        }
      }, Math.ceil((fadeSec + 0.2) * 1000))
      if (this.endingStop === stopFn) this.endingStop = null
    }
    this.endingStop = stopFn

    const bgmPath = this.available.has('audio/bgm/epilogue_morning.mp3')
      ? 'audio/bgm/epilogue_morning.mp3'
      : this.available.has('audio/bgm/epilogue_morning.ogg')
        ? 'audio/bgm/epilogue_morning.ogg'
        : null
    if (bgmPath) {
      fetch(`./${bgmPath}`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab ? ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (!buf || stopped) return
          const src = ctx.createBufferSource()
          src.buffer = buf
          src.connect(bus)
          src.start()
          nodes.push(src)
        })
        .catch(() => undefined)
      return
    }

    // 柔和毛氈鋼琴＋暖弦樂 Pad（D 大調，~45s 自然收尾於溫暖 Dmaj9 和弦）
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1850
    lp.Q.value = 0.5
    lp.connect(bus)

    const piano = (freq: number, offsetSec: number, dur: number, amp = 0.065) => {
      const t = ctx.currentTime + offsetSec
      // 基頻＋微弱二倍泛音，模擬柔和鋼琴衰減
      for (const [mult, gMul, dMul] of [[1, 1, 1], [2, 0.24, 0.55], [3, 0.07, 0.3]] as [number, number, number][]) {
        const o = ctx.createOscillator()
        o.type = mult === 1 ? 'triangle' : 'sine'
        o.frequency.value = freq * mult
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.linearRampToValueAtTime(amp * gMul, t + 0.035)
        g.gain.exponentialRampToValueAtTime(amp * gMul * 0.25, t + dur * dMul * 0.45)
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur * dMul)
        o.connect(g).connect(lp)
        o.start(t)
        o.stop(t + dur * dMul + 0.08)
        nodes.push(o)
      }
    }

    const padChord = (freqs: number[], offsetSec: number, dur: number, amp = 0.022) => {
      const t = ctx.currentTime + offsetSec
      for (const f of freqs) {
        const o = ctx.createOscillator()
        o.type = 'sine'
        o.frequency.value = f
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.linearRampToValueAtTime(amp, t + Math.min(1.6, dur * 0.35))
        g.gain.setValueAtTime(amp, t + dur * 0.65)
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
        o.connect(g).connect(lp)
        o.start(t)
        o.stop(t + dur + 0.1)
        nodes.push(o)
      }
    }

    // D 大調進行：每段 4.8s，共 9 段 ≈ 43.2s＋尾音餘韻 3.5s
    const prog: { pad: number[]; arp: number[] }[] = [
      { pad: [146.83, 220.0, 277.18, 369.99], arp: [293.66, 369.99, 440.0, 554.37, 440.0, 369.99] }, // Dmaj7
      { pad: [123.47, 220.0, 293.66, 369.99], arp: [246.94, 293.66, 369.99, 440.0, 369.99, 329.63] }, // Bm7
      { pad: [196.0, 246.94, 293.66, 369.99], arp: [196.0, 293.66, 369.99, 493.88, 440.0, 369.99] }, // Gmaj7
      { pad: [110.0, 220.0, 293.66, 329.63], arp: [220.0, 293.66, 329.63, 440.0, 369.99, 329.63] }, // Asus4 -> A
      { pad: [146.83, 220.0, 329.63, 369.99], arp: [293.66, 329.63, 369.99, 587.33, 554.37, 440.0] }, // Dmaj9
      { pad: [185.0, 220.0, 277.18, 329.63], arp: [369.99, 440.0, 554.37, 659.25, 554.37, 440.0] }, // F#m7
      { pad: [196.0, 246.94, 329.63, 369.99], arp: [392.0, 493.88, 587.33, 493.88, 440.0, 369.99] }, // Gmaj7(13)
      { pad: [164.81, 246.94, 293.66, 329.63], arp: [329.63, 392.0, 493.88, 440.0, 369.99, 329.63] }, // Em7 -> A
      { pad: [146.83, 220.0, 293.66, 369.99], arp: [293.66, 369.99, 440.0, 587.33] }, // Final Dmaj resolve
    ]
    const bar = 4.8
    prog.forEach((b, i) => {
      const start = i * bar
      const isLast = i === prog.length - 1
      padChord(b.pad, start, isLast ? 6.8 : bar + 0.5, isLast ? 0.02 : 0.022)
      b.arp.forEach((n, j) => {
        const noteAt = start + j * (isLast ? 1.05 : 0.78)
        piano(n, noteAt, isLast && j === b.arp.length - 1 ? 5.2 : 2.8, isLast ? 0.055 : 0.06)
      })
    })
  }

  stopEndingMusic(fadeSec = 1.0) {
    this.endingStop?.(fadeSec)
  }

  get rain(): RainMode {
    return this.rainMode
  }
}

export const audio = new AudioManagerImpl()
// QA 模式（?qa）讓自動測試讀得到配樂狀態
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('qa')) (window as unknown as { __audio: unknown }).__audio = audio
