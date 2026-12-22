// 配樂音色：全部用算式產生單音波形（加法合成／FM／雜訊），沒有任何取樣或外部音檔。
// 每個音高只算一次，存成單聲道緩衝；24 kHz 對這套暗調音色已足夠，計算量與記憶體減半。
export const VOICE_SR = 24000

export type Voice = 'piano' | 'ep' | 'vibes' | 'bass' | 'pulse' | 'brush' | 'shaker' | 'ride' | 'hat' | 'tick'

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

/** 固定種子的亂數：每次算出來的雜訊與人味誤差都一樣，試聽檔才會等於遊戲裡聽到的。 */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 疊一個衰減正弦（遞迴旋轉，不逐點呼叫 Math.sin）。t60 = 掉 60 dB 的秒數。 */
function partial(out: Float32Array, hz: number, amp: number, t60: number, attack: number, phase = 0) {
  if (hz >= VOICE_SR * 0.46 || amp < 1e-5) return
  const w = (2 * Math.PI * hz) / VOICE_SR
  const k = Math.pow(10, -3 / (t60 * VOICE_SR))
  const cr = Math.cos(w) * k
  const ci = Math.sin(w) * k
  let re = Math.cos(phase) * amp
  let im = Math.sin(phase) * amp
  const na = Math.max(1, Math.floor(attack * VOICE_SR))
  for (let i = 0; i < out.length; i++) {
    out[i] += i < na ? im * (0.5 - 0.5 * Math.cos((Math.PI * i) / na)) : im
    const r = re * cr - im * ci
    im = re * ci + im * cr
    re = r
  }
}

function noise(len: number, seed: number) {
  const r = rng(seed)
  const o = new Float32Array(len)
  for (let i = 0; i < len; i++) o[i] = r() * 2 - 1
  return o
}

/** 雙二階帶通（RBJ，峰值 0 dB） */
function bandpass(x: Float32Array, hz: number, q: number) {
  const w = (2 * Math.PI * hz) / VOICE_SR
  const a = Math.sin(w) / (2 * q)
  const a0 = 1 + a
  const b0 = a / a0
  const a1 = (-2 * Math.cos(w)) / a0
  const a2 = (1 - a) / a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] - b0 * x2 - a1 * y1 - a2 * y2
    x2 = x1
    x1 = x[i]
    y2 = y1
    y1 = y
    x[i] = y
  }
  return x
}

/** 尾端淡出到 0，並把整段平均值扣掉，避免結尾喀聲與直流偏移。 */
function finish(x: Float32Array, peak: number) {
  const nf = Math.min(x.length, Math.floor(0.08 * VOICE_SR))
  for (let i = 0; i < nf; i++) x[x.length - 1 - i] *= i / nf
  let p = 1e-9
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]))
  for (let i = 0; i < x.length; i++) x[i] *= peak / p
  return x
}

const buf = (sec: number) => new Float32Array(Math.floor(sec * VOICE_SR))

/** 算一個音。無音高的打擊聲忽略 midi。 */
export function renderVoice(v: Voice, midi: number): Float32Array {
  const f = midiHz(midi)
  switch (v) {
    case 'piano': {
      // 毛氈鋼琴：八個略為拉寬的泛音、兩條差一點點的弦、悶掉的槌聲
      const t60 = 5.2 * Math.pow(220 / f, 0.45)
      const o = buf(Math.min(4.6, t60 * 0.95))
      for (let n = 1; n <= 8; n++) {
        const fn = n * f * Math.sqrt(1 + 0.0004 * n * n)
        const a = Math.pow(n, -1.35) * Math.exp(-fn / 2300)
        const d = t60 / (1 + 0.4 * (n - 1))
        partial(o, fn * 1.0003, a * 0.6, d, 0.007)
        partial(o, fn * 0.9997, a * 0.4, d * 1.25, 0.009, 0.7 * n)
      }
      const h = bandpass(noise(Math.floor(0.05 * VOICE_SR), midi * 31 + 7), 420, 0.8)
      for (let i = 0; i < h.length; i++) o[i] += h[i] * 0.12 * Math.sin((Math.PI * i) / h.length)
      return finish(o, 0.8)
    }
    case 'ep': {
      // 電鋼琴：1:1 FM，調變量隨時間變小；開頭一點音叉聲
      const o = buf(3.4)
      const w = (2 * Math.PI * f) / VOICE_SR
      const kc = Math.pow(10, -3 / (3.6 * Math.pow(220 / f, 0.3) * VOICE_SR))
      const km = Math.pow(10, -3 / (1.7 * VOICE_SR))
      let env = 1
      let idx = 0.95
      const na = Math.floor(0.012 * VOICE_SR)
      for (let i = 0; i < o.length; i++) {
        const a = i < na ? 0.5 - 0.5 * Math.cos((Math.PI * i) / na) : 1
        o[i] = a * env * Math.sin(w * i + idx * Math.sin(w * i + 0.4))
        env *= kc
        idx *= km
      }
      partial(o, Math.min(f * 7, 3200), 0.035, 0.35, 0.002)
      return finish(o, 0.8)
    }
    case 'vibes': {
      // 鐵琴：基音＋第四、第十泛音，馬達顫音
      const o = buf(3.8)
      partial(o, f, 1, 4.2 * Math.pow(440 / f, 0.4), 0.004)
      partial(o, f * 3.98, 0.2, 1.1, 0.002)
      partial(o, f * 9.6, 0.025, 0.25, 0.001)
      for (let i = 0; i < o.length; i++) o[i] *= 1 - 0.16 * (0.5 - 0.5 * Math.cos((2 * Math.PI * 4.4 * i) / VOICE_SR))
      return finish(o, 0.8)
    }
    case 'bass': {
      // 低音提琴撥弦：撥在弦長三成處，高泛音先掉
      const o = buf(2.4)
      for (let n = 1; n <= 12; n++) {
        const a = (Math.abs(Math.sin(n * Math.PI * 0.29)) / n) * Math.exp((-n * f) / 850)
        partial(o, n * f * Math.sqrt(1 + 0.0002 * n * n), a, 2.4 / (1 + 0.45 * (n - 1)), 0.008, n % 2 ? 0 : Math.PI)
      }
      const h = bandpass(noise(Math.floor(0.03 * VOICE_SR), midi * 17 + 3), 900, 0.9)
      for (let i = 0; i < h.length; i++) o[i] += h[i] * 0.18 * Math.sin((Math.PI * i) / h.length)
      return finish(o, 0.85)
    }
    case 'pulse': {
      // 悶住的低音弦：短、有音高，當作追逐時的心跳
      const o = buf(0.42)
      for (let n = 1; n <= 7; n++) partial(o, n * f, (1 / n) * Math.exp((-n * f) / 520), 0.5 / (1 + 0.3 * (n - 1)), 0.006)
      return finish(o, 0.8)
    }
    case 'brush': {
      const o = bandpass(noise(Math.floor(0.34 * VOICE_SR), 101), 2600, 0.6)
      for (let i = 0; i < o.length; i++) {
        const x = i / o.length
        o[i] *= Math.pow(Math.sin(Math.PI * Math.pow(x, 0.45)), 2)
      }
      return finish(o, 0.6)
    }
    case 'shaker': {
      const o = bandpass(noise(Math.floor(0.09 * VOICE_SR), 211), 4600, 1.1)
      for (let i = 0; i < o.length; i++) o[i] *= Math.pow(Math.sin((Math.PI * i) / o.length), 2)
      return finish(o, 0.5)
    }
    case 'ride': {
      const o = buf(1.1)
      const r = rng(331)
      for (let k = 0; k < 16; k++) partial(o, 2300 + r() * 5200, 0.25 + r() * 0.4, 0.5 + r() * 0.9, 0.002, r() * 6.28)
      const h = bandpass(noise(Math.floor(0.03 * VOICE_SR), 337), 3800, 0.8)
      for (let i = 0; i < h.length; i++) o[i] += h[i] * 2.2 * (1 - i / h.length)
      return finish(o, 0.5)
    }
    case 'hat': {
      const o = bandpass(noise(Math.floor(0.055 * VOICE_SR), 401), 5200, 0.9)
      for (let i = 0; i < o.length; i++) o[i] *= Math.sin(Math.PI * Math.pow(i / o.length, 0.35)) ** 2
      return finish(o, 0.5)
    }
    case 'tick': {
      // 掛鐘／放映機的輕敲
      const o = buf(0.07)
      partial(o, 1180, 1, 0.05, 0.001)
      partial(o, 2630, 0.35, 0.03, 0.001)
      return finish(o, 0.5)
    }
  }
}
