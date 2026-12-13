// Web Audio API AudioManager（BUILD_SPEC §5.1）
// - VO：只載入 media_manifest.json 列出的 ./audio/vo/<id>.(wav|mp3)；不存在 → 回傳 null，呼叫端改用字幕計時。
// - 濾鏡：radio 300–3200Hz + 壓縮 + 粉紅底噪 -32dB + 25ms squelch；pa 400–2800Hz + 0.08s 迴響；phone 350–3000Hz；room 直通。
// - 程序化雨聲（粉紅雜訊低通 + LFO）、籌碼落地、電梯叮、電車、車門、撬開籌碼牌、電話鈴、腳步。
import type { AudioFx, ScriptLine } from '../data/types'

export type RainMode = 'off' | 'indoor' | 'platform' | 'title' | 'street'

export interface VoHandle {
  ended: Promise<void>
  stop: () => void
}

const dbToGain = (db: number) => Math.pow(10, db / 20)

class AudioManagerImpl {
  ctx: AudioContext | null = null
  private master!: GainNode
  private voBus!: GainNode
  private sfxBus!: GainNode
  private ambBus!: GainNode
  private rainGain!: GainNode
  private rainFilter!: BiquadFilterNode
  private pinkBuf: AudioBuffer | null = null
  private available = new Set<string>()
  private bufferCache = new Map<string, Promise<AudioBuffer | null>>()
  private currentVo: VoHandle | null = null
  private bedStop: (() => void) | null = null
  muted = false
  volume = 0.8
  private rainMode: RainMode = 'off'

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
      this.voBus.connect(this.master)
      this.sfxBus.connect(this.master)
      this.ambBus.connect(this.master)
      this.pinkBuf = this.makePink(4)
      this.buildRain()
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
    this.rainFilter = ctx.createBiquadFilter()
    this.rainFilter.type = 'lowpass'
    this.rainFilter.frequency.value = 900
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 120
    this.rainGain = ctx.createGain()
    this.rainGain.gain.value = 0
    // 緩慢 LFO 調變雨勢
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.13
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.015
    lfo.connect(lfoGain).connect(this.rainGain.gain)
    src.connect(hp).connect(this.rainFilter).connect(this.rainGain).connect(this.ambBus)
    src.start()
    lfo.start()
  }

  setRain(mode: RainMode) {
    this.rainMode = mode
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const cfg: Record<RainMode, [number, number]> = {
      off: [0, 900],
      indoor: [0.07, 700],
      platform: [0.1, 2400],
      title: [0.13, 1700],
      street: [0.12, 3200],
    }
    const [g, f] = cfg[mode]
    this.rainGain.gain.setTargetAtTime(g, t, 0.6)
    this.rainFilter.frequency.setTargetAtTime(f, t, 0.6)
  }

  /** 暫時壓低雨聲（籌碼落地留白節拍）。 */
  duckRain(db: number, ms: number) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.ambBus.gain.cancelScheduledValues(t)
    this.ambBus.gain.setTargetAtTime(dbToGain(db), t, 0.05)
    this.ambBus.gain.setTargetAtTime(1, t + ms / 1000, 0.4)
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

  get rain(): RainMode {
    return this.rainMode
  }
}

export const audio = new AudioManagerImpl()
