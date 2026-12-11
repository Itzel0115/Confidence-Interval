// 開始畫面、4 格非對稱動態漫畫序幕（v2.3 §6.2，取代黑底白字冷開場＋銜接章節卡）、章節卡、標題卡。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { Subtitles } from '../components/Comms'
import { CAND_CROP, LIGHTS, LivingComicFrame, NoirAtmosphereCanvas, PROLOGUE_CHAIR, SWAY } from '../components/Comic'
import { ASSET, Placeholder, hasMedia } from '../components/Media'
import { useEngine, useSequence } from '../engine'
import type { TimeMode } from '../data/types'
import { useRLab } from '../rlab/RLab'
import { MODE_LABEL, MODE_SUB } from '../rlab/tasks'
import type { RMode } from '../rlab/tasks'

const SEEN_KEY = 'ci_meridian_cold_open_seen'
const DARK = '#0D141A' // 合約禁止純黑 #000 大面積死塊

interface ChapterMeta {
  code: string
  title: string
  subtitle: string
  status: 'playable' | 'wip' | 'sealed'
  rTopic: string
  brief: string
}

const CHAPTERS: ChapterMeta[] = [
  {
    code: 'CH 01',
    title: '換座',
    subtitle: '月台上的三個人',
    status: 'playable',
    rTopic: '基本統計量 summary / sum / mean・向量加權評分・相依陷阱・出站折線警戒',
    brief: '22:04 七號電車進站前，前輩提奧多座位空著。妳接上耳機，替雨中的奧斯卡從三名持報紙的目標裡鎖定真正交貨人，並護送他擺脫跟蹤。',
  },
  {
    code: 'CH 02',
    title: '行李員',
    subtitle: '飯店失竊清冊',
    status: 'sealed',
    rTopic: 'data.frame 篩選・條件機率・列聯表交叉比對',
    brief: '籌碼牌裡的微型記憶卡指向飯店內線。交叉比對住客登記與班表紀錄，找出異常接觸時段。',
  },
  {
    code: 'CH 03',
    title: '潮線',
    subtitle: '藍廳賭桌稽核',
    status: 'wip',
    rTopic: '二項檢定 pbinom・replicate 蒙地卡羅模擬・異常勝率偵測',
    brief: '潛入海濱藍廳賭桌，從連勝紀錄中辨別究竟是手氣極佳，還是牌靴被人動過手腳。',
  },
  {
    code: 'CH 04',
    title: '兩位阿爾托博士',
    subtitle: '雙重身份與帳目殘差',
    status: 'sealed',
    rTopic: 'lm() 線性迴歸・殘差診斷・離群值定位',
    brief: '同一姓名出現在兩張港口通行證上。建立航次與報關重量的線性模型，抓出無法自圓其說的異常殘差。',
  },
  {
    code: 'CH 05',
    title: '捷徑',
    subtitle: '雙線攔截決策',
    status: 'sealed',
    rTopic: '假設檢定・型一與型二誤差權衡',
    brief: '在誤抓無辜與放走主謀之間，計算風險門檻，決定是否啟動全城攔截。',
  },
  {
    code: 'CH 06',
    title: '子午線',
    subtitle: '最終信賴區間',
    status: 'sealed',
    rTopic: '信賴區間估計・全案證據鏈綜合稽核',
    brief: '子午線號起錨前的最後一小時，將五章證據收束成無可辯駁的最終推論。',
  },
]

export function StartScreen() {
  const { go, gs, patch } = useEngine()
  const lab = useRLab()
  const [busy, setBusy] = useState(false)
  const [dossierOpen, setDossierOpen] = useState(false)
  const [selectedCh, setSelectedCh] = useState(0)
  useEffect(() => {
    if (!dossierOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDossierOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dossierOpen])

  const modes: [TimeMode, string, string][] = [
    ['standard', '標準', '思考時現場時鐘 1/10 流速；車門口補救 40 秒'],
    ['relaxed', '寬鬆', '1/20 流速；車門口補救 80 秒'],
    ['untimed', '不計時', '行動節拍：只有請求線索會推進時鐘'],
  ]
  const rModes: RMode[] = ['blocks', 'cloze', 'free']

  const launchCh1 = async () => {
    if (busy) return
    setBusy(true)
    await audio.unlock()
    go('COLD_OPEN')
  }

  const activeCh = CHAPTERS[selectedCh]

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#0D151D] select-none">
      {/* 全畫面微弱雨夜氛圍底層 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(65% 70% at 78% 36%, rgba(32,48,62,0.42) 0%, rgba(13,21,29,0.92) 68%, #0B1218 100%)',
        }}
      />
      <NoirAtmosphereCanvas intensity="light" layer="back" className="opacity-55" />

      {/* 左：完整未裁切的主視覺海報（精準 2:3 全高展示：同時完整看見艾達 Base R 三螢幕＋下方雨夜街景獨行者） */}
      <div
        className="relative h-full shrink-0"
        style={{ width: 'min(48vw, calc(100vh * 2 / 3))' }}
      >
        <LivingComicFrame
          src={ASSET.poster}
          aspect={1024 / 1536}
          crop={{ x: 0, y: 0, w: 1, h: 1 }}
          sway={SWAY.poster}
          lights={[{ x: 53.6, y: 61, r: 7, lo: 0.14, hi: 0.28 }]}
          rain="light"
          kenBurns={0.025}
          alt="《信賴區間》主視覺"
          className="h-full w-full"
          fallback={<Placeholder className="h-full w-full" label="主視覺海報" sub="1024×1536" file="key_art_poster.png" tone="dark" />}
        />
        {/* 右緣與上下柔順羽化，無縫溶入深墨藍電影底色 */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(13,21,29,0.18) 0%, rgba(13,21,29,0) 14%, rgba(13,21,29,0) 68%, rgba(13,21,29,0.72) 89%, #0D151D 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
          style={{ background: 'linear-gradient(0deg, #0D151D 0%, rgba(13,21,29,0) 100%)' }}
        />
      </div>

      {/* 子午線縱向參考細線（呼應行動代號：子午線） */}
      <div className="pointer-events-none relative hidden h-full w-px shrink-0 bg-gradient-to-b from-transparent via-[#C89A5B]/28 to-transparent md:block">
        <div className="absolute -left-2 top-8 origin-top-left rotate-90 whitespace-nowrap font-mono text-[9px] tracking-[0.35em] text-[#8FA1AB]/45">
          00° 00&apos; E // OPERATION MERIDIAN
        </div>
      </div>

      {/* 右：電影海報級全作主標題與精簡互動區 */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between px-[5vw] py-7 lg:px-[6.5vw] lg:py-9">
        {/* 頂部檔案狀態列 */}
        <div className="flex items-center justify-between font-mono text-[10.5px] tracking-[0.26em] text-[#8FA1AB]/75">
          <span className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rotate-45 bg-[#6E9481]" />
            HOFFEN ANALYTICS // ROOM 2304
          </span>
          <span className="hidden text-[#8FA1AB]/55 sm:inline">R 4.3 STATISTICAL ESPIONAGE</span>
        </div>

        {/* 核心標題主體（呈現整部作品，不寫死第一章） */}
        <motion.div
          className="my-auto max-w-[540px]"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex items-center gap-3 text-[12px] tracking-[0.55em] text-[#C89A5B]/90">
            <span className="h-px w-6 bg-[#C89A5B]/60" />
            <span>行動代號・子午線</span>
          </div>
          <h1
            className="font-serif-tc mt-3 text-[clamp(44px,5.8vw,74px)] font-bold leading-[1.06] tracking-[0.24em] text-[#ECE7DC]"
            style={{ textShadow: '0 8px 30px rgba(4,9,14,0.65)' }}
          >
            信賴區間
          </h1>
          <div className="mt-3 font-mono text-[12.5px] tracking-[0.48em] text-[#8FA1AB]">CONFIDENCE INTERVAL</div>

          <div className="mt-7 flex items-center gap-3">
            <div className="h-px w-16 bg-[#C89A5B]/75" />
            <div className="h-1 w-1 rotate-45 bg-[#C89A5B]/75" />
            <div className="h-px flex-1 bg-gradient-to-r from-[#2F404B] to-transparent" />
          </div>

          <p className="font-serif-tc sub-balance mt-5 text-[16px] leading-[1.85] text-[#D6CEBE]/90">
            在雨夜、情報與機率之間——
            <br />
            耳機與 R 分析終端，現在交到妳手上。
          </p>

          {/* 雙層行動按鈕：直接開始 ＋ 6 章節行動卷宗 */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              className="group relative inline-flex items-center gap-3 overflow-hidden border border-[#C89A5B]/65 bg-[#17232E]/90 px-8 py-3 text-[16px] tracking-[0.32em] text-[#ECE7DC] shadow-[0_10px_28px_rgba(4,9,14,0.55)] transition-all hover:border-[#C89A5B] hover:bg-[#223240] disabled:opacity-50"
              disabled={busy}
              data-testid="start-btn"
              onClick={launchCh1}
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C89A5B]/70 to-transparent" />
              <span>開始值班</span>
              <span className="text-[#C89A5B] transition-transform duration-200 group-hover:translate-x-1">▸</span>
            </button>

            <button
              className="inline-flex items-center gap-2 border border-[#2F404B] bg-[#111A22]/75 px-5 py-3 text-[14px] tracking-[0.22em] text-[#D6CEBE] transition-colors hover:border-[#4B616E] hover:bg-[#1C2935] hover:text-[#ECE7DC]"
              onClick={() => setDossierOpen(true)}
              data-testid="chapters-btn"
            >
              <span>行動卷宗</span>
              <span className="font-mono text-[11px] tracking-wider text-[#8FA1AB]">01 / 06</span>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#8FA1AB]/75">
            <span>建議佩戴耳機</span>
            <span className="text-[#2F404B]">|</span>
            <span>
              隨時按 <kbd className="kbd">Tab</kbd> 檢視便條
            </span>
            <span className="text-[#2F404B]">|</span>
            <span className="font-mono text-[10.5px] text-[#729684]">目前開放：CH 01 換座</span>
          </div>
        </motion.div>

        {/* 底部整合式偏好設定列（時間節奏 ＋ R 終端預設難度） */}
        <div className="border-t border-[#2F404B]/65 pt-3.5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px]">
            <div className="flex items-center gap-2" role="radiogroup" aria-label="無障礙時間">
              <span className="font-mono text-[10.5px] tracking-[0.2em] text-[#8FA1AB]/75">時間節奏</span>
              <div className="inline-flex border border-[#2F404B] bg-[#111A22]/90">
                {modes.map(([id, label, hint]) => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={gs.timeMode === id}
                    title={hint}
                    onClick={() => patch({ timeMode: id })}
                    className={`px-2.5 py-0.5 text-[11.5px] transition-colors ${
                      gs.timeMode === id ? 'bg-[#283743] text-[#ECE7DC]' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2" role="radiogroup" aria-label="R 終端預設模式">
              <span className="font-mono text-[10.5px] tracking-[0.2em] text-[#8FA1AB]/75">R 終端</span>
              <div className="inline-flex border border-[#2F404B] bg-[#111A22]/90">
                {rModes.map((m) => (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={lab.mode === m}
                    onClick={() => lab.setMode(m)}
                    className={`px-2.5 py-0.5 text-[11.5px] transition-colors ${
                      lab.mode === m ? 'bg-[#283743] text-[#ECE7DC]' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'
                    }`}
                  >
                    {MODE_LABEL[m]}
                    <span className="ml-0.5 text-[10px] opacity-65">{MODE_SUB[m]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-1.5 text-[11px] text-[#8FA1AB]/65">
            {modes.find((m) => m[0] === gs.timeMode)?.[2]}
          </div>
        </div>
      </div>

      {/* 6 章節行動卷宗抽屜（未來擴充多章節的正式入口） */}
      <AnimatePresence>
        {dossierOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-end bg-[#080E14]/72 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDossierOpen(false)}
          >
            <motion.aside
              role="dialog"
              aria-label="行動卷宗：章節選擇"
              className="flex h-full w-[min(640px,94vw)] flex-col border-l border-[#2F404B] bg-[#101820] shadow-2xl"
              initial={{ x: 48, opacity: 0.5 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 48, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              data-testid="chapter-dossier"
            >
              <div className="flex items-center justify-between border-b border-[#2F404B] px-6 py-4">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.3em] text-[#C89A5B]">CASE ARCHIVE // 行動卷宗</div>
                  <div className="font-serif-tc mt-0.5 text-[20px] tracking-[0.18em] text-[#ECE7DC]">子午線計畫・全六章</div>
                </div>
                <button className="btn !px-3" onClick={() => setDossierOpen(false)} aria-label="關閉卷宗">
                  關閉 ×
                </button>
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[220px_1fr]">
                {/* 左：6 章目錄 */}
                <div className="border-b border-[#2F404B] bg-[#0D141B] p-3 md:border-b-0 md:border-r">
                  <div className="space-y-1">
                    {CHAPTERS.map((ch, idx) => {
                      const sel = idx === selectedCh
                      const open = ch.status === 'playable'
                      return (
                        <button
                          key={ch.code}
                          onClick={() => setSelectedCh(idx)}
                          className={`flex w-full items-center justify-between border px-3 py-2.5 text-left transition-colors ${
                            sel
                              ? 'border-[#C89A5B]/70 bg-[#1B2733] text-[#ECE7DC]'
                              : 'border-transparent bg-transparent text-[#8FA1AB] hover:border-[#2F404B] hover:bg-[#141E28] hover:text-[#D6CEBE]'
                          }`}
                        >
                          <div>
                            <div className="font-mono text-[10px] tracking-[0.2em] opacity-75">{ch.code}</div>
                            <div className="font-serif-tc text-[15px] tracking-[0.12em]">{ch.title}</div>
                          </div>
                          <span
                            className={`font-mono text-[9.5px] tracking-wider ${
                              open ? 'text-[#6E9481]' : ch.status === 'wip' ? 'text-[#C89A5B]/80' : 'text-[#8FA1AB]/45'
                            }`}
                          >
                            {open ? 'OPEN' : ch.status === 'wip' ? 'NEXT' : 'SEALED'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 右：單章案情詳情 */}
                <div className="flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] tracking-[0.3em] text-[#C89A5B]">{activeCh.code}</span>
                      <span
                        className={`border px-2 py-0.5 font-mono text-[10px] tracking-[0.2em] ${
                          activeCh.status === 'playable'
                            ? 'border-[#6E9481]/60 bg-[#3E6B53]/20 text-[#9fc3a9]'
                            : activeCh.status === 'wip'
                              ? 'border-[#C89A5B]/50 bg-[#C89A5B]/10 text-[#C89A5B]'
                              : 'border-[#2F404B] text-[#8FA1AB]/70'
                        }`}
                      >
                        {activeCh.status === 'playable' ? '可立即值班' : activeCh.status === 'wip' ? '擴充開發中' : '檔案封存中'}
                      </span>
                    </div>
                    <h2 className="font-serif-tc mt-2 text-[28px] font-bold tracking-[0.18em] text-[#ECE7DC]">{activeCh.title}</h2>
                    <div className="mt-1 text-[13px] tracking-[0.2em] text-[#8FA1AB]">{activeCh.subtitle}</div>
                    <div className="my-4 h-px bg-[#2F404B]" />
                    <p className="font-serif-tc text-[15px] leading-[1.85] text-[#D6CEBE]">{activeCh.brief}</p>

                    <div className="mt-5 border border-[#2F404B] bg-[#141E28] p-3.5">
                      <div className="font-mono text-[10px] tracking-[0.24em] text-[#729684]">R STATISTICAL MODULE // 本章 R 語法</div>
                      <div className="mt-1.5 font-mono text-[12px] leading-relaxed text-[#8EB0B8]">{activeCh.rTopic}</div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[#2F404B]/70 pt-4">
                    {activeCh.status === 'playable' ? (
                      <button
                        className="r-run !px-6 !py-2 !font-sans !text-[14px] !tracking-[0.22em]"
                        disabled={busy}
                        onClick={launchCh1}
                        data-testid="dossier-launch"
                      >
                        啟動 {activeCh.code}・{activeCh.title} ▸
                      </button>
                    ) : (
                      <div className="text-[12px] text-[#8FA1AB]/75">此章節將於後續擴充開放，請先完成 CH 01 換座。</div>
                    )}
                  </div>
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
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
        try {
          localStorage.setItem(SEEN_KEY, '1')
        } catch {
          /* private mode */
        }
        await s.wait(300)
        setChapter(true)
        return
      }
      setStep(4)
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
            CH-04 // NO RESPONSE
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
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月19日 星期四 21:58 霍芬</div>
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

function ComicCell({ show, style, clip, children, delay = 0, testid }: { show: boolean; style: CSSProperties; clip: string; children: ReactNode; delay?: number; testid?: string }) {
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

function PaperTag({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`absolute bg-[#DBD3C3]/92 px-2.5 py-0.5 text-[12.5px] tracking-[0.12em] text-[#1D252D] shadow-md ${className}`} style={{ fontFamily: 'var(--font-serif)' }}>
      {children}
    </div>
  )
}

export function ChapterCard() {
  const { go } = useEngine()
  const HOLD = 3200 // 完全清晰的停留時間；前後各加淡入 0.6s、淡出 0.5s
  const TOTAL = HOLD + 1100
  useSequence(async (s) => {
    await s.wait(TOTAL)
    go('HUB_ARRIVE')
  }, [])
  return (
    <div className="flex h-screen cursor-pointer items-center justify-center" style={{ background: DARK }} onClick={() => go('HUB_ARRIVE')} title="點擊繼續">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: TOTAL / 1000, times: [0, 600 / TOTAL, (600 + HOLD) / TOTAL, 1] }} className="text-center">
        <div className="font-serif-tc text-[44px] font-bold tracking-[0.4em] text-[#E4DFD4]">換座</div>
        <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">CHANGING SEATS</div>
        <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
        <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月19日 星期四 21:58 霍芬</div>
      </motion.div>
      <div className="absolute bottom-6 right-8 text-[11px] tracking-widest text-[#8FA1AB]/50">點擊略過</div>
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
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 3, times: [0, 0.25, 0.8, 1] }} className="text-center">
        <div className="font-serif-tc text-5xl font-bold tracking-[0.35em] text-[#E4DFD4]">信賴區間</div>
        <div className="mt-3 text-[15px] tracking-[0.5em] text-[#8FA1AB]">CONFIDENCE INTERVAL</div>
      </motion.div>
    </div>
  )
}
