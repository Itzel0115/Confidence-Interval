// 3.1 接到 3.0 第一段的出口（情報牆、2304 室）：由 HarbourBoard／Ch2Office 呼叫，台詞與存檔都走 k31play。
// 新局：B040 之後在牆邊接 hotel → hold → question →（初判）→ buy／errors／proof → request → leave，接著才寫 desk.done。
// 3.0 舊存檔（已播 B041、desk 已 done、沒有初判）：在原地 resume → question → … → request；尚未入座才播 leave。
// 路上可找米洛（sandwich）與處長（askBoss），各一次，不擋椅子。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { Seq } from '../../engine'
import { useEngine } from '../../engine'
import { DeckSheet } from './KestrelDeck'
import { SAID } from './k31'
import './k31.css'
import type { Verdict } from './k31'
import { heard, k31Of, once, patchK31, play } from './k31play'

type Eng = ReturnType<typeof useEngine>

/** 選項上方不重印處長那句（K015），只標誰在等 */
export const VERDICT_PROMPT = '處長在等妳回答'

/** 處長的問題與玩家的初判（問完可以拿起簡報看第五頁；關掉仍停在這三個回答） */
async function question(s: Seq, eng: Eng) {
  await play(s, eng, [once('question')])
  if (!k31Of(eng).verdict) {
    const v = (await s.ask(
      (['buy', 'errors', 'proof'] as Verdict[]).map((id) => ({ id, label: `「${SAID[id]}」` })),
      VERDICT_PROMPT,
    )) as Verdict
    patchK31(eng, { verdict: v })
  }
  await play(s, eng, [once(k31Of(eng).verdict!, 'verdict'), once('request')])
}

/** 新局：情報牆上 B040 之後呼叫；回來之後再寫 desk.beat = 'done' */
export async function k31AtWall(s: Seq, eng: Eng) {
  // 通話裡沒播過 B013（快線）：K005 的蒸氣聲不說「又」
  const steamed = eng.gsRef.current.ch2.desk.said.includes('steam')
  await play(s, eng, [once(steamed ? 'hotel' : 'hotelDry', 'hotel'), once('hold')])
  await question(s, eng)
  await play(s, eng, [once('leave')])
}

/** 3.0 舊存檔：desk 已 done、還沒有初判。seated＝已在工作站（不播 leave，不重走） */
export async function k31Resume(s: Seq, eng: Eng, seated: boolean) {
  await play(s, eng, [once('resume')])
  await question(s, eng)
  if (!seated) await play(s, eng, [once('leave')])
}

/** 這一段還沒做完初判（入座前不能跳過；椅子由呼叫端擋） */
export const k31NeedsVerdict = (eng: Eng) => !k31Of(eng).verdict || !heard(eng, 'request')

/** 路上的兩段閒話：完成初判、尚未坐下時各一次；沒得說回 false */
export function k31CanTalk(eng: Eng, who: 'milo' | 'rainer') {
  const k = k31Of(eng)
  if (!k.verdict || !heard(eng, 'request')) return false
  return who === 'milo' ? !k.extras.sandwich : !k.extras.askBoss
}
export async function k31Talk(s: Seq, eng: Eng, who: 'milo' | 'rainer') {
  if (!k31CanTalk(eng, who)) return
  patchK31(eng, (k) => ({ extras: { ...k.extras, [who === 'milo' ? 'sandwich' : 'askBoss']: true } }))
  await play(s, eng, [once(who === 'milo' ? 'sandwich' : 'askBoss')])
}

// ---------------------------------------------------------------- 第五頁（初判時可以拿起來看；排印見 KestrelDeck）
/** 1280×720 舞台裡的「拿起簡報看第五頁」：按鈕＋近讀；打開時暫停自動字幕。只在初判選項出現時顯示按鈕。 */
export function K31Page5({ always = false }: { always?: boolean }) {
  const eng = useEngine()
  const [open, setOpen] = useState(false)
  const show = always || eng.choice?.prompt === VERDICT_PROMPT
  useEffect(() => {
    if (!open) return
    eng.holdAuto(true)
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', h)
    return () => {
      eng.holdAuto(false)
      window.removeEventListener('keydown', h)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  useEffect(() => {
    if (!show) setOpen(false)
  }, [show])
  if (!show) return null
  return (
    <>
      <button className="k31-p5-btn" onClick={() => setOpen((o) => !o)} data-testid="k31-p5-toggle">
        {open ? '收起簡報' : '拿起簡報看第五頁'}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="f-near" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} data-testid="k31-p5-near">
            <div className="f-p5" onClick={(e) => e.stopPropagation()}>
              <DeckSheet ids="k31" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
