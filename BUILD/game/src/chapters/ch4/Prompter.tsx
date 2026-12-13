// CH4 右欄：雙對手狀態條（零冰冷數字）、三排詞塊提詞器（主張／數字／保留語＋硬・穩・軟刻度）、微即時窗口倒數。
import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { WEIGHT_ZH, faceOf, hedgeWeight, postureOf } from './core'
import type { Win } from './core'
import { Ch4Portrait } from './Plates'

// ----------------------------------------------------------------- 詞塊內容（V2 SP4A 各窗；份量由 core.CHIP_RULES 判定）
export interface WinText {
  title: string
  waiting: '薩賓娜' | '夫人' | '少校'
  A: [string, string, string]
  N: [string, string, string]
  H: [string, string, string]
}
export const WIN_TEXT: Record<Win | 'B0', WinText> = {
  B0: {
    title: '暖身：她讀過博士的論文',
    waiting: '薩賓娜',
    A: ['謝謝妳讀到最後', '那篇的資料很髒', '我不太記得了'],
    N: ['百分之十四的船在觀察結束前還沒出事', '1998 到 2018', '（不加數字）'],
    H: ['審稿人比我更討厭它', '（不加）', '我可能記錯'],
  },
  B1: {
    title: 'S1 效能宣稱：零誤報',
    waiting: '夫人',
    A: ['零誤報不等於沒有誤報', '敏感度很漂亮', '樣本太小，全部不算'],
    N: ['三百個裡零個，上限大約百分之一', '0.93 是三百個抓到兩百七十九', '誤報率 0.2%'],
    H: ['以三百個樣本來說', '（不加）', '不過我也不敢說'],
  },
  B4: {
    title: 'S3 混淆矩陣：它告訴她什麼',
    waiting: '薩賓娜',
    A: ['它告訴她排名很強，不告訴她門檻的代價', '它不告訴她被點名的人有幾成是真的', '它什麼都沒告訴她'],
    N: ['兩個門檻都是三百個裡零個誤報', '從 0.5 到 0.8，多漏八個人', '精確度 1.000'],
    H: ['就像少校一開始問的事前機率', '在這份驗證集上', '不過這些都很難說'],
  },
  B5W: {
    title: 'S4 校準：夫人該在乎哪一個',
    waiting: '薩賓娜',
    A: ['保險業要校準，她要拿機率去乘錢', '鑑別就夠了', '問她中間為什麼是空的'],
    N: ['0.97 在千分之五的世界裡，大約是 0.14', '0.2 到 0.6 之間，一個人都沒有', 'Brier 0.035 很好'],
    H: ['前提是這張圖畫在一半一半的樣本上', '我只是好奇', '（不加）'],
  },
  B6: {
    title: 'S5 個案：0.5 還是 0.8',
    waiting: '夫人',
    A: ['保險業用 0.5', '用 0.8，比較保守', '這張表看不出來'],
    N: ['每年多抓一個多，1.35 人乘 120 萬是 162 萬', '就算 0.5 的誤報碰到上限百分之一，0.5 還是便宜', 'PPV 1.000，所以兩個都好'],
    H: ['我會簽名', '前提是她的客戶長得像那三百個負例', '不過這要看很多因素'],
  },
  B7: {
    title: 'S6 外部驗證：註腳',
    waiting: '薩賓娜',
    A: ['這不是外部驗證', '0.968 很漂亮', '給我看表格'],
    N: ['五折交叉驗證', 'n 等於 600，跟驗證集同一批人', '0.968 比 0.973 低'],
    H: ['除非我看錯註腳', '恕我直言', '不過我可能太挑剔了'],
  },
  B10: {
    title: '四萬塊的問題',
    waiting: '薩賓娜',
    A: ['誤報率是負例決定的，她的負例不是商務旅客', '模型很好，問題只在門檻', '紅隼在她的客戶身上不能用'],
    N: ['三百個負例全是一般商務旅客', '零誤報的上界約百分之一', '0.968'],
    H: ['這是外部效度的問題', '在她的客戶身上，沒有人量過', '（不加）'],
  },
}
const B0_WEIGHTS = [1, 0, 2]

// ----------------------------------------------------------------- 對手狀態條
function Bar({ v }: { v: number }) {
  return (
    <div className="relative mt-1 h-[3px] bg-[#1E2A33]">
      <motion.div className="absolute inset-y-0 left-0" style={{ background: 'linear-gradient(90deg, #3E5260, #8A7563 55%, #9B4A45)' }} initial={false} animate={{ width: `${Math.max(3, (v / 95) * 100)}%` }} transition={{ duration: 0.6 }} />
      <div className="absolute -top-[3px] h-[9px] w-px bg-[#D6CEBE]/30" style={{ left: `${(40 / 95) * 100}%` }} />
      <div className="absolute -top-[3px] h-[9px] w-px bg-[#D6CEBE]/30" style={{ left: `${(70 / 95) * 100}%` }} />
    </div>
  )
}
export function OpponentBars({ S, D, E, speaking, compact = false }: { S: number; D: number; E: number; speaking?: 'SABINE' | 'DASK' | null; compact?: boolean }) {
  return (
    <div className={compact ? 'grid shrink-0 grid-cols-2 gap-1.5' : 'flex shrink-0 flex-col gap-1.5'} data-testid="ch4-opponents">
      {(
        [
          ['sabine', '薩賓娜', S, postureOf(E), speaking === 'SABINE'],
          ['dask', '達斯克少校', D, null, speaking === 'DASK'],
        ] as const
      ).map(([id, name, v, posture, hi]) => (
        <div key={id} className={`flex items-center gap-1.5 bg-[#111820]/85 ${compact ? 'px-1.5 py-1' : 'px-2 py-1.5'}`} style={hi ? { boxShadow: 'inset 0 0 0 1px rgba(200,154,91,0.5)' } : undefined} data-opponent={id} data-face={faceOf(v)}>
          <Ch4Portrait id={id} className={compact ? 'h-8 w-8 shrink-0' : 'h-10 w-10 shrink-0'} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-1">
              <span className={`truncate font-serif-tc ${compact ? 'text-[11px] tracking-[0.06em]' : 'text-[12px] tracking-[0.16em]'} text-[#E4DFD4]`}>{compact && id === 'dask' ? '達斯克' : name}</span>
              <span className={`shrink-0 font-serif-tc ${compact ? 'text-[10.5px]' : 'text-[12px]'} text-[#C8A679]`}>{faceOf(v)}</span>
            </div>
            <Bar v={v} />
            {posture && !compact && <div className="mt-0.5 font-serif-tc text-[10.5px] text-[#8E9BA3]">{posture}</div>}
          </div>
        </div>
      ))}
    </div>
  )
}

// ----------------------------------------------------------------- 倒數條
export function Countdown({ deadline }: { deadline: { at: number; total: number } }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [])
  const left = Math.max(0, deadline.at - now)
  return (
    <div className="flex items-center gap-2" data-testid="ch4-countdown">
      <div className="h-[4px] flex-1 bg-[#1E2A33]">
        <div className="h-full bg-[#C8A679]" style={{ width: `${(left / deadline.total) * 100}%`, transition: 'width 100ms linear' }} />
      </div>
      <span className="font-mono text-[11px] tabular text-[#8E9BA3]">{Math.ceil(left / 1000)}</span>
    </div>
  )
}

// ----------------------------------------------------------------- 微即時窗口
export interface MicroReq {
  prompt: string
  options: { id: string; label: string; sub?: string }[]
  deadline: { at: number; total: number } | null
}
export function MicroPanel({ req, onPick }: { req: MicroReq; onPick: (id: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5" data-testid="ch4-micro">
      <div className="font-serif-tc text-[12.5px] leading-snug text-[#E4DFD4]">{req.prompt}</div>
      {req.deadline && <Countdown deadline={req.deadline} />}
      {req.options.map((o) => (
        <button
          key={o.id}
          className="choice choice-accent"
          onClick={() => {
            audio.uiTick()
            onPick(o.id)
          }}
          data-micro={o.id}
        >
          <div>{o.label}</div>
          {o.sub && <div className="text-[11px] text-[#8FA1AB]">{o.sub}</div>}
        </button>
      ))}
    </motion.div>
  )
}

// ----------------------------------------------------------------- 三排詞塊提詞器
export interface ComposeReq {
  win: Win | 'B0'
  deadline: { at: number; total: number } | null
  stallLeft: number
  tableOpen: boolean
  canAskTable: boolean
  /** B6：可加問七個特徵 */
  extraAsk?: string
}
export type ComposeOut = { kind: 'send'; a: number; n: number; h: number } | { kind: 'stall' } | { kind: 'table' } | { kind: 'extra' }
const ROW_ZH = { A: '主張', N: '數字', H: '保留語' } as const
export function ChipComposer({ req, onOut, extraUsed }: { req: ComposeReq; onOut: (o: ComposeOut) => void; extraUsed?: boolean }) {
  const t = WIN_TEXT[req.win]
  const [pick, setPick] = useState<{ A: number | null; N: number | null; H: number | null }>({ A: null, N: null, H: null })
  useEffect(() => setPick({ A: null, N: null, H: null }), [req.win])
  const w = pick.H === null ? null : req.win === 'B0' ? B0_WEIGHTS[pick.H - 1] : hedgeWeight(req.win, pick.H)
  const ready = pick.A !== null && pick.N !== null && pick.H !== null
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1" data-testid="ch4-composer" data-win={req.win}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate font-serif-tc text-[12.5px] text-[#E4DFD4]">{t.title}</span>
        <span className="shrink-0 bg-[#2A3742] px-1.5 py-px font-serif-tc text-[11px] text-[#E9D9B4]" data-testid="ch4-waiting">
          在等：{t.waiting}
        </span>
      </div>
      {req.deadline && <Countdown deadline={req.deadline} />}
      {(['A', 'N', 'H'] as const).map((row) => (
        <div key={row} className="flex flex-col gap-[2px]">
          <span className="font-serif-tc text-[10px] tracking-[0.26em] text-[#8E9BA3]">{ROW_ZH[row]}</span>
          {t[row].map((txt, i) => (
            <button
              key={i}
              className={`btn !justify-start !px-2 !py-[2px] text-left !text-[11px] !leading-tight ${pick[row] === i + 1 ? 'btn-on' : ''}`}
              onClick={() => {
                audio.uiTick()
                setPick((p) => ({ ...p, [row]: i + 1 }))
              }}
              data-chip={`${row}${i + 1}`}
            >
              <span className="line-clamp-2">{txt}</span>
            </button>
          ))}
        </div>
      ))}
      <div className="flex items-center justify-center gap-3 py-0 font-serif-tc text-[11.5px]" data-testid="ch4-tone">
        {WEIGHT_ZH.map((z, i) => (
          <span key={z} className={w === i ? 'text-[#E9D9B4]' : 'text-[#4A5862]'}>
            {z}
            {i < 2 && <span className="ml-3 text-[#4A5862]">・</span>}
          </span>
        ))}
      </div>
      <button className="choice choice-accent !py-1 text-center !text-[12.5px]" disabled={!ready} onClick={() => ready && onOut({ kind: 'send', a: pick.A!, n: pick.N!, h: pick.H! })} data-testid="ch4-send">
        送出給奧斯卡
      </button>
      {req.win !== 'B0' && (
        <div className="grid grid-cols-2 gap-1">
          <button className="btn !px-1 !py-1 !text-[11px]" disabled={req.stallLeft <= 0} onClick={() => onOut({ kind: 'stall' })} data-testid="ch4-stall">
            換個說法（拖延 剩{req.stallLeft}次）
          </button>
          <button className="btn !px-1 !py-1 !text-[11px]" disabled={!req.canAskTable} onClick={() => onOut({ kind: 'table' })} data-testid="ch4-ask-table">
            {req.tableOpen ? '表格已經打開' : '給我看表格'}
          </button>
          {req.extraAsk && (
            <button className="btn col-span-2 !px-1 !py-1 !text-[11px]" disabled={extraUsed} onClick={() => onOut({ kind: 'extra' })} data-testid="ch4-extra-ask">
              {req.extraAsk}
            </button>
          )}
          <button className="btn col-span-2 !px-1 !py-0.5 !text-[11px] opacity-60" disabled title="表格還沒打開">
            收尾（表格還沒打開）
          </button>
        </div>
      )}
    </motion.div>
  )
}
