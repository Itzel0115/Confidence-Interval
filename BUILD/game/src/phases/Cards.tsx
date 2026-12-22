// 開始畫面、4 格非對稱動態漫畫序幕（v2.3 §6.2，取代黑底白字冷開場＋銜接章節卡）、章節卡、標題卡。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { Subtitles } from '../components/Comms'
import { CAND_CROP, LIGHTS, LivingComicFrame, NoirAtmosphereCanvas, PROLOGUE_CHAIR, SWAY } from '../components/Comic'
import { ASSET, Placeholder, hasMedia } from '../components/Media'
import { useEngine, useSequence } from '../engine'
import type { TimeMode } from '../data/types'
import { useRLab } from '../rlab/RLab'
import { describeCh2Checkpoint, loadCh2Checkpoint, useStartCh2 } from '../chapters/ch2/start'
import { describeCh3Checkpoint, loadCh3Checkpoint, useStartCh3 } from '../chapters/ch3/start'
import { clearCh1Checkpoint, describeCh1Checkpoint, loadCh1Checkpoint, useResumeCh1 } from './ch1save'
import { useChapterEntry } from '../chapters/entries'
import { MODE_LABEL, MODE_SUB } from '../rlab/tasks'
import type { RMode } from '../rlab/tasks'

const DARK = '#0D141A' // 合約禁止純黑 #000 大面積死塊

interface ChapterMeta {
  num: string
  roman: string
  title: string
  place: string
  status: 'playable' | 'wip' | 'sealed'
  stamp: string
  rTopic: string
  brief: string
}

const CHAPTERS: ChapterMeta[] = [
  {
    num: '壹',
    roman: 'I',
    title: '換座',
    place: '鐘樓站・三號月台',
    status: 'playable',
    stamp: '已啟封',
    rTopic: '基本統計量 summary / sum / mean ・ 向量加權評分 ・ 相依陷阱 ・ 出站風險折線',
    brief: '22:04 七號電車進站前，前輩提奧多座位空著。艾達接上耳機，替雨中的奧斯卡從三名持報紙的目標裡鎖定真正交貨人，並護送他擺脫跟蹤。',
  },
  {
    num: '貳',
    roman: 'II',
    title: '紅隼名單',
    place: '2304 室・子午線簡報',
    status: 'playable',
    stamp: '已啟封',
    rTopic: 'mean / sd / quantile ・ t.test 與 qt 95% 信賴區間 ・ tapply 分組摘要 ・ 對數概似比區間森林圖',
    brief: '籌碼牌裡的記憶卡沒有加密：一份《紅隼》簡報，還有一張價目表。艾達有 20 分鐘向處長判斷它危不危險；在奧斯卡今晚 21:10 登上子午線號前，她還得先整理好他四年的觀察紀錄。',
  },
  {
    num: '參',
    roman: 'III',
    title: '潮線',
    place: '子午線號・大賭廳與藍廳',
    status: 'playable',
    stamp: '已啟封',
    rTopic: '向量與邏輯索引 ・ 條件機率與期望值 ・ 可重跑的分析腳本 ・ 凱利風險控管 ・ 逐手紀錄 data.frame',
    brief: '奧斯卡登上停泊在九號碼頭的子午線號。前半夜在大賭廳用算牌把五千翻成兩萬；後半夜進藍廳只想體面地輸給老夫人換取晚宴入場券，牌卻不照他喊的走。',
  },
  {
    num: '肆',
    roman: 'IV',
    title: '兩位阿爾托博士',
    place: '子午線號・七層圖書室與港區',
    status: 'playable',
    stamp: '已啟封',
    rTopic: '三的法則與樣本數 ・ 夜車常態後驗預測 ・ 基率 PPV 與期望成本 ・ 斷訊貝氏診斷 ・ 對數常態開橋機率 ・ 驗證表斷崖檢視',
    brief: '范德堡夫人雇來的專家被困在誤點夜車上，奧斯卡戴上耳機替他坐進《紅隼》技術說明會。艾達一邊替他寫台詞、算穿行銷數字，一邊盯著越跑越快的火車，準備在真博士抵達登船口前帶他逃出郵輪與雨夜港區。',
  },
  {
    num: '伍',
    roman: 'V',
    title: '捷徑',
    place: '2304 室・白鴿洗衣店',
    status: 'playable',
    stamp: '已啟封',
    rTopic: '交叉表與消融重要度 ・ 港區真實基率 PPV ・ 藍廳逐手公平勝率與累積期望 ・ 芬克貝氏天平與循環標籤 ・ 仿製模型反下毒',
    brief: '週日凌晨一點半，艾達拆開 600 列驗證表的斷崖，揭開紅隼真正仰賴的捷徑與循環標籤；白鴿洗衣店樓下停著一輛不動的車，審查官芬克坐上簡報桌，天亮前必須算出反制方案。',
  },
  {
    num: '陸',
    roman: 'VI',
    title: '子午線',
    place: '九號碼頭・子午線號與終章',
    status: 'playable',
    stamp: '已啟封',
    rTopic: '二項跨線與期望傷害 ・ 資訊意外度與清除競速 ・ Ochiai 硬碟時移對齊 ・ 拉普拉斯習慣與貝氏更新 ・ 極小化極大混合策略與二十面骰',
    brief: '船長晚宴開席前最後幾小時，五筆反下毒紀錄、一場清除競速、六台硬碟的時移對齊，以及無線電裡另一把椅子的正面對局。子午線號越過防波堤後，留下一份燙平的報紙。',
  },
]

const PAPER_GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.78' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.16'/%3E%3C/svg%3E\")"

export function StartScreen() {
  const { go } = useEngine()
  const [busy, setBusy] = useState(false)
  const [modal, setModal] = useState<'none' | 'archive' | 'settings'>('none')
  const [mx, setMx] = useState(0)
  const [my, setMy] = useState(0)

  useEffect(() => {
    if (modal === 'none') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal('none')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal])

  const resumeCh1 = useResumeCh1()
  const launchCh1 = async (resume = false) => {
    if (busy) return
    setBusy(true)
    await audio.unlock()
    audio.headsetClick()
    if (resume) {
      if (!(await resumeCh1())) setBusy(false)
      return
    }
    // 重新接手：上一次的月台存檔作廢
    clearCh1Checkpoint()
    go('COLD_OPEN')
  }
  const startCh2 = useStartCh2()
  const launchCh2 = async (resume = false) => {
    if (busy) return
    setBusy(true)
    await audio.unlock()
    audio.headsetClick()
    if (!(await startCh2(undefined, { resume }))) setBusy(false)
  }
  const startCh3 = useStartCh3()
  const launchCh3 = async (resume = false) => {
    if (busy) return
    setBusy(true)
    await audio.unlock()
    audio.headsetClick()
    if (!(await startCh3(undefined, { resume }))) setBusy(false)
  }
  const startCh4 = useChapterEntry<() => Promise<boolean>>(4).start
  const launchCh4 = async () => {
    if (busy) return
    setBusy(true)
    await audio.unlock()
    audio.headsetClick()
    if (!(await startCh4())) setBusy(false)
  }
  const startCh5 = useChapterEntry<() => Promise<boolean>>(5).start
  const launchCh5 = async () => {
    if (busy) return
    setBusy(true)
    await audio.unlock()
    audio.headsetClick()
    if (!(await startCh5())) setBusy(false)
  }
  const startCh6 = useChapterEntry<() => Promise<boolean>>(6).start
  const launchCh6 = async () => {
    if (busy) return
    setBusy(true)
    await audio.unlock()
    audio.headsetClick()
    if (!(await startCh6())) setBusy(false)
  }

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0A1118] select-none"
      onMouseMove={(e) => {
        setMx((e.clientX / window.innerWidth - 0.5) * -12)
        setMy((e.clientY / window.innerHeight - 0.5) * -7)
      }}
    >
      {/* 全螢幕 16:9 厚塗活畫：艾達於三螢幕分析台前，左 40% 天然深邃墨藍留白 */}
      <motion.div className="absolute -inset-3" animate={{ x: mx, y: my }} transition={{ type: 'spring', stiffness: 42, damping: 24 }}>
        <LivingComicFrame
          src={ASSET.titleScreen}
          aspect={16 / 9}
          lights={[
            { x: 96.5, y: 50.5, r: 7, lo: 0.14, hi: 0.28 },
            { x: 56, y: 52, r: 16, lo: 0.03, hi: 0.08 },
          ]}
          rain="none"
          kenBurns={0.03}
          alt="《信賴區間》主視覺：艾達於三聯分析螢幕前"
          className="h-full w-full"
          fallback={<Placeholder className="h-full w-full" label="首頁主視覺" sub="16:9" file="bg_title_screen.jpg" tone="dark" />}
        >
          {/* 僅在遠方拱窗區域下細雨，絕不淋到室內螢幕與桌面 */}
          <div className="pointer-events-none absolute overflow-hidden opacity-75" style={{ left: '42%', top: '8%', width: '13%', height: '32%' }}>
            <NoirAtmosphereCanvas intensity="normal" layer="back" />
          </div>
        </LivingComicFrame>
      </motion.div>

      {/* 極克制的電影暗角（保留原畫筆觸與深沉空氣感，不加硬邊色塊） */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(85% 95% at 68% 50%, rgba(10,16,22,0) 0%, rgba(9,14,20,0.34) 64%, rgba(6,10,15,0.72) 100%)',
        }}
      />

      {/* 左側高反差粗獷電影排印片名 LOGO ＋ 無框純文字主選單（徹底零 AI 直線、零方框） */}
      <div className="relative z-10 flex h-full w-[48vw] flex-col justify-between pb-[9vh] pl-[6vw] pr-6 pt-[15vh]">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
        >
          <NoirTitleLogo className="w-[min(520px,42vw)]" />
        </motion.div>

        {/* 純文字遊戲主選單：與粗獷片名匹配的暗紅／暖光高張力選單 */}
        <motion.nav
          aria-label="主選單"
          className="flex flex-col items-start gap-5 pl-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.28 }}
        >
          <LampMenuItem label="開始值班" whisper="接上耳機" primary disabled={busy} testid="start-btn" onClick={() => void launchCh1()} />
          <LampMenuItem
            label="檔案室"
            whisper="翻閱六起實體卷宗"
            testid="chapters-btn"
            onClick={() => {
              void audio.unlock().then(() => audio.folderOpen())
              setModal('archive')
            }}
          />
          <LampMenuItem label="設定" whisper="時間節奏與終端難度" testid="title-settings-btn" onClick={() => setModal('settings')} />
        </motion.nav>
        <div aria-hidden />
      </div>

      {/* 實體泛黃牛皮紙 6 章節捲宗檔案室 */}
      <AnimatePresence>{modal === 'archive' && <PhysicalArchive onClose={() => setModal('none')} onLaunch={(i, resume) => void (i === 5 ? launchCh6() : i === 4 ? launchCh5() : i === 3 ? launchCh4() : i === 2 ? launchCh3(!!resume) : i === 1 ? launchCh2(!!resume) : launchCh1(!!resume))} busy={busy} />}</AnimatePresence>

      {/* 極簡暗紙設定彈窗 */}
      <AnimatePresence>{modal === 'settings' && <MinimalTitleSettings onClose={() => setModal('none')} />}</AnimatePresence>
    </div>
  )
}

/** 高反差粗獷歐陸諜報電影排印 LOGO：修長特粗刻字＋乾刷斑駁版畫濾鏡＋不規則暗紅油墨刷痕＋濃縮電影英文副標。 */
export function NoirTitleLogo({ className = '', idPrefix = 'noir' }: { className?: string; idPrefix?: string }) {
  const carveId = `${idPrefix}-carve`
  const brushId = `${idPrefix}-brush`
  const ivoryId = `${idPrefix}-ivory`
  return (
    <div className={`relative select-none ${className}`} aria-label="信賴區間 Confidence Interval">
      <svg viewBox="0 0 460 228" className="h-auto w-full overflow-visible" role="img" aria-label="信賴區間">
        <defs>
          {/* 版畫／粗獷手刷油墨邊緣濾鏡：消除電腦網頁字體的斯文平滑感 */}
          <filter id={carveId} x="-8%" y="-10%" width="116%" height="125%">
            <feTurbulence type="fractalNoise" baseFrequency="0.042 0.085" numOctaves="3" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feDropShadow dx="3" dy="7" stdDeviation="4" floodColor="#04070B" floodOpacity="0.92" />
          </filter>
          {/* 乾刷斑駁紅墨濾鏡 */}
          <filter id={brushId} x="-10%" y="-15%" width="120%" height="130%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03 0.14" numOctaves="3" seed="19" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="6.5" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          {/* 象牙墨白微泛陳舊紙光漸層 */}
          <linearGradient id={ivoryId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FAF5EA" />
            <stop offset="68%" stopColor="#EAE1CF" />
            <stop offset="100%" stopColor="#CFC4B0" />
          </linearGradient>
        </defs>

        {/* 眉題：行動代號・子午線（與下方主片名拉開清晰呼吸距離，絕不重疊） */}
        <text
          x="12"
          y="20"
          fill="#C9A574"
          fontSize="13.5"
          letterSpacing="9.5"
          fontFamily='"Noto Serif TC","Songti TC",serif'
          fontWeight="700"
          opacity="0.9"
        >
          行動代號　子午線
        </text>

        {/* 不規則斜切暗紅乾刷油墨痕（打破工整，呼應冷戰諜報海報張力，絕非 AI 直線） */}
        <path
          d="M 190 80 L 428 56 L 444 142 L 170 164 Z"
          fill="#7D2320"
          opacity="0.72"
          filter={`url(#${brushId})`}
        />
        {/* 細碎紅墨飛白點綴 */}
        <path
          d="M 10 162 L 154 156 L 146 163 L 14 168 Z"
          fill="#8E2A26"
          opacity="0.55"
          filter={`url(#${brushId})`}
        />

        {/* 主片名：修長高反差特粗刻字（刻意做字體大小與基線高低張力，非機械排排坐；零左側直線！） */}
        <g filter={`url(#${carveId})`} fill={`url(#${ivoryId})`} fontFamily='"Noto Serif TC","Songti TC","PMingLiU",serif' fontWeight="900">
          <g transform="translate(8, 30) scale(0.86, 1.28)">
            <text x="0" y="96" fontSize="96">信</text>
            <text x="108" y="103" fontSize="84">賴</text>
            <text x="208" y="91" fontSize="90">區</text>
            <text x="314" y="100" fontSize="98">間</text>
          </g>
        </g>

        {/* 高濃縮冷戰海報英文副標：緊扣中文字底，單點朱紅焦點 */}
        <g filter={`url(#${carveId})`} fontFamily='"Oswald","Impact","Arial Narrow",sans-serif' fontWeight="700" fontSize="20" letterSpacing="9">
          <text x="12" y="210" fill="#E6DEC9" opacity="0.92">
            CONFIDENCE <tspan fill="#C2413B">I</tspan>NTERVAL
          </text>
        </g>
      </svg>
    </div>
  )
}

function LampMenuItem({
  label,
  whisper,
  primary,
  disabled,
  testid,
  onClick,
}: {
  label: string
  whisper?: string
  primary?: boolean
  disabled?: boolean
  testid?: string
  onClick: () => void
}) {
  const [hover, setHover] = useState(false)
  return (
    <button
      disabled={disabled}
      data-testid={testid}
      onMouseEnter={() => {
        setHover(true)
        audio.uiTick()
      }}
      onMouseLeave={() => setHover(false)}
      onClick={onClick}
      className="group relative flex items-baseline gap-5 py-0.5 text-left focus:outline-none disabled:opacity-50"
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -inset-x-6 -inset-y-2 rounded-full"
        style={{ background: 'radial-gradient(closest-side, rgba(200,154,91,0.16), transparent)' }}
        animate={{ opacity: hover ? 1 : 0, scale: hover ? 1.05 : 0.85 }}
        transition={{ duration: 0.28 }}
      />
      <motion.span
        className={`relative font-serif-tc tracking-[0.36em] transition-colors duration-200 ${
          primary ? 'text-[25px] font-bold text-[#F5EFE3]' : 'text-[20px] text-[#C4BCB0]'
        } group-hover:text-[#FFFBF2]`}
        animate={{ x: hover ? 8 : 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        style={{
          textShadow: hover ? '0 0 22px rgba(214,175,118,0.42), 0 4px 16px rgba(0,0,0,0.85)' : '0 4px 18px rgba(0,0,0,0.85)',
        }}
      >
        {label}
      </motion.span>
      {whisper && (
        <motion.span
          className="relative font-serif-tc text-[12px] tracking-[0.22em] text-[#C8A679]"
          animate={{ opacity: hover ? 0.92 : 0, x: hover ? 0 : -6 }}
          transition={{ duration: 0.22 }}
        >
          {whisper}
        </motion.span>
      )}
    </button>
  )
}

function PhysicalArchive({ onClose, onLaunch, busy }: { onClose: () => void; onLaunch: (index: number, resume?: boolean) => void; busy: boolean }) {
  const ch3Save = useMemo(() => loadCh3Checkpoint(), [])
  const ch1Save = useMemo(() => loadCh1Checkpoint(), [])
  const ch2Save = useMemo(() => loadCh2Checkpoint(), [])
  const [sel, setSel] = useState(0)
  const ch = CHAPTERS[sel]
  const open = ch.status === 'playable'
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B10]/82 p-6 backdrop-blur-[5px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-label="檔案室：六章卷宗"
        data-testid="chapter-dossier"
        className="relative w-[min(860px,94vw)]"
        initial={{ y: 26, rotate: -0.5, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 上排實體牛皮紙分頁耳 */}
        <div className="flex items-end gap-1 pl-4">
          {CHAPTERS.map((d, i) => {
            const on = i === sel
            return (
              <button
                key={d.roman}
                onClick={() => {
                  setSel(i)
                  audio.paperFlip()
                }}
                className="relative px-4 pb-2 pt-2.5 text-left transition-transform"
                style={{
                  background: on ? '#E3DAC7' : i % 2 ? '#BEB49F' : '#C8BEA9',
                  color: on ? '#1F262D' : '#4C5052',
                  clipPath: 'polygon(6px 0, calc(100% - 8px) 0, 100% 100%, 0 100%)',
                  transform: on ? 'translateY(1px)' : 'translateY(5px)',
                  zIndex: on ? 20 : 10 - i,
                  boxShadow: on ? '0 -4px 14px rgba(0,0,0,0.28)' : 'none',
                }}
              >
                <span className="font-serif text-[11px] font-bold tracking-widest opacity-70">{d.roman}.</span>
                <span className="font-serif-tc ml-1.5 text-[14px] font-bold tracking-[0.12em]">{d.title}</span>
              </button>
            )
          })}
          <button onClick={onClose} className="mb-2 ml-auto px-2 py-1 font-serif-tc text-[12px] tracking-[0.2em] text-[#C8C0B2]/75 hover:text-[#F2ECE0]">
            闔上卷宗 [Esc]
          </button>
        </div>

        {/* 實體泛黃紙本內頁 */}
        <div
          className="relative overflow-hidden px-12 py-10 shadow-[0_28px_70px_rgba(0,0,0,0.75)]"
          style={{
            backgroundColor: '#E3DAC7',
            backgroundImage: `${PAPER_GRAIN}, linear-gradient(180deg, rgba(255,252,244,0.35), rgba(168,154,132,0.22))`,
            color: '#232B32',
          }}
        >
          <div className="pointer-events-none absolute left-4 top-1/3 h-3 w-3 rounded-full bg-[#182028]/75 shadow-inner" />
          <div className="pointer-events-none absolute bottom-1/3 left-4 h-3 w-3 rounded-full bg-[#182028]/75 shadow-inner" />

          <div
            className="pointer-events-none absolute right-10 top-8 select-none border-[2.5px] px-3.5 py-1 font-serif-tc text-[17px] font-bold tracking-[0.35em]"
            style={{
              transform: 'rotate(-8deg)',
              borderColor: open ? 'rgba(138,44,40,0.82)' : 'rgba(62,72,78,0.5)',
              color: open ? 'rgba(138,44,40,0.85)' : 'rgba(62,72,78,0.58)',
            }}
          >
            {ch.stamp}
          </div>

          <div className="pl-3">
            <div className="font-serif-tc text-[12px] tracking-[0.35em] text-[#665C50]">卷宗第{ch.num}號 ・ {ch.place}</div>
            <h2 className="font-serif-tc mt-2 text-[36px] font-bold tracking-[0.22em] text-[#1A2128]">{ch.title}</h2>
            <div className="mt-4 h-px w-full bg-[#232B32]/20" />

            <p className="font-serif-tc mt-5 max-w-[38em] text-[17px] leading-[1.95] text-[#28313A]">{ch.brief}</p>

            <div className="mt-6 border-y border-[#232B32]/25 bg-[#D8CEB9]/55 px-4 py-3">
              <div className="font-serif-tc text-[11px] tracking-[0.28em] text-[#6E493E]">分析科備註（使用之 R 語言方法）</div>
              <div className="mt-1 font-mono text-[12.5px] text-[#2B3740]">{ch.rTopic}</div>
            </div>

            <div className="mt-8 flex items-center justify-between">
              {open ? (
                <button
                  disabled={busy}
                  onClick={() => onLaunch(sel)}
                  data-testid="dossier-launch"
                  className="group inline-flex items-center gap-3 bg-[#1E2730] px-7 py-2.5 font-serif-tc text-[16px] tracking-[0.3em] text-[#EFE9DC] shadow-md transition-colors hover:bg-[#7A2926] disabled:opacity-50"
                >
                  <span>接手此案</span>
                  <span className="transition-transform group-hover:translate-x-1">▸</span>
                </button>
              ) : null}
              {open && sel === 0 && ch1Save ? (
                <button
                  disabled={busy}
                  onClick={() => onLaunch(sel, true)}
                  data-testid="dossier-resume"
                  className="ml-3 mr-auto inline-flex items-center gap-2 bg-[#D8CEB9] px-4 py-2.5 font-serif-tc text-[14px] tracking-[0.14em] text-[#1E2730] shadow-md transition-colors hover:bg-[#C9BDA4] disabled:opacity-50"
                >
                  接著上次的月台（{describeCh1Checkpoint(ch1Save)}）
                </button>
              ) : null}
              {open && sel === 1 && ch2Save ? (
                <button
                  disabled={busy}
                  onClick={() => onLaunch(sel, true)}
                  data-testid="dossier-resume"
                  className="ml-3 mr-auto inline-flex items-center gap-2 bg-[#D8CEB9] px-4 py-2.5 font-serif-tc text-[14px] tracking-[0.14em] text-[#1E2730] shadow-md transition-colors hover:bg-[#C9BDA4] disabled:opacity-50"
                >
                  接著上次的簡報桌（{describeCh2Checkpoint(ch2Save)}）
                </button>
              ) : null}
              {open && sel === 2 && ch3Save ? (
                <button
                  disabled={busy}
                  onClick={() => onLaunch(sel, true)}
                  data-testid="dossier-resume"
                  className="ml-3 mr-auto inline-flex items-center gap-2 bg-[#D8CEB9] px-4 py-2.5 font-serif-tc text-[14px] tracking-[0.14em] text-[#1E2730] shadow-md transition-colors hover:bg-[#C9BDA4] disabled:opacity-50"
                >
                  接著上次的牌桌（{describeCh3Checkpoint(ch3Save)}）
                </button>
              ) : null}
              {open ? null : (
                <div className="font-serif-tc text-[14px] italic tracking-[0.15em] text-[#5F594F]">檔案仍待總部解密，目前開放卷宗第壹號《換座》、第貳號《紅隼名單》、第參號《潮線》與第肆號《兩位阿爾托博士》。</div>
              )}
              <div className="font-mono text-[11px] tracking-[0.2em] text-[#665C50]/70">NO. 2304-{ch.roman}</div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

function MinimalTitleSettings({ onClose }: { onClose: () => void }) {
  const { gs, patch } = useEngine()
  const lab = useRLab()
  const modes: [TimeMode, string, string][] = [
    ['standard', '標準', '思考時月台 1/10 流速；車門口補救 40 秒'],
    ['relaxed', '寬鬆', '1/20 流速；車門口補救 80 秒'],
    ['untimed', '不計時', '行動節拍：只有請求線索會推進時鐘'],
  ]
  const rModes: RMode[] = ['blocks', 'cloze', 'free']
  const [bgm, setBgm] = useState(audio.musicMode)
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B10]/78 backdrop-blur-[4px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-label="設定"
        className="w-[min(460px,90vw)] bg-[#131B23] px-8 py-7 shadow-2xl"
        initial={{ y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 12, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-baseline justify-between">
          <h3 className="font-serif-tc text-[20px] tracking-[0.3em] text-[#EFE9DC]">設定</h3>
          <button onClick={onClose} className="font-serif-tc text-[12px] tracking-[0.2em] text-[#8FA1AB] hover:text-[#EFE9DC]">
            返回 [Esc]
          </button>
        </div>
        <div className="my-5 h-px bg-[#EFE9DC]/12" />
        <div className="space-y-6">
          <div>
            <div className="font-serif-tc text-[13px] tracking-[0.25em] text-[#A8B2B8]">現場時間節奏</div>
            <div className="mt-2.5 flex gap-5" role="radiogroup" aria-label="無障礙時間">
              {modes.map(([id, label]) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={gs.timeMode === id}
                  onClick={() => patch({ timeMode: id })}
                  className={`pb-1 font-serif-tc text-[15px] tracking-[0.2em] transition-colors ${
                    gs.timeMode === id ? 'text-[#F5EFE3] underline decoration-[#9B3430] decoration-2 underline-offset-8' : 'text-[#8FA1AB] hover:text-[#D6CEBE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-2.5 text-[12px] text-[#8FA1AB]/75">{modes.find((m) => m[0] === gs.timeMode)?.[2]}</div>
          </div>

          <div>
            <div className="font-serif-tc text-[13px] tracking-[0.25em] text-[#A8B2B8]">分析終端預設難度</div>
            <div className="mt-2.5 flex gap-5" role="radiogroup" aria-label="R 終端預設模式">
              {rModes.map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={lab.mode === m}
                  onClick={() => lab.setMode(m)}
                  className={`pb-1 font-serif-tc text-[15px] tracking-[0.2em] transition-colors ${
                    lab.mode === m ? 'text-[#F5EFE3] underline decoration-[#9B3430] decoration-2 underline-offset-8' : 'text-[#8FA1AB] hover:text-[#D6CEBE]'
                  }`}
                >
                  {MODE_LABEL[m]}
                  <span className="ml-0.5 text-[11px] opacity-65">{MODE_SUB[m]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-serif-tc text-[13px] tracking-[0.25em] text-[#A8B2B8]">配樂</div>
            <div className="mt-2.5 flex gap-5" role="radiogroup" aria-label="配樂" data-testid="title-bgm">
              {([['new', '新版'], ['classic', '原版'], ['off', '關']] as const).map(([id, label]) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={bgm === id}
                  onClick={() => {
                    setBgm(id)
                    audio.setMusicMode(id)
                  }}
                  className={`pb-1 font-serif-tc text-[15px] tracking-[0.2em] transition-colors ${
                    bgm === id ? 'text-[#F5EFE3] underline decoration-[#9B3430] decoration-2 underline-offset-8' : 'text-[#8FA1AB] hover:text-[#D6CEBE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** 4 格非對稱動態漫畫序幕：每格隨點擊／Space 推進；右上角首輪即常駐「跳過序幕 ▸▸」；完成後壓暗浮現章節卡溶入辦公室。 */
export function ColdOpen() {
  const eng = useEngine()
  const { go } = eng
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('platform')
        await s.wait(500)
        const ids = ['CH1_001', 'CH1_002', 'CH1_003', 'CH1_004']
        for (let k = 1; k <= 4; k++) {
          setStep(k)
          await s.wait(k === 3 ? 520 : 380)
          await s.say(ids[k - 1])
        }
        await s.wait(300)
        setChapter(true)
        return
      }
      setStep(4)
      audio.sceneSwell()
      await s.wait(CHAPTER_IN + CHAPTER_HOLD + 500)
      go('HUB_ARRIVE')
    },
    [chapter],
  )
  const advance = () => {
    if (chapter) go('HUB_ARRIVE')
    else if (eng.speaking || eng.awaiting) eng.skipLine()
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        {/* 格 1：上方橫幅 34%（CH1_001） */}
        <ComicCell show={step >= 1} style={{ left: G, top: G, right: G, height: `calc(34% - ${G * 1.5}px)` }} clip="polygon(0 0, 100% 0, 100% 100%, 0 100%)" testid="prologue-1">
          <motion.div className="absolute inset-y-0 left-0 w-[112%]" initial={{ x: 0 }} animate={{ x: '-7%' }} transition={{ duration: 16, ease: 'linear' }}>
            <LivingComicFrame src={ASSET.illustration('il_sp1_01_platform')} crop={{ x: 0, y: 0.34, w: 1, h: 0.62 }} lights={LIGHTS.platform} sway={SWAY.platform} rain="heavy" className="h-full w-full" fallback={<Placeholder className="h-full w-full" label="鐘樓站 3 號月台" file="il_sp1_01_platform.png" />} />
          </motion.div>
          <PaperTag className="left-3 top-3">11月19日・21:58・鐘樓站 3 號月台</PaperTag>
        </ComicCell>
        {/* 格 2：左下（CH1_002） */}
        <ComicCell show={step >= 2} style={{ left: G, top: `calc(34% + ${G / 2}px)`, bottom: G, width: '36%' }} clip="polygon(0 0, 100% 0, 92% 100%, 0 100%)" testid="prologue-2">
          <LivingComicFrame src={ASSET.poster} aspect={1024 / 1536} crop={{ x: 0.18, y: 0.55, w: 0.64, h: 0.3 }} sway={SWAY.poster} lights={[{ x: 53.6, y: 61, r: 6 }]} rain="heavy" kenBurns={0.05} className="h-full w-full" fallback={<Placeholder className="h-full w-full" label="石板街雨夜" file="key_art_poster.png" />} />
          <div className="absolute bottom-3 left-3 font-mono text-[11px] tracking-[0.25em] text-[#D0837B]">
            <motion.span className="mr-1.5 inline-block h-1.5 w-1.5 rotate-45 bg-[#D0837B]" animate={{ opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1 }} />
            CH-04 ・ 無回應
          </div>
        </ComicCell>
        {/* 格 3：中下三聯窄條（CH1_003，快門三連切 150ms） */}
        <div className="absolute" style={{ left: `calc(36% - 2% + ${G}px)`, width: '24%', top: `calc(34% + ${G / 2}px)`, bottom: G }}>
          {(['A', 'B', 'C'] as const).map((c, i) => (
            <ComicCell
              key={c}
              show={step >= 3}
              delay={i * 0.15}
              style={{ left: `calc(${i * 33.33}% + ${i ? G / 2 : 0}px)`, width: `calc(33.33% - ${G / 2}px)`, top: 0, bottom: 0 }}
              clip="polygon(8% 0, 100% 0, 92% 100%, 0 100%)"
              testid={`prologue-3${c}`}
            >
              <LivingComicFrame src={ASSET.illustration('il_sp1_01_platform')} crop={CAND_CROP[c]} rain="light" className="h-full w-full" fallback={<Placeholder className="h-full w-full" label={c} />} />
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#0D141A]/80 px-1.5 text-[11px] tracking-[0.2em] text-[#D6CEBE]">{['帽子', '綠圍巾', '灰風衣'][i]}</div>
            </ComicCell>
          ))}
        </div>
        {/* 格 4：右下（CH1_004）：A11 空椅特寫；缺檔降級為 2304 室北側空轉椅近景 */}
        <ComicCell show={step >= 4} style={{ right: G, top: `calc(34% + ${G / 2}px)`, bottom: G, width: `calc(40% + 2% - ${G * 2}px)` }} clip="polygon(5% 0, 100% 0, 100% 100%, 0 100%)" testid="prologue-4">
          {hasMedia(PROLOGUE_CHAIR) ? (
            <LivingComicFrame src={PROLOGUE_CHAIR} rain="light" kenBurns={0.05} className="h-full w-full" />
          ) : (
            <LivingComicFrame src={ASSET.officeRoom} crop={{ x: 0.42, y: 0.02, w: 0.2, h: 0.3 }} lights={[{ x: 61.7, y: 16, r: 4 }]} rain="none" kenBurns={0.06} className="h-full w-full" fallback={<Placeholder className="h-full w-full" label="空著的工作站" file="il_prologue_empty_chair.png" />}>
              {/* 只在實繪中央拱窗內下雨 */}
              <div className="absolute overflow-hidden" style={{ left: '43.2%', top: '1.5%', width: '13.8%', height: '17.5%', borderRadius: '45% 45% 0 0 / 22% 22% 0 0' }}>
                <NoirAtmosphereCanvas intensity="heavy" layer="back" />
              </div>
            </LivingComicFrame>
          )}
          <PaperTag className="bottom-3 right-3">2304 室・北側工作站——空著</PaperTag>
        </ComicCell>
      </motion.div>
      <AnimatePresence>
        {chapter && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: CHAPTER_IN / 1000, delay: 0.3 }}
            data-testid="chapter-card"
          >
            <div className="text-center">
              <div className="text-[13px] tracking-[0.6em] text-[#8FA1AB]">第一章</div>
              <div className="font-serif-tc mt-2 text-[46px] font-bold tracking-[0.4em] text-[#E4DFD4]">換座</div>
              <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">CHANGING SEATS</div>
              <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月19日 星期四 21:58 2304 室</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!chapter && (
        <div className="absolute bottom-8 left-1/2 z-10 w-[min(720px,88vw)] -translate-x-1/2">
          <Subtitles variant="overlay" />
        </div>
      )}
      <button
        className="btn btn-ghost absolute right-4 top-3 z-20 !text-[12px] text-[#8FA1AB]"
        onClick={(e) => {
          e.stopPropagation()
          if (chapter) go('HUB_ARRIVE')
          else setChapter(true)
        }}
        data-testid="skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}

const G = 8 // 深墨藍留白槽
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200

export function ComicCell({ show, style, clip, children, delay = 0, testid }: { show: boolean; style: CSSProperties; clip: string; children: ReactNode; delay?: number; testid?: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="absolute overflow-hidden"
          style={{ ...style, clipPath: clip }}
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
          data-testid={testid}
        >
          <motion.div
            className="absolute inset-0"
            initial={{ clipPath: 'polygon(0 0, 0 0, -30% 100%, -30% 100%)' }}
            animate={{ clipPath: 'polygon(0 0, 130% 0, 100% 100%, -30% 100%)' }}
            transition={{ duration: 0.55, delay, ease: [0.65, 0, 0.35, 1] }}
          >
            {children}
          </motion.div>
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgba(214,206,190,0.32)' }} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function PaperTag({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`absolute bg-[#DBD3C3]/92 px-2.5 py-0.5 text-[12.5px] tracking-[0.12em] text-[#1D252D] shadow-md ${className}`} style={{ fontFamily: 'var(--font-serif)' }}>
      {children}
    </div>
  )
}

export function TitleCard() {
  const { go } = useEngine()
  const [skippable, setSkippable] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setSkippable(true), 800)
    return () => window.clearTimeout(t)
  }, [])
  useSequence(async (s) => {
    audio.setRain('title')
    await s.wait(3000)
    go('HUB_EPILOGUE')
  }, [])
  return (
    <div className={`flex h-screen items-center justify-center ${skippable ? 'cursor-pointer' : ''}`} style={{ background: DARK }} onClick={() => skippable && go('HUB_EPILOGUE')}>
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: [0, 1, 1, 0], scale: 1 }} transition={{ duration: 3, times: [0, 0.25, 0.8, 1] }} className="w-[min(460px,78vw)]">
        <NoirTitleLogo />
      </motion.div>
    </div>
  )
}
