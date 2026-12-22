// 配樂播放器：照譜往前排 1.6 秒的音，持續排下去，所以循環沒有接縫可言。
// 同一首曲子換張力只動各層音量；換曲子才淡出淡入。可跑在 OfflineAudioContext 上，試聽檔就是同一份程式算的。
import { CREDITS_LEAD, LAYERS, PIECES } from './score'
import type { Cue, Layer, Note } from './score'
import { VOICE_SR, midiHz, renderVoice, rng } from './voices'
import type { Voice } from './voices'

const AHEAD = 1.6
const TICK_MS = 250
const FADE_OUT = 2.2
/** 換曲時新曲子晚一點進來，兩首不會同時響在正常音量 */
const GAP = 1.5

const PAN: Record<Layer, number> = { pad: 0, keys: -0.22, bass: 0, melody: 0.2, kit: 0.12, pulse: 0 }
const SEND: Record<Layer, number> = { pad: 0.35, keys: 0.3, bass: 0.04, melody: 0.45, kit: 0.12, pulse: 0.1 }
const GAIN: Record<Voice | 'pad', number> = { piano: 0.16, ep: 0.1, vibes: 0.12, bass: 0.2, pulse: 0.16, brush: 0.1, shaker: 0.09, ride: 0.07, hat: 0.07, tick: 0.08, pad: 0.016 }

interface Playing {
  cue: Cue
  level: number
  t0: number
  /** 下一個要排的小節（從 0 一直往上加，不歸零） */
  next: number
  dry: GainNode
  wet: GainNode
  layers: Record<Layer, GainNode>
}

export class MusicEngine {
  private ctx: BaseAudioContext
  private bus: GainNode
  private duckNode: GainNode
  private verb: ConvolverNode
  private voices = new Map<string, AudioBuffer>()
  private warm: [Voice, number][] = []
  private cur: Playing | null = null
  private want: { cue: Cue; level: number } | null = null
  private timer: number | null = null
  private pending: number | null = null
  private hidden = false
  private duckUntil = 0
  private duckDepth = 1

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.ctx = ctx
    this.bus = ctx.createGain()
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 38
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 6500
    lp.Q.value = 0.5
    this.duckNode = ctx.createGain()
    this.bus.connect(hp).connect(lp).connect(this.duckNode).connect(out)
    this.verb = ctx.createConvolver()
    this.verb.buffer = this.room()
    this.verb.connect(this.bus)
  }

  get cue(): Cue | null {
    return this.cur?.cue ?? null
  }
  get level(): number {
    return this.cur?.level ?? 0
  }

  /** 換曲或換張力；null＝淡出到安靜。同一首只動各層音量，不會重來。 */
  set(cue: Cue | null, level = 0) {
    this.want = cue ? { cue, level } : null
    if (this.pending !== null) {
      window.clearTimeout(this.pending)
      this.pending = null
    }
    if (this.hidden) return
    if (cue && this.cur?.cue === cue) return this.setLevel(level)
    if (cue === 'credits') return this.start(cue) // 要對分鏡，不能等
    const had = !!this.cur
    this.stopCurrent(FADE_OUT)
    if (!cue) return
    if (had)
      this.pending = window.setTimeout(() => {
        this.pending = null
        if (this.want) this.start(this.want.cue, this.want.level)
      }, GAP * 1000)
    else this.start(cue, level)
  }

  /** 立刻起一首（片尾配樂要對分鏡，不等前一首淡完） */
  start(cue: Cue, level = 0, at = this.ctx.currentTime + 0.12, fadeIn = cue === 'credits' ? 0.6 : 2.4) {
    this.stopCurrent(0.8)
    const p = PIECES[cue]
    const ctx = this.ctx
    const mk = (dest: AudioNode) => {
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(p.trim, at + fadeIn)
      g.connect(dest)
      return g
    }
    const dry = mk(this.bus)
    const wet = mk(this.verb)
    const layers = {} as Record<Layer, GainNode>
    for (const l of LAYERS) {
      const g = ctx.createGain()
      g.gain.value = p.levels[level]?.[l] ?? 0
      const pan = ctx.createStereoPanner()
      pan.pan.value = PAN[l]
      const send = ctx.createGain()
      send.gain.value = SEND[l]
      g.connect(pan).connect(dry)
      g.connect(send).connect(wet)
      layers[l] = g
    }
    this.cur = { cue, level, t0: cue === 'credits' ? at - CREDITS_LEAD : at, next: 0, dry, wet, layers }
    if (typeof window !== 'undefined' && 'state' in ctx && !(ctx instanceof OfflineAudioContext)) {
      this.queueWarm(cue)
      this.pump()
      if (this.timer === null) this.timer = window.setInterval(() => this.pump(), TICK_MS)
    }
  }

  private setLevel(level: number) {
    const c = this.cur
    if (!c || c.level === level) return
    c.level = level
    const t = this.ctx.currentTime
    for (const l of LAYERS) c.layers[l].gain.setTargetAtTime(PIECES[c.cue].levels[level]?.[l] ?? 0, t, 0.9)
  }

  /** 只給離線試聽檔用：在指定時間換張力 */
  levelAt(level: number, t: number) {
    const c = this.cur!
    for (const l of LAYERS) c.layers[l].gain.setTargetAtTime(PIECES[c.cue].levels[level]?.[l] ?? 0, t, 0.9)
  }

  stopCurrent(fade: number) {
    const c = this.cur
    if (!c) return
    this.cur = null
    const t = this.ctx.currentTime
    for (const g of [c.dry, c.wet]) {
      const v = g.gain.value
      g.gain.cancelScheduledValues(t)
      g.gain.setValueAtTime(v, t)
      g.gain.linearRampToValueAtTime(0, t + fade)
    }
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        for (const l of LAYERS) c.layers[l].disconnect()
        c.dry.disconnect()
        c.wet.disconnect()
      }, (fade + 0.3) * 1000)
    }
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
  }

  /** 音效響的時候讓開：從 start 起壓低 db，持續 dur 秒後慢慢回來。重疊時取較深、較晚的。 */
  duck(db: number, start: number, dur: number) {
    if (!this.cur) return
    const depth = Math.pow(10, db / 20)
    const active = start < this.duckUntil
    this.duckDepth = active ? Math.min(this.duckDepth, depth) : depth
    this.duckUntil = Math.max(active ? this.duckUntil : 0, start + dur)
    const g = this.duckNode.gain
    g.cancelScheduledValues(start)
    g.setTargetAtTime(this.duckDepth, start, 0.03)
    g.setTargetAtTime(1, this.duckUntil, 0.45)
  }

  /** 分頁切到背景：淡出並停止排音；回來時從同一首、同一段重新淡入。 */
  setHidden(h: boolean) {
    if (h === this.hidden) return
    this.hidden = h
    if (h) {
      if (this.pending !== null) window.clearTimeout(this.pending)
      this.pending = null
      if (this.cur?.cue === 'credits') return // 片尾跟著畫面走，不中斷
      this.stopCurrent(0.6)
    } else if (this.want && !this.cur) this.start(this.want.cue, this.want.level)
  }

  private pump() {
    if (!this.cur) return
    this.scheduleUntil(this.ctx.currentTime + AHEAD)
    // 趁空檔先把這首會用到的音算好，每次一個，不卡畫面
    const w = this.warm.pop()
    if (w) this.voice(w[0], w[1])
  }

  /** 把 until 以前的小節都排進去。已經過去的音直接略過，不會補播成一團。 */
  scheduleUntil(until: number) {
    const c = this.cur
    if (!c) return
    const p = PIECES[c.cue]
    const spb = 60 / p.bpm
    const len = p.beats * spb
    for (;;) {
      const t = c.t0 + c.next * len
      if (t >= until || (!p.loop && c.next >= p.bars)) return
      const i = c.next % p.bars
      const cycle = Math.floor(c.next / p.bars)
      const r = rng(i * 7919 + 13)
      for (const n of p.bar(i, cycle)) {
        // 人味：起音 ±6 毫秒、力度 ±7%（固定種子，每次一樣）
        const at = t + n.b * spb + (r() - 0.5) * 0.012
        const g = n.g * (1 + (r() - 0.5) * 0.14)
        this.play(n, at, g, (n.d ?? 0) * spb, c.layers[n.l])
      }
      c.next += 1
    }
  }

  private play(n: Note, at: number, g: number, dur: number, dest: AudioNode) {
    const ctx = this.ctx
    if (at < ctx.currentTime) {
      if (n.v !== 'pad' || at < ctx.currentTime - 1) return
      at = ctx.currentTime
    }
    if (n.v === 'pad') return this.pad(n.n, at, dur, g * GAIN.pad, dest)
    const src = ctx.createBufferSource()
    src.buffer = this.voice(n.v, n.n)
    const v = ctx.createGain()
    v.gain.value = g * GAIN[n.v]
    src.connect(v).connect(dest)
    src.start(at)
    src.onended = () => v.disconnect()
  }

  /** 暗弦樂：兩把微微失諧的鋸齒波過低通，慢起慢收 */
  private pad(midi: number, at: number, dur: number, g: number, dest: AudioNode) {
    const ctx = this.ctx
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 620
    lp.Q.value = 0.4
    const env = ctx.createGain()
    const a = Math.min(1.4, dur * 0.4)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(g, at + a)
    env.gain.setValueAtTime(g, at + dur - 0.2)
    env.gain.linearRampToValueAtTime(0, at + dur + 1.1)
    lp.connect(env).connect(dest)
    for (const c of [-4, 4]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = midiHz(midi)
      o.detune.value = c
      o.connect(lp)
      o.start(at)
      o.stop(at + dur + 1.15)
      if (c > 0) o.onended = () => env.disconnect()
    }
  }

  private voice(v: Voice, midi: number): AudioBuffer {
    const key = `${v}${midi}`
    let b = this.voices.get(key)
    if (!b) {
      const d = renderVoice(v, midi)
      b = this.ctx.createBuffer(1, d.length, VOICE_SR)
      b.getChannelData(0).set(d)
      this.voices.set(key, b)
    }
    return b
  }

  private queueWarm(cue: Cue) {
    const seen = new Set<string>()
    this.warm = []
    const p = PIECES[cue]
    for (let i = 0; i < p.bars; i++)
      for (const n of p.bar(i, 0)) {
        const k = `${n.v}${n.n}`
        if (n.v === 'pad' || seen.has(k) || this.voices.has(k)) continue
        seen.add(k)
        this.warm.push([n.v, n.n])
      }
    this.warm.reverse()
  }

  /** 房間殘響：2.4 秒指數衰減的雜訊，越後面越暗；左右各自一份 */
  private room(): AudioBuffer {
    const sr = this.ctx.sampleRate
    const len = Math.floor(sr * 2.4)
    const b = this.ctx.createBuffer(2, len, sr)
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch)
      const r = rng(900 + ch)
      let y = 0
      for (let i = 0; i < len; i++) {
        const x = i / len
        const k = 0.35 * (1 - x) + 0.05
        y += k * (r() * 2 - 1 - y)
        d[i] = y * Math.pow(10, -3 * x) * Math.min(1, i / (sr * 0.012))
      }
    }
    return b
  }
}
