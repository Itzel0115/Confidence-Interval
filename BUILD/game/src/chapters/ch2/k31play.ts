// 3.1 的台詞播放：段落先排進存檔裡的「待播」，再一句一句播；每句開口前記下行號。
// 讀檔回來只從當句接著播（不從段落開頭重講），聽完的段落不會再播第二次。
import type { Seq } from '../../engine'
import type { useEngine } from '../../engine'
import { BEATS, MUTED } from './k31'
import type { Beat, Cue, K31State } from './k31'

type Eng = ReturnType<typeof useEngine>

export function patchK31(eng: Eng, p: Partial<K31State> | ((k: K31State) => Partial<K31State>)) {
  eng.patch((g) => ({ ch2: { ...g.ch2, k31: { ...g.ch2.k31, ...(typeof p === 'function' ? p(g.ch2.k31) : p) } } }))
}
export const k31Of = (eng: Eng) => eng.gsRef.current.ch2.k31
export const heard = (eng: Eng, key: string) => k31Of(eng).heard.includes(key)

/** 選項說出口的段落（第一句就是玩家選的那句）：選了就從第二句播，第一句只進紀錄 */
const SAID_FIRST: Beat[] = ['buy', 'errors', 'proof', 'yes', 'hair', 'exercise', 'withdraw', 'doubt', 'doubtLater', 'another']

export interface PlayHooks {
  /** 某一句開口之前（可以等動畫、壓自動播放）；id＝這一句的台詞編號，停播的句子不會叫到 */
  before?: (beat: Beat, index: number, id: string) => Promise<void> | void
  /** 某一句說完之後 */
  after?: (beat: Beat, index: number, id: string) => Promise<void> | void
}

/** 排進待播的欄位（和別的進度一起寫進同一次存檔用）：聽過或已在排的不重複 */
export function enqueue(eng: Eng, k: K31State, cues: Cue[]): Partial<K31State> {
  const fresh = cues.filter((c, i) => !k.heard.includes(c.key) && !k.queue.some((q) => q.key === c.key) && cues.findIndex((d) => d.key === c.key) === i)
  if (!fresh.length) return {}
  const startSaid = !k.queue.length && SAID_FIRST.includes(fresh[0].beat)
  if (startSaid) eng.logLine(BEATS[fresh[0].beat][0])
  return { queue: [...k.queue, ...fresh], line: k.queue.length ? k.line : startSaid ? 1 : 0 }
}

/** 把段落排進待播，然後播到待播清空 */
export async function play(s: Seq, eng: Eng, cues: Cue[], hooks?: PlayHooks) {
  patchK31(eng, (k) => enqueue(eng, k, cues))
  await drain(s, eng, hooks)
}

/** 播完待播（讀檔接續時直接呼叫） */
export async function drain(s: Seq, eng: Eng, hooks?: PlayHooks) {
  for (;;) {
    const k = k31Of(eng)
    const head = k.queue[0]
    if (!head) return
    const ids = BEATS[head.beat]
    for (let i = k.line; i < ids.length; i++) {
      // 停播的句子：不開口、不進字幕與紀錄；整段都停播也照樣出隊、記成聽過
      if (MUTED.has(ids[i])) continue
      patchK31(eng, { line: i })
      await hooks?.before?.(head.beat, i, ids[i])
      await s.say(ids[i])
      await hooks?.after?.(head.beat, i, ids[i])
    }
    patchK31(eng, (x) => {
      const queue = x.queue.slice(1)
      const next = queue[0]
      const said = next && SAID_FIRST.includes(next.beat)
      if (said) eng.logLine(BEATS[next.beat][0])
      return { queue, line: said ? 1 : 0, heard: x.heard.includes(head.key) ? x.heard : [...x.heard, head.key] }
    })
  }
}

/** 一段（鍵即段名，只播一次） */
export const once = (beat: Beat, key: string = beat): Cue => ({ key, beat })
