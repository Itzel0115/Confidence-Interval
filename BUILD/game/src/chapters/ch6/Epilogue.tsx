// 場七　01:40 到七天後：停用令（賴納、芬克半身立繪）→ 02:14 灰鷗帳戶的新留言（看有沒有擲骰換一組）
// → 七天後 11/29 08:30：A145 電梯、A146 第一次見面、A147 燙平的報紙、A162 晨光 2304 室（提奧多出院、兩人見面）、A163 晨光兩把椅子
// → 電話響了（真實電話鈴），玩家按接聽 → 全 UI 消失 → 電影式片尾蒙太奇（A163→A164→A165→A166→A167→A168）→ 正式片名 Logo → 製作名單。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { useEngine, useSequence } from '../../engine'
import { NoirTitleLogo } from '../../phases/Cards'
import { Ch6BustStage } from './Ch6BustStage'
import type { BustSlot } from './Ch6BustStage'
import type { Ch6FlagsIn } from './flags'
import { assetUrl } from './Plates'
import type { Run } from './run'

type Scene =
  | 'office'
  | 'popup'
  | 'week'
  | 'elevator'
  | 'first'
  | 'paper'
  | 'room'
  | 'chairs'
  | 'end_chairs'
  | 'end_window'
  | 'end_platform'
  | 'end_newsstand'
  | 'end_berth'
  | 'end_hoven'
  | 'title'
  | 'credits_roll'

const ENDING_SCENES: Scene[] = ['end_chairs', 'end_window', 'end_platform', 'end_newsstand', 'end_berth', 'end_hoven', 'title', 'credits_roll']

const REPLY_MAX = 20
const POPUP_WAIT_MS = 20000
const OFFICE_BG = 'assets/office/bg_office_room_clean.webp'
const SHIP_NIGHT_BG = 'assets/illustrations/il_sp2_01_meridian_ship.webp'
const FOLDER_TEX = 'assets/ch6/ch6_die_texture_A160.webp'
const EP = {
  elevator: 'assets/ch6/ep_oscar_elevator_A145.webp',
  first: 'assets/ch6/ep_oscar_first_look_A146.webp',
  paper: 'assets/ch6/ep_ironed_paper_push_A147.webp',
  roomMorning: 'assets/ch6/ep_room_morning_A162.webp',
  chairsMorning: 'assets/ch6/ep_two_chairs_A163.webp',
  window: 'assets/ch6/ep_window_A164.webp',
  platform: 'assets/ch6/ep_platform_A165.webp',
  newsstand: 'assets/ch6/ep_newsstand_A166.webp',
  berth: 'assets/ch6/ep_berth_A167.webp',
  hoven: 'assets/ch6/ep_hoven_A168.webp',
}
const PRELOAD_SRCS = [SHIP_NIGHT_BG, EP.roomMorning, EP.chairsMorning, EP.window, EP.platform, EP.newsstand, EP.berth, EP.hoven]

/** F13：ep_oscar_first_look_A146（1672×941）酒紅領帶輪廓，選深藍領帶時用 color 混合改色 */
const A146_TIE_POINTS = '948,614 992,616 998,634 990,666 982,682 992,704 998,738 994,772 976,818 956,856 942,868 924,800 922,756 936,712 948,682 946,654 940,628'

/** 02:14 留言：擲了骰的玩家問骰子，沒擲的問補給門 */
export function sabineMessage(rolled: boolean) {
  return rolled ? { msg: '我算得出他每一個習慣，最後那個門，是你們用骰子決定的吧？', reply: '是，二十面的骰子。' } : { msg: '補給門，是他自己選的吧？', reply: '是他的老習慣。' }
}
/** 結算卡上顯示玩家實際送出的那一句 */
export function sentReply(run: Pick<Run, 'sabineReply' | 'customReply' | 'rolledDie'>): string {
  if (run.sabineReply === 'SILENT') return '沒有回。'
  if (run.customReply) return run.customReply
  return sabineMessage(run.rolledDie).reply
}

export function closingLines(_run?: Run): string[] {
  return ['港區周邊的 39 名情報員，於 12 月 7 日前完成輪調。', '灰鷗商旅於 12 月 3 日承認系統遭人入侵。', '子午線號於 11 月 22 日深夜駛出防波堤，此後未再返回這座港口。']
}

/** 把第三則後記依逗號分成兩個節拍（若資料來源格式不同則原樣單拍顯示） */
function splitBerthLine(line: string): [string, string | null] {
  const idx = line.indexOf('，')
  if (idx < 0 || idx === line.length - 1) return [line, null]
  return [line.slice(0, idx + 1), line.slice(idx + 1)]
}

export function Ch6Epilogue({
  f,
  run,
  setRun,
  onDone,
  creditsOnly = false,
}: {
  f: Ch6FlagsIn
  run: Run
  setRun: (p: Partial<Run>) => void
  onDone: () => void
  /** 從總結算點「重看片尾」進入：直接從 A163 靜止畫面重播完整電影式片尾與製作名單 */
  creditsOnly?: boolean
}) {
  const eng = useEngine()
  const reduce = !!useReducedMotion()
  const [scene, setScene] = useState<Scene>(creditsOnly ? 'end_chairs' : 'office')
  const [reply, setReply] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [popupGone, setPopupGone] = useState(false)
  const [weekReady, setWeekReady] = useState(false)
  const [ringing, setRinging] = useState(false)
  const [officeRight, setOfficeRight] = useState<'rainer' | 'fink'>('rainer')
  const [doc30Visible, setDoc30Visible] = useState(false)
  const [roomBusts, setRoomBusts] = useState(false)
  const [roomLeft, setRoomLeft] = useState<'teodor' | 'ada'>('teodor')
  const [adaSmile, setAdaSmile] = useState(false)
  // 片尾內部分拍狀態：控制文字延遲淡入與 A167 兩行節拍
  const [endingSub, setEndingSub] = useState<0 | 1 | 2>(0)
  const [skipHover, setSkipHover] = useState(false)
  const skipHideTimer = useRef<number | null>(null)
  const answer = useRef<((v: { kind: 'WEIGHTED' | 'CUSTOM' | 'SILENT'; text: string }) => void) | null>(null)
  const weekSkip = useRef<(() => void) | null>(null)
  const pickup = useRef<(() => void) | null>(null)
  const runRef = useRef(run)
  runRef.current = run
  const lines = closingLines(run)
  const [berthLine1, berthLine2] = splitBerthLine(lines[2] ?? '')
  const m = sabineMessage(run.rolledDie)

  // 背景預載全部 7 張晨光與片尾大圖，確保轉場零白屏、零閃爍
  useEffect(() => {
    for (const src of PRELOAD_SRCS) {
      const img = new Image()
      img.src = assetUrl(src)
    }
    return () => {
      audio.stopEndingMusic(0.35)
      if (skipHideTimer.current) window.clearTimeout(skipHideTimer.current)
    }
  }, [])

  // 01:40 右側半身跟著說話者切換（賴納／芬克；艾達說話時維持前一位）
  const sp = eng.line?.speaker ?? null
  useEffect(() => {
    if (sp === 'FINK') setOfficeRight('fink')
    else if (sp === 'RAINER') setOfficeRight('rainer')
  }, [sp])

  const finishEnding = () => {
    audio.stopEndingMusic(0.45)
    onDone()
  }

  useSequence(
    async (s) => {
      const pace = (ms: number) => (reduce ? Math.min(ms, 900) : ms)
      if (!creditsOnly) {
        audio.setRain('indoor')
        audio.setMusic(['duty', 0])
        await s.wait(500)
        await s.say('CH6_036', 'CH6_036A', 'CH6_037', 'CH6_037C', 'CH6_037D', 'CH6_037A', 'CH6_037E')
        setDoc30Visible(true)
        await s.say('CH6_037F', 'CH6_037B')
        // 02:14
        setScene('popup')
        audio.setRain('off')
        audio.setMusic(null)
        await s.wait(1800)
        audio.uiTick()
        const res = await s.until(
          new Promise<{ kind: 'WEIGHTED' | 'CUSTOM' | 'SILENT'; text: string }>((ok) => {
            answer.current = ok
            window.setTimeout(() => answer.current?.({ kind: 'SILENT', text: '' }), POPUP_WAIT_MS + 1600)
          }),
        )
        answer.current = null
        setRun({ sabineReply: res.kind, customReply: res.text })
        if (res.kind !== 'SILENT') {
          setReply(res.text)
          audio.uiTick()
        }
        await s.wait(3000)
        setPopupGone(true)
        await s.wait(1400)
        // 七天後 11/29 08:30：晴朗冬日早晨，完全關掉雨聲與雨夜濾鏡；獨立時間跳轉標題卡（3.2 秒，淡入 1.2 秒後可點擊或按 Space 推進）
        audio.setRain('off')
        audio.sceneSwell()
        setWeekReady(false)
        setScene('week')
        await s.until(
          new Promise<void>((res) => {
            const tReady = window.setTimeout(() => setWeekReady(true), reduce ? 300 : 1200)
            const tDone = window.setTimeout(() => {
              weekSkip.current = null
              res()
            }, reduce ? 1500 : 3200)
            weekSkip.current = () => {
              window.clearTimeout(tReady)
              window.clearTimeout(tDone)
              weekSkip.current = null
              res()
            }
          }),
        )
        setWeekReady(false)
        setScene('elevator')
        audio.setMusic(['dawn', 0])
        await s.wait(2600)
        setScene('first')
        audio.footstep(true)
        await s.say('CH6_038', 'CH6_038A', 'CH6_038C', 'CH6_038D')
        setScene('paper')
        await s.say('CH6_038B')
        // A162 晨光 2304 室：先留 1.6 秒純晨光空鏡，再讓人物進場
        setRoomBusts(false)
        setScene('room')
        setRoomLeft('teodor')
        await s.wait(reduce ? 250 : 1650)
        setRoomBusts(true)
        audio.footstep(true)
        await s.say('CH6_039', 'CH6_039A', f.tie === 'NAVY' ? 'CH6_040_NAVY' : f.tie === 'CRIMSON' ? 'CH6_040_CRIMSON' : 'CH6_040_SELF', 'CH6_039B')
        // F11：039B 之後提奧多往左退場，艾達從左邊進來
        setRoomLeft('ada')
        setAdaSmile(false)
        await s.wait(450)
        await s.say('CH6_041', 'CH6_042')
        await s.say('CH6_043', 'CH6_043A', 'CH6_044')
        setAdaSmile(true)
        await s.say('CH6_044A')
        // 立繪淡出，像素對齊切換至 A163 晨光並肩而坐
        setRoomBusts(false)
        await s.wait(reduce ? 120 : 420)
        setScene('chairs')
        audio.paperRustle()
        await s.wait(reduce ? 180 : 650)
        await s.say('CH6_044B')
        // 靜靜留白約兩秒，接著辦公室電話響起
        audio.setMusic(null)
        await s.wait(reduce ? 280 : 1900)
        setRinging(true)
        audio.phoneRing()
        await s.until(new Promise<void>((ok) => (pickup.current = ok)))
        pickup.current = null
        setRinging(false)
        await s.say('CH6_044C')
      }

      // ---------------- 電影式片尾蒙太奇（~48 秒） ----------------
      audio.setRain('off')
      // 0–2.5s：A163 移除全部 UI，純畫面停留並緩慢推向中央拱窗
      setEndingSub(0)
      setScene('end_chairs')
      await s.wait(pace(1100))
      audio.startEndingMusic()
      await s.wait(pace(1400))

      // 2.5–7.5s：A164 窗外的霍芬（無字幕）
      setScene('end_window')
      await s.wait(pace(1200))
      audio.tramBellDistant()
      await s.wait(pace(3800))

      // 7.5–14.5s：A165 冬日月台（1.5s 空鏡後淡入第一則後記）
      setEndingSub(0)
      setScene('end_platform')
      audio.trainDistant()
      await s.wait(pace(1500))
      setEndingSub(1)
      await s.wait(pace(5500))

      // 14.5–21.5s：A166 街角報攤（1.5s 空鏡後淡入第二則後記）
      setEndingSub(0)
      setScene('end_newsstand')
      await s.wait(pace(900))
      audio.paperRustle()
      await s.wait(pace(600))
      setEndingSub(1)
      await s.wait(pace(5500))

      // 21.5–30.5s：A167 晴朗空泊位（第三則後記分兩拍顯示）
      setEndingSub(0)
      setScene('end_berth')
      await s.wait(pace(1300))
      setEndingSub(1)
      await s.wait(pace(2900))
      setEndingSub(2)
      await s.wait(pace(4800))

      // 30.5–38.5s：A168 晴朗霍芬港區全景（無字幕純景，緩慢拉遠）
      setEndingSub(0)
      setScene('end_hoven')
      await s.wait(pace(8000))

      // 38.5–45.5s：淡入深墨藍 → 正式遊戲 Logo（NoirTitleLogo）
      setEndingSub(0)
      setScene('title')
      await s.wait(pace(600))
      setEndingSub(1)
      await s.wait(pace(5800))

      // 45.5–51s：極簡製作名單（蕭意臻）
      setEndingSub(0)
      setScene('credits_roll')
      await s.wait(pace(400))
      setEndingSub(1)
      await s.wait(pace(5000))

      audio.stopEndingMusic(1.4)
      await s.wait(reduce ? 120 : 600)
      onDone()
    },
    [creditsOnly],
  )

  // 電話響的時候：真實電話鈴每 2.6 秒一次；Enter／空白鍵也能接
  useEffect(() => {
    if (!ringing) return
    const iv = window.setInterval(() => audio.phoneRing(), 2600)
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        e.stopPropagation()
        pickup.current?.()
      }
    }
    window.addEventListener('keydown', h, true)
    return () => {
      window.clearInterval(iv)
      window.removeEventListener('keydown', h, true)
    }
  }, [ringing])

  // 七天後標題卡：淡入 1.2 秒後按 Space／Enter 可推進
  useEffect(() => {
    if (scene !== 'week' || !weekReady) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        e.stopPropagation()
        weekSkip.current?.()
      }
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [scene, weekReady])

  const isEnding = ENDING_SCENES.includes(scene)
  const revealSkip = () => {
    if (!isEnding) return
    setSkipHover(true)
    if (skipHideTimer.current) window.clearTimeout(skipHideTimer.current)
    skipHideTimer.current = window.setTimeout(() => setSkipHover(false), 2600)
  }

  const send = (kind: 'WEIGHTED' | 'CUSTOM' | 'SILENT', text: string) => answer.current?.({ kind, text })
  const clickAdvance = () => {
    if (scene === 'week') {
      if (weekReady) weekSkip.current?.()
      return
    }
    if (isEnding) {
      revealSkip()
      return
    }
    if (ringing) return
    if (eng.speaking || eng.awaiting) eng.skipLine()
  }

  const morning = scene === 'elevator' || scene === 'first' || scene === 'paper' || scene === 'room' || scene === 'chairs'
  const full = (src: string, key: string, zoom = 0.04) => (
    <motion.div key={key} className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 1 }}>
      <motion.img src={assetUrl(src)} alt="" className="absolute inset-0 h-full w-full object-cover" initial={{ scale: 1 }} animate={{ scale: reduce ? 1 : 1 + zoom }} transition={{ duration: 14, ease: 'linear' }} draggable={false} />
    </motion.div>
  )

  const officeLeftSlot: BustSlot = { key: 'VERA', speaker: 'VERA', art: 'ada_calm' }
  const officeRightSlot: BustSlot =
    officeRight === 'fink' ? { key: 'FINK', speaker: 'FINK', art: 'fink' } : { key: 'RAINER', speaker: 'RAINER', art: 'rainer' }
  const roomLeftSlot: BustSlot =
    roomLeft === 'teodor'
      ? { key: 'TEODOR', speaker: 'TEODOR', art: 'teodor' }
      : { key: 'VERA', speaker: 'VERA', art: adaSmile ? 'ada_smile' : 'ada_calm' }
  const roomRightSlot: BustSlot = {
    key: 'OSCAR',
    speaker: 'OSCAR',
    art: f.tie === 'NAVY' ? 'oscar_navy' : 'oscar_crimson',
  }

  const xfade = reduce ? 0 : 1.35

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0B1219] select-none"
      onClick={clickAdvance}
      onMouseMove={isEnding ? revealSkip : undefined}
      data-testid="ch6-epilogue"
      data-scene={scene}
      data-ending-sub={endingSub}
    >
      {/* 前段場景（01:40～報紙特寫）：沿用乾淨淡入淡出 */}
      <AnimatePresence mode="wait">
        {scene === 'office' && (
          <motion.div key="office" className="absolute inset-0 overflow-hidden bg-[#0D141A]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.9 }}>
            {/* F12：借用第五章辦公室夜景背景，略壓暗 */}
            <img
              src={assetUrl(OFFICE_BG)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              style={{ filter: 'brightness(0.56) saturate(0.84)' }}
              draggable={false}
            />
            <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(68% 60% at 50% 44%, transparent 25%, rgba(7,11,15,0.62) 100%)' }} />
            <div className="absolute left-6 top-5 z-20 bg-[#0D141A]/75 px-3 py-1 font-mono text-[13px] tracking-wider text-[#D6CEBE]" data-testid="office-time-badge">
              11月23日 01:40
            </div>
            <Ch6BustStage left={officeLeftSlot} right={officeRightSlot} speaking={sp} />
            <AnimatePresence>
              {doc30Visible && (
                <motion.div
                  className="paper-sheet absolute left-1/2 top-[11%] z-[9] w-[min(420px,36vw)] -translate-x-1/2 px-5 py-4 shadow-[0_18px_36px_rgba(0,0,0,0.68)]"
                  initial={reduce ? { opacity: 1 } : { opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.45 }}
                  data-testid="doc30"
                >
                  <div className="font-mono text-[12px] tracking-[0.2em] text-[#665C50]">DOC-30・第四處 2304 室</div>
                  <div className="mt-1 font-serif-tc text-[20px] font-bold text-[#262E36]">停用與輪調令</div>
                  <div className="mt-3 space-y-1.5 text-[14px] leading-relaxed text-[#3A3128]">
                    <div>一、GV-7 即刻停用。</div>
                    <div>二、港區周邊情報員 39 名，14 日內全部輪調。</div>
                    <div>三、灰鷗商旅資料外洩，另案通報。</div>
                  </div>
                  <div className="mt-4 flex items-end justify-between">
                    <span className="font-mono text-[12px] text-[#665C50]">11月23日 01:40</span>
                    <span className="font-serif-tc text-[16px] italic text-[#262E36]">賴納</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
        {scene === 'popup' && (
          <motion.div key="popup" className="absolute inset-0 flex items-center justify-center overflow-hidden bg-[#060A0F]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}>
            {/* 雨夜《子午線號》全身照壓暗鋪底＋極緩慢漂移 */}
            <motion.img
              src={assetUrl(SHIP_NIGHT_BG)}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={{ filter: 'brightness(0.38) saturate(0.75)' }}
              initial={{ scale: 1 }}
              animate={{ scale: reduce ? 1 : 1.045 }}
              transition={{ duration: 24, ease: 'linear' }}
              draggable={false}
              data-testid="popup-ship-bg"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: 'radial-gradient(65% 65% at 50% 50%, rgba(7,12,18,0.28) 0%, rgba(5,9,14,0.82) 100%)' }}
            />
            <div className="absolute left-8 top-6 z-10 bg-[#080E14]/70 px-3 py-1 font-mono text-[13px] tracking-[0.2em] text-[#9EB0BC]">02:14</div>
            <AnimatePresence>
              {!popupGone && (
                <motion.div
                  className="relative z-10 w-[min(440px,90vw)] bg-[#0F171F]/88 px-5 py-4 shadow-[0_24px_60px_rgba(0,0,0,0.75)] ring-1 ring-[#C8A679]/38 backdrop-blur-[6px]"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ delay: 1.4, duration: 0.75 }}
                  onClick={(e) => e.stopPropagation()}
                  data-testid="sabine-popup"
                >
                  <div className="mb-1.5 font-serif-tc text-[12px] tracking-[0.14em] text-[#C8A679]/90">灰鷗商旅・GV-7 企業帳戶・新留言</div>
                  <div className="mb-2.5 flex items-center gap-2">
                    <span className="font-serif-tc text-[12px] text-[#7D8C96]">寄件人</span>
                    <span className="inline-block h-2.5 w-20 bg-[#26313B]" aria-label="寄件人空白" data-testid="popup-sender" />
                  </div>
                  <div className="font-serif-tc text-[16.5px] leading-relaxed text-[#E4E8EC]" data-testid="popup-message">
                    {m.msg}
                  </div>
                  {reply !== null ? (
                    <div className="mt-3 border-t border-[#2A3844] pt-2 text-right font-serif-tc text-[15px] text-[#EDE5D6]" data-testid="sabine-reply">
                      {reply}
                    </div>
                  ) : (
                    <div className="mt-3.5 flex flex-col gap-2">
                      <button className="choice choice-accent !py-1.5 text-left font-serif-tc text-[13px]" onClick={() => send('WEIGHTED', m.reply)} data-testid="reply-weighted">
                        送出「{m.reply}」
                      </button>
                      <div className="flex w-full items-stretch gap-1.5">
                        <input
                          className="w-0 min-w-0 flex-1 bg-[#0B1117] px-2.5 py-1.5 font-serif-tc text-[13px] text-[#E4DFD4] outline-none ring-1 ring-[#4B5A66] focus:ring-[#C8A679]"
                          maxLength={REPLY_MAX}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value.slice(0, REPLY_MAX))}
                          onKeyDown={(e) => {
                            e.stopPropagation()
                            if (e.key === 'Enter' && draft.trim()) send('CUSTOM', draft.trim())
                          }}
                          placeholder="自己回（20 字以內）"
                          aria-label="自己回（20 字以內）"
                          data-testid="reply-input"
                        />
                        <button className="choice !w-auto shrink-0 !px-3.5 !py-1 text-[12px]" disabled={!draft.trim()} onClick={() => send('CUSTOM', draft.trim())} data-testid="reply-custom">
                          送出
                        </button>
                      </div>
                      <button className="choice !py-1 text-left text-[12px] text-[#8E9BA3]" onClick={() => send('SILENT', '')} data-testid="reply-silent">
                        不回
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
        {scene === 'week' && (
          <motion.div
            key="week"
            className={`absolute inset-0 flex flex-col items-center justify-center bg-[#0A1016] px-6 text-center ${weekReady ? 'cursor-pointer' : ''}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.9 }}
            data-testid="week-card"
          >
            <motion.div
              className="font-serif-tc text-[36px] font-bold tracking-[0.55em] text-[#EDE5D6]"
              initial={{ opacity: 0, y: reduce ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : 0.85, delay: reduce ? 0 : 0.15 }}
            >
              七天後
            </motion.div>
            <motion.div
              className="my-5 h-px w-16 bg-[#C8A679]/60"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: reduce ? 0 : 0.7, delay: reduce ? 0 : 0.45 }}
            />
            <motion.div
              className="font-serif-tc text-[14px] tracking-[0.28em] text-[#A8B4BC]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduce ? 0 : 0.8, delay: reduce ? 0 : 0.6 }}
            >
              11 月 29 日　08:30 ・ 總部 2304 室
            </motion.div>
            <motion.div
              className="mt-10 font-serif-tc text-[12px] tracking-[0.22em] text-[#7D8C96]"
              initial={{ opacity: 0 }}
              animate={{ opacity: weekReady ? 0.85 : 0 }}
              transition={{ duration: 0.45 }}
            >
              點按或按 Space 繼續
            </motion.div>
          </motion.div>
        )}
        {scene === 'elevator' && full(EP.elevator, 'elevator')}
        {scene === 'first' && (
          <motion.div key="first" className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 1 }}>
            <motion.div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ width: 'max(100vw, calc(100vh * 1672 / 941))', aspectRatio: '1672 / 941' }}
              initial={{ scale: 1 }}
              animate={{ scale: reduce ? 1 : 1.03 }}
              transition={{ duration: 14, ease: 'linear' }}
            >
              <img src={assetUrl(EP.first)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
              {/* F13：深藍領帶那一路，在 A146 酒紅領帶位置以多邊形疊低飽和深海軍藍 */}
              {f.tie === 'NAVY' && (
                <svg
                  viewBox="0 0 1672 941"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  style={{ mixBlendMode: 'color', filter: 'blur(0.9px)' }}
                  data-testid="navy-tie-overlay"
                  aria-hidden
                >
                  <polygon points={A146_TIE_POINTS} fill="#243448" />
                </svg>
              )}
              {f.tie === 'NAVY' && (
                <svg
                  viewBox="0 0 1672 941"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  style={{ mixBlendMode: 'multiply', opacity: 0.45, filter: 'blur(0.9px)' }}
                  aria-hidden
                >
                  <polygon points={A146_TIE_POINTS} fill="#1A2634" />
                </svg>
              )}
            </motion.div>
          </motion.div>
        )}
        {scene === 'paper' && full(EP.paper, 'paper', 0.03)}
      </AnimatePresence>

      {/* 晨光 2304 室（A162）→ 並肩而坐（A163）→ 電影式片尾蒙太奇（A164–A168）→ 正式片名 → 製作名單：重疊交叉淡接，零黑閃、像素對齊 */}
      <AnimatePresence>
        {scene === 'room' && (
          <motion.div key="room" className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 1.1 }} data-testid="ep-room-morning">
            <img src={assetUrl(EP.roomMorning)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
            {f.tie === 'CRIMSON' && <WineFolder />}
            <AnimatePresence>
              {roomBusts && (
                <motion.div key="room-busts" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.45 }}>
                  <Ch6BustStage left={roomLeftSlot} right={roomRightSlot} speaking={sp} morning />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {(scene === 'chairs' || scene === 'end_chairs') && (
          <motion.div
            key="chairs-morning"
            className="absolute inset-0 overflow-hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 1.15 }}
            data-testid="ep-two-chairs"
          >
            <motion.img
              src={assetUrl(EP.chairsMorning)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              style={{ transformOrigin: '50% 24%' }}
              initial={{ scale: 1 }}
              animate={{ scale: scene === 'end_chairs' && !reduce ? 1.075 : 1 }}
              transition={{ duration: scene === 'end_chairs' ? 3.2 : 0.6, ease: 'easeInOut' }}
              draggable={false}
            />
          </motion.div>
        )}

        {scene === 'end_window' && (
          <motion.div key="end_window" className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: xfade }} data-testid="closing-cards" data-ending-shot="window">
            <motion.img
              src={assetUrl(EP.window)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ scale: reduce ? 1 : 1.038 }}
              animate={{ scale: 1 }}
              transition={{ duration: 5.8, ease: 'linear' }}
              draggable={false}
            />
          </motion.div>
        )}

        {scene === 'end_platform' && (
          <motion.div key="end_platform" className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: xfade }} data-testid="closing-cards" data-ending-shot="platform">
            <motion.img
              src={assetUrl(EP.platform)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ scale: reduce ? 1 : 1.036, x: reduce ? '0%' : '-1.4%' }}
              animate={{ scale: reduce ? 1 : 1.036, x: reduce ? '0%' : '1.4%' }}
              transition={{ duration: 7.8, ease: 'linear' }}
              draggable={false}
            />
            <EndingCaption show={endingSub >= 1} text={lines[0] ?? ''} reduce={reduce} />
          </motion.div>
        )}

        {scene === 'end_newsstand' && (
          <motion.div key="end_newsstand" className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: xfade }} data-testid="closing-cards" data-ending-shot="newsstand">
            <motion.img
              src={assetUrl(EP.newsstand)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              style={{ transformOrigin: '56% 48%' }}
              initial={{ scale: 1 }}
              animate={{ scale: reduce ? 1 : 1.032 }}
              transition={{ duration: 7.8, ease: 'linear' }}
              draggable={false}
            />
            <EndingCaption show={endingSub >= 1} text={lines[1] ?? ''} reduce={reduce} />
          </motion.div>
        )}

        {scene === 'end_berth' && (
          <motion.div key="end_berth" className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: xfade }} data-testid="closing-cards" data-ending-shot="berth">
            <motion.img
              src={assetUrl(EP.berth)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ scale: reduce ? 1 : 1.036, x: reduce ? '0%' : '1.4%' }}
              animate={{ scale: reduce ? 1 : 1.036, x: reduce ? '0%' : '-1.4%' }}
              transition={{ duration: 9.8, ease: 'linear' }}
              draggable={false}
            />
            <EndingCaption show={endingSub >= 1} text={berthLine1} secondText={berthLine2} showSecond={endingSub >= 2} reduce={reduce} />
          </motion.div>
        )}

        {scene === 'end_hoven' && (
          <motion.div key="end_hoven" className="absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 1.65 }} data-testid="closing-cards" data-ending-shot="hoven">
            <motion.img
              src={assetUrl(EP.hoven)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              style={{ transformOrigin: '50% 46%' }}
              initial={{ scale: reduce ? 1 : 1.04 }}
              animate={{ scale: 1 }}
              transition={{ duration: 8.8, ease: 'linear' }}
              draggable={false}
            />
          </motion.div>
        )}

        {scene === 'title' && (
          <motion.div
            key="title"
            className="absolute inset-0 flex items-center justify-center bg-[#0B1219]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 1.7 }}
            data-testid="closing-cards"
            data-ending-shot="title"
          >
            <motion.div
              className="w-[min(50vw,600px)] min-w-[320px] px-6"
              initial={{ opacity: 0, scale: reduce ? 1 : 1.015 }}
              animate={{ opacity: endingSub >= 1 ? 1 : 0, scale: 1 }}
              transition={{ duration: reduce ? 0 : 1.8, ease: [0.22, 1, 0.36, 1] }}
              data-testid="ending-official-logo"
            >
              <NoirTitleLogo idPrefix="ep-logo" />
            </motion.div>
          </motion.div>
        )}

        {scene === 'credits_roll' && (
          <motion.div
            key="credits_roll"
            className="absolute inset-0 flex items-center justify-center bg-[#0B1219] px-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 1.1 }}
            data-testid="closing-cards"
            data-ending-shot="credits"
          >
            <motion.div
              className="flex max-w-[540px] flex-col items-center gap-6 text-center"
              initial={{ opacity: 0, y: reduce ? 0 : 8 }}
              animate={{ opacity: endingSub >= 1 ? 1 : 0, y: 0 }}
              transition={{ duration: reduce ? 0 : 1.4, ease: [0.22, 1, 0.36, 1] }}
              data-testid="ending-credits"
            >
              <div className="font-serif-tc text-[13px] tracking-[0.42em] text-[#C9A574]/85">製作名單</div>
              <div className="h-px w-16 bg-[#C9A574]/35" />
              <div className="space-y-4">
                <div>
                  <div className="font-serif-tc text-[12px] tracking-[0.26em] text-[#8FA1AB]">企劃・設計・獨立製作</div>
                  <div className="mt-1 font-serif-tc text-[24px] font-bold tracking-[0.38em] text-[#EFE7D8]">蕭意臻</div>
                </div>
                <div>
                  <div className="font-serif-tc text-[12px] tracking-[0.26em] text-[#8FA1AB]">劇本・美術・程式・統計設計</div>
                  <div className="mt-1 font-serif-tc text-[15px] tracking-[0.22em] text-[#D8CFC0]">蕭意臻　與　AI 協作製作</div>
                </div>
              </div>
              <div className="mt-3 font-serif-tc text-[12px] tracking-[0.32em] text-[#7D8F9A]">行動代號　子午線・《信賴區間》</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {morning && <div className="absolute left-6 top-5 z-10 bg-[#0D141A]/75 px-3 py-1 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月29日 08:30・總部 2304 室</div>}

      <AnimatePresence>
        {ringing && (
          <motion.div className="absolute bottom-24 left-1/2 z-20 flex w-max -translate-x-1/2 items-center gap-4 whitespace-nowrap bg-[#0D141A]/88 px-5 py-3 ring-1 ring-[#C8A679]/65 backdrop-blur-[2px]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onClick={(e) => e.stopPropagation()} data-testid="phone-ring">
            <motion.span className="font-serif-tc text-[16px] tracking-[0.2em] text-[#E4C48F]" animate={reduce ? undefined : { opacity: [1, 0.45, 1] }} transition={{ duration: 1.4, repeat: Infinity }}>
              電話響了
            </motion.span>
            <span className="font-serif-tc text-[12px] text-[#8E9BA3]">第四處 2304 室・外線</span>
            <button className="choice choice-accent !w-auto !px-5 !py-1.5 font-serif-tc text-[14px]" onClick={() => pickup.current?.()} autoFocus data-testid="btn-answer">
              接聽
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {(scene === 'office' || morning) && (
        <div className="absolute bottom-8 left-1/2 z-10 w-[min(760px,88vw)] -translate-x-1/2">
          <Subtitles variant="overlay" />
        </div>
      )}

      {isEnding && (
        <button
          className={`btn btn-ghost absolute right-5 top-4 z-30 !text-[12px] text-[#D8CFC0] transition-opacity duration-500 focus-visible:opacity-95 hover:opacity-95 ${skipHover || eng.qa ? 'opacity-85' : 'opacity-20'}`}
          onClick={(e) => {
            e.stopPropagation()
            finishEnding()
          }}
          data-testid="ch6-skip-credits"
        >
          略過片尾 ▸
        </button>
      )}
    </div>
  )
}

/** 片尾局部柔和字幕：靠左下自然暗區，暖米白報紙明體、無黑框、無打字機效果 */
function EndingCaption({
  show,
  text,
  secondText,
  showSecond = false,
  reduce,
}: {
  show: boolean
  text: string
  secondText?: string | null
  showSecond?: boolean
  reduce: boolean
}) {
  return (
    <>
      {/* 僅覆蓋最底緣的極柔和漸層，維持畫面 85%+ 冬日陽光原貌 */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]"
        style={{ background: 'linear-gradient(180deg, rgba(8,12,17,0) 0%, rgba(8,12,17,0.34) 55%, rgba(8,12,17,0.68) 100%)' }}
      />
      <div className="pointer-events-none absolute bottom-[8.5vh] left-[6vw] z-20 max-w-[min(680px,84vw)] space-y-2">
        <motion.div
          className="font-serif-tc text-[clamp(18px,1.9vw,24px)] leading-relaxed tracking-[0.14em] text-[#F3ECE0]"
          style={{ textShadow: '0 2px 12px rgba(5,8,12,0.85), 0 1px 3px rgba(5,8,12,0.9)' }}
          initial={{ opacity: 0, y: reduce ? 0 : 6 }}
          animate={{ opacity: show ? 1 : 0, y: show ? 0 : reduce ? 0 : 6 }}
          transition={{ duration: reduce ? 0 : 1.15, ease: [0.22, 1, 0.36, 1] }}
        >
          {text}
        </motion.div>
        {secondText && (
          <motion.div
            className="font-serif-tc text-[clamp(18px,1.9vw,24px)] leading-relaxed tracking-[0.14em] text-[#F3ECE0]"
            style={{ textShadow: '0 2px 12px rgba(5,8,12,0.85), 0 1px 3px rgba(5,8,12,0.9)' }}
            initial={{ opacity: 0, y: reduce ? 0 : 6 }}
            animate={{ opacity: showSecond ? 1 : 0, y: showSecond ? 0 : reduce ? 0 : 6 }}
            transition={{ duration: reduce ? 0 : 1.15, ease: [0.22, 1, 0.36, 1] }}
          >
            {secondText}
          </motion.div>
        )}
      </div>
    </>
  )
}

/** F9：提奧多說「跟桌上那個資料夾同一個顏色」時桌上的酒紅資料夾，改貼 A160 手繪材質並呼應晨光桌面 */
function WineFolder() {
  const tex = `url(${assetUrl(FOLDER_TEX)})`
  return (
    <div className="absolute" style={{ left: '66.5%', top: '56%', width: '10.2%', aspectRatio: '1.35', transform: 'perspective(700px) rotateX(64deg) rotateZ(6deg)', transformOrigin: 'center', filter: 'brightness(1.04) saturate(0.95)' }} data-testid="wine-folder">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(145deg, rgba(255,232,196,0.16) 0%, rgba(28,12,14,0.22) 100%), ${tex}`,
          backgroundSize: 'cover',
          backgroundPosition: '35% 40%',
          boxShadow: '0 8px 12px rgba(14,10,6,0.42), inset 0 0 0 1px rgba(212,178,132,0.34)',
        }}
      />
      <div
        className="absolute -top-[7%] left-[8%] h-[9%] w-[34%]"
        style={{
          backgroundImage: tex,
          backgroundSize: 'cover',
          backgroundPosition: '60% 25%',
          boxShadow: 'inset 0 1px 0 rgba(212,178,132,0.3)',
        }}
      />
      <div className="absolute inset-x-[10%] top-[30%] h-px bg-[#D4B284]/40" />
    </div>
  )
}
