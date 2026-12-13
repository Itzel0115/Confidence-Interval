/* CH5 工作站左欄面板：ModelLabPanel（B02 拆解）、Doc20Card（B04 預算室公文）、RegionCard（B05 港區基率）、
   HashPanel（B06 示範名單雜湊）、CarWatchPanel（B15 樓下的車）、BlueRoomPanel（B07 藍廳）、FinkScalePanel（B09 天平）、
   MimicTabletPanel（B11 克羅爾補登）、DrawerNote（B10 抽屜便條）。所有數值讀自 sp5_truth.json。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { crc32Hex } from './crc32'
import { FEATURE_ZH, sp5 } from './data'
import type { Row } from './data'
import { Ch5Plate } from './Plates'

const WINE = '#6B2F2C'
const GREEN = '#3E6B53'
const AMBER = '#B87333'
const BRASS = '#C89A5B'
const f3 = (x: number) => x.toFixed(3)

/* ----------------------------------------------------------------- 共用外框 */
export function PanelFrame({ title, code, children, right, testid }: { title: string; code?: string; children: ReactNode; right?: ReactNode; testid?: string }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 bg-[#111A22]/92 p-3 shadow-[inset_0_0_0_1px_rgba(200,154,91,0.16)]" data-testid={testid}>
      <div className="flex shrink-0 items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.22em] text-[#E4DFD4]">{title}</span>
          {code && <span className="font-mono text-[11px] text-[#C89A5B]">{code}</span>}
        </div>
        {right}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>
    </div>
  )
}
function Paper({ title, code, children, tilt = -0.6, className = '' }: { title: string; code: string; children: ReactNode; tilt?: number; className?: string }) {
  return (
    <div className={`paper-sheet relative px-4 py-3 text-[#242D35] shadow-[0_16px_34px_rgba(0,0,0,0.55)] ${className}`} style={{ background: '#E8E0CF', transform: `rotate(${tilt}deg)` }} data-doc={code}>
      <div className="flex items-baseline justify-between pb-1.5" style={{ boxShadow: '0 1px 0 rgba(36,45,53,0.2)' }}>
        <span className="font-serif-tc text-[13.5px] font-bold tracking-[0.2em]">{title}</span>
        <span className="font-mono text-[10.5px] text-[#7A2926]">{code}</span>
      </div>
      <div className="mt-2 font-serif-tc text-[12.5px] leading-[1.7]">{children}</div>
    </div>
  )
}
function Bar({ value, color, label, sub, max = 1 }: { value: number; color: string; label: string; sub?: string; max?: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[86px] shrink-0 truncate font-serif-tc text-[11.5px] text-[#B9C2C7]">{label}</span>
      <div className="relative h-[10px] flex-1 bg-[#0B1117]">
        <motion.div className="absolute inset-y-0 left-0" style={{ background: color }} animate={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%` }} transition={{ duration: 0.45 }} />
      </div>
      <span className="w-[54px] shrink-0 text-right font-mono text-[11.5px] tabular text-[#E4DFD4]">{sub ?? f3(value)}</span>
    </div>
  )
}

/* ----------------------------------------------------------------- B02 ModelLabPanel */
export function ModelLabPanel({
  partial,
  mask,
  onToggle,
  labelSrc,
  onLabelSrc,
  found,
}: {
  partial: boolean
  mask: number
  onToggle: (bit: number) => void
  labelSrc: boolean
  onLabelSrc: () => void
  found: { r1: boolean; r2: boolean }
}) {
  const t = sp5()
  const rows = useMemo(() => t.excerpt.map((r) => t.rows[r - 1]).filter(Boolean) as Row[], [t])
  const auc = t.ablation.find((a) => a.mask === mask)?.auc ?? t.kestrel.auc
  const posMean = useMemo(() => t.rows.filter((r) => r[8] === 1).reduce((s, r) => s + r[9], 0) / 300, [t])
  const negMean = useMemo(() => t.rows.filter((r) => r[8] === 0).reduce((s, r) => s + r[9], 0) / 300, [t])
  const p = t.partial.p266
  return (
    <PanelFrame
      title="紅隼驗證表"
      code={partial ? `擷取前 ${p.n} 名・其餘由投影片補齊` : '600 列・11 欄'}
      testid="ch5-model-lab"
      right={
        <button
          className={`btn !px-2 !py-0.5 !text-[11px] ${labelSrc ? 'btn-on' : ''}`}
          onClick={() => {
            audio.uiTick()
            onLabelSrc()
          }}
          data-testid="ch5-more-cols"
        >
          {labelSrc ? '已顯示 label_src' : '更多欄位'}
        </button>
      }
    >
      <div className="@container">
      <div className="grid gap-3 @2xl:grid-cols-[1.15fr_1fr]">
      <div className="min-w-0">
      <div className="overflow-hidden bg-[#0B1117]/80">
        <table className="w-full font-mono text-[11px] tabular text-[#C9D0D4]">
          <thead>
            <tr className="text-[10px] text-[#8E9BA3]">
              <th className="px-1.5 py-1 text-left">row</th>
              <th className="px-1.5 text-right">gv7_n</th>
              <th className="px-1.5 text-right">trips</th>
              <th className="px-1.5 text-right">oneway</th>
              <th className="px-1.5 text-right">lead</th>
              <th className="px-1.5 text-right">label</th>
              <th className="px-1.5 text-right">score</th>
              {labelSrc && <th className="px-1.5 text-right text-[#C89A5B]">label_src</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="odd:bg-[#111A22]/60" data-row={r[0]} style={partial && r[10] > p.n ? { opacity: 0.5, fontStyle: 'italic' } : undefined} data-rebuilt={partial && r[10] > p.n ? 1 : 0}>
                <td className="px-1.5 py-[2px]">{r[0]}</td>
                <td className="px-1.5 text-right" style={{ color: found.r1 ? (r[1] > 0 ? '#E8A87C' : '#6F7C84') : undefined, fontWeight: found.r1 && r[1] > 0 ? 700 : 400 }}>
                  {r[1]}
                </td>
                <td className="px-1.5 text-right">{r[2]}</td>
                <td className="px-1.5 text-right">{r[3].toFixed(2)}</td>
                <td className="px-1.5 text-right">{r[5]}</td>
                <td className="px-1.5 text-right">{r[8]}</td>
                <td className="px-1.5 text-right" style={{ color: r[9] >= 0.8 ? '#E4DFD4' : '#7F8B92' }}>
                  {f3(r[9])}
                </td>
                {labelSrc && <td className="px-1.5 text-right text-[#C89A5B]">{r[11] || '·'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {partial && <div className="mt-1 font-serif-tc text-[11px] text-[#8E9BA3]">斜體淡字：名次在 {p.n} 名之後、由投影片 ROC 與附錄頁推回的列。</div>}
      <div className="mt-2 grid grid-cols-2 gap-2 font-serif-tc text-[12px] text-[#B9C2C7]">
        <div className="bg-[#0B1117]/70 px-2 py-1.5">
          <div className="text-[10.5px] tracking-[0.2em] text-[#8E9BA3]">正例 300・平均分數</div>
          <div className="font-mono text-[17px] tabular text-[#E4DFD4]">{f3(posMean)}</div>
        </div>
        <div className="bg-[#0B1117]/70 px-2 py-1.5">
          <div className="text-[10.5px] tracking-[0.2em] text-[#8E9BA3]">負例 300・平均分數</div>
          <div className="font-mono text-[17px] tabular text-[#E4DFD4]">{f3(negMean)}</div>
        </div>
      </div>
      {found.r1 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 bg-[#2A1D1B]/80 px-2.5 py-1.5 font-serif-tc text-[12.5px] text-[#F0E6D6]" data-testid="ch5-obs1">
          負例 {t.r1.neg_gv + t.r1.neg_nogv} 人裡有 GV-7 的是 <b className="font-mono">{t.r1.neg_gv}</b>；正例裡是 <b className="font-mono">{t.r1.pos_gv}</b>。分數在第 {t.kestrel.cliff.rank_hi} 與 {t.kestrel.cliff.rank_lo} 名之間從 {f3(t.kestrel.cliff.score_hi)} 掉到 {f3(t.kestrel.cliff.score_lo)}。
        </motion.div>
      )}

      </div>
      <div className="min-w-0">
      {!partial ? (
        <div className="mt-3 @2xl:mt-0" data-testid="ch5-ablation">
          <div className="flex items-baseline justify-between">
            <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#C8A679]">特徵開關・消融 AUC</span>
            <motion.span key={auc} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="font-mono text-[24px] tabular" style={{ color: auc < 0.8 ? '#E8A87C' : '#F0E9DC' }} data-testid="ch5-ablation-auc">
              {f3(auc)}
            </motion.span>
          </div>
          <div className="relative mt-1 h-[8px] bg-[#0B1117]">
            <motion.div className="absolute inset-y-0 left-0" style={{ background: auc < 0.8 ? WINE : GREEN }} animate={{ width: `${((auc - 0.5) / 0.5) * 100}%` }} />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-[#6F7C84]">
            <span>0.5 擲硬幣</span>
            <span>1.0</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {t.features.map((f, j) => {
              const on = !(mask >> j & 1)
              return (
                <button
                  key={f}
                  className={`choice !py-1 !text-[11.5px] ${on ? 'choice-accent' : ''}`}
                  onClick={() => {
                    audio.uiTick()
                    onToggle(j)
                  }}
                  data-feature={f}
                  data-on={on ? 1 : 0}
                >
                  <span className="relative inline-block h-[12px] w-[22px] shrink-0 rounded-full align-middle" style={{ background: on ? GREEN : '#3A4650' }} aria-label={on ? '開' : '關'}>
                    <span className="absolute top-[2px] h-[8px] w-[8px] rounded-full bg-[#E4DFD4] transition-all" style={{ left: on ? 12 : 2 }} />
                  </span>
                  <span className="ml-2" style={{ textDecoration: on ? undefined : 'line-through', opacity: on ? 1 : 0.6 }}>{FEATURE_ZH[f]}</span>
                </button>
              )
            })}
          </div>
          {found.r2 && (
            <div className="mt-2 font-serif-tc text-[11.5px] text-[#8E9BA3]">
              排列重要度：{t.imp.map((x) => `${FEATURE_ZH[x.feature]} ${x.perm_drop.toFixed(3)}`).join('，')}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 @2xl:mt-0" data-testid="ch5-partial-roc">
          <div className="font-serif-tc text-[12px] tracking-[0.2em] text-[#C8A679]">投影片 ROC 重建・斷崖下限推論</div>
          <div className="mt-1 font-serif-tc text-[12px] leading-relaxed text-[#B9C2C7]">
            截到的 {p.n} 列全是正例，分數 {f3(p.min_score)} 到 {f3(p.max_score)}；沒有負例，表上算不出消融。簡報 ROC 頁仍寫著 {f3(t.kestrel.auc)}。
          </div>
          <div className="mt-2 space-y-1.5">
            <Bar label="GV-7 斷崖份量" value={t.partial.cliff_weight} max={7} color={WINE} sub={t.partial.cliff_weight.toFixed(2)} />
            <Bar label="其餘六欄合計" value={p.other_range ?? 0} max={7} color={GREEN} sub={(p.other_range ?? 0).toFixed(2)} />
          </div>
          <div className="mt-2 font-serif-tc text-[11.5px] text-[#8E9BA3]">只有一筆 GV-7 的人，最低分數下限 {f3(p.lower_g1 ?? 0)}：一個帳戶代碼就把人推過一半。</div>
        </div>
      )}
      </div>
      </div>
      </div>
    </PanelFrame>
  )
}

/* ----------------------------------------------------------------- B04 Doc20Card */
const GV7_SUBS = ['海關總署', '外交部', '農業部', '財政部', '交通部', '衛生部', '教育部', '內政部', '經濟部', '文化部', '環境部', '勞動部', '司法部']
export function Doc20Card({ stage }: { stage: 0 | 1 | 2 }) {
  return (
    <PanelFrame title="灰鷗商旅企業介面" code="GV-7" testid="ch5-doc20">
      <div className="grid grid-cols-[1fr_1.25fr] gap-3">
        <div className="bg-[#0B1117]/80 p-2 font-mono text-[11px] text-[#B9C2C7]" data-testid="ch5-gv7-subs">
          <div className="mb-1 font-serif-tc text-[11px] tracking-[0.2em] text-[#8E9BA3]">中央政府框架合約・子帳 14</div>
          {GV7_SUBS.map((n, i) => (
            <div key={n} className="flex justify-between py-[1px]">
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span className="font-serif-tc">{n}</span>
            </div>
          ))}
          <motion.div className="mt-0.5 flex justify-between bg-[#6B2F2C]/70 px-1 py-[1px] text-[#F5E9DA]" animate={{ opacity: [0.7, 1, 0.7] }} transition={{ repeat: Infinity, duration: 2.2 }}>
            <span>14</span>
            <span>BUD-04X 掩護差旅・第四處</span>
          </motion.div>
        </div>
        <AnimatePresence>
          {stage >= 1 && (
            <motion.div initial={{ opacity: 0, y: 10, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }}>
              <Paper title="預算室函" code="DOC-20">
                <div className="text-[11.5px] text-[#4F5A62]">兩年前九月十九日・副預算官 漢娜・薩斯 決行</div>
                <div className="mt-1">主旨：各部會差旅訂位併入灰鷗商旅中央政府框架合約帳戶 GV-7。</div>
                <div>說明：原三家旅行社服務費平均 9.0%，併入後 8.0%，節省 11.1%。</div>
                <div className="mt-1.5 bg-[#E8C766]/40 px-1">附件二第九條：子帳得以「舊紀錄匯入工具」補登過往訂位。</div>
                {stage >= 2 && (
                  <motion.div className="absolute bottom-3 right-3 rotate-[-8deg] px-2 py-0.5 font-serif-tc text-[13px] font-bold tracking-[0.2em] text-[#8B2B24]" style={{ boxShadow: 'inset 0 0 0 2px rgba(139,43,36,0.7)' }} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 0.9 }} data-testid="ch5-stamp">
                    9/22 擬：存查
                  </motion.div>
                )}
                <div className="mt-1.5 pb-6 text-[11px] text-[#4F5A62]">收文：第四處 行政秘書</div>
              </Paper>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {stage >= 2 && (
        <motion.div className="mt-4 flex items-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <motion.div className="-rotate-3 bg-[#E8C766] px-3 py-2 font-mono text-[18px] font-bold text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.55)]" initial={{ y: -16 }} animate={{ y: 0 }} data-testid="ch5-gv7-note">
            GV-7
          </motion.div>
          <span className="font-serif-tc text-[12px] text-[#B9C2C7]">釘上情報牆：為了省百分之一的服務費，全處外勤共用一個標籤。</span>
        </motion.div>
      )}
    </PanelFrame>
  )
}

/* ----------------------------------------------------------------- B05 RegionCard */
export function RegionCard({ revealed }: { revealed: boolean }) {
  const t = sp5()
  const dots = t.region_gv7
  return (
    <PanelFrame title="港區 GV-7 持有者" code={`${t.region.holders} 人`} testid="ch5-region">
      <div className="grid grid-cols-[repeat(17,minmax(0,20px))] justify-center gap-[6px] bg-[#0B1117]/80 p-4">
        {dots.map((d, i) => {
          const ours = d[0] === 'ours'
          const flagged = d[2] === 1
          const color = !revealed ? '#3A4650' : flagged ? (ours ? WINE : AMBER) : '#56626B'
          return (
            <motion.div
              key={i}
              className="aspect-square rounded-full"
              style={{ background: color, boxShadow: revealed && flagged ? `0 0 0 1px ${ours ? '#B5514A' : '#E0A060'}` : undefined }}
              initial={false}
              animate={{ scale: revealed && flagged ? [1, 1.25, 1] : 1 }}
              transition={{ delay: revealed ? (i % 17) * 0.02 : 0 }}
              data-group={d[0]}
              data-flag={d[2]}
            />
          )
        })}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 font-serif-tc text-[12px]">
        <div className="bg-[#0B1117]/70 px-2 py-1.5">
          <div className="text-[10.5px] text-[#8E9BA3]">被點名</div>
          <div className="font-mono text-[18px] tabular text-[#E4DFD4]">{revealed ? t.region.flagged : '?'}</div>
        </div>
        <div className="bg-[#0B1117]/70 px-2 py-1.5">
          <div className="flex items-center gap-1.5 text-[10.5px] text-[#8E9BA3]">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: WINE }} />
            我們的外勤
          </div>
          <div className="font-mono text-[18px] tabular text-[#E4DFD4]">{revealed ? t.region.flag_ours : t.region.ours_hold}</div>
        </div>
        <div className="bg-[#0B1117]/70 px-2 py-1.5">
          <div className="flex items-center gap-1.5 text-[10.5px] text-[#8E9BA3]">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: AMBER }} />
            無辜公務員
          </div>
          <div className="font-mono text-[18px] tabular text-[#E4DFD4]">{revealed ? t.region.flag_civil : t.region.civil_hold}</div>
        </div>
      </div>
      {revealed && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 font-serif-tc text-[12.5px] text-[#F0E6D6]" data-testid="ch5-ppv">
          陽性預測值 <b className="font-mono">{t.region.flag_ours} / {t.region.flagged} = {f3(t.region.ppv)}</b>：被點名的人裡，三個只有一個是我們的人。
        </motion.div>
      )}
    </PanelFrame>
  )
}

/* ----------------------------------------------------------------- B06 HashPanel */
type Tok = { v: string; kind: 'sur' | 'given' | 'date' }
const TOKENS: Tok[] = [
  { v: 'LIND', kind: 'sur' },
  { v: 'OSCAR', kind: 'given' },
  { v: 'OSKAR', kind: 'given' },
  { v: '1972-06-02', kind: 'date' },
  { v: '02-06-1972', kind: 'date' },
  { v: '1972/06/02', kind: 'date' },
]
export interface HashTry {
  key: string
  hex: string
  hits: number
  hint: string
}
function hashHint(slots: Tok[], lower: boolean, spaced: boolean): string {
  if (slots.length < 3) return '三格都要填：姓、名、出生日期。'
  if (slots[0].kind !== 'sur' || slots[1].kind !== 'given' || slots[2].kind !== 'date') return '米洛：「建檔規則是姓在前，然後名，最後日期。順序換了，碼就全換了。」'
  if (lower) return '米洛：「灰鷗的旅客鍵全是英文大寫。」'
  if (spaced) return '米洛：「直線兩邊沒有空白，一個空白也會讓碼對不上。」'
  if (slots[2].v !== '1972-06-02') return '米洛：「日期是 ISO 格式：年、月、日，中間用短橫。」'
  if (slots[1].v === 'OSKAR') return '米洛：「人事卡是手寫的本地拼法，灰鷗照護照拼。」'
  return '米洛：「再對一次建檔規則。」'
}
export function HashPanel({ found, misses, onTry, autoAvailable, onAuto }: { found: boolean; misses: number; onTry: (r: HashTry) => void; autoAvailable: boolean; onAuto: () => void }) {
  const t = sp5()
  const refs = useMemo(() => [...t.demo].sort((a, b) => a.order - b.order), [t])
  const [slots, setSlots] = useState<Tok[]>([])
  const [lower, setLower] = useState(false)
  const [spaced, setSpaced] = useState(false)
  const [last, setLast] = useState<HashTry | null>(null)
  const sep = spaced ? ' | ' : '|'
  const key = slots.map((s) => (lower ? s.v.toLowerCase() : s.v)).join(sep)
  const compute = () => {
    if (slots.length < 3) {
      setLast({ key, hex: '', hits: 0, hint: hashHint(slots, lower, spaced) })
      return
    }
    audio.uiTick()
    const hex = crc32Hex(key)
    const hits = refs.filter((r) => r.demo_ref === hex).length
    const r: HashTry = { key, hex, hits, hint: hits ? '' : hashHint(slots, lower, spaced) }
    setLast(r)
    onTry(r)
  }
  const hitHex = found ? t.oscar.demo_ref : null
  return (
    <PanelFrame title="示範名單雜湊比對" code="DOC-24・25・22" testid="ch5-hash">
      <div className="grid grid-cols-[0.9fr_1.1fr] gap-3">
        <div className="bg-[#0B1117]/80 p-2" data-testid="ch5-doc24">
          <div className="font-serif-tc text-[11px] tracking-[0.16em] text-[#8E9BA3]">DOC-24 附錄 A1・修改 11/19 23:40</div>
          <div className="mt-1 grid grid-cols-2 gap-x-2 font-mono text-[11px] tabular">
            {refs.map((r) => {
              const hit = hitHex === r.demo_ref
              return (
                <motion.div key={r.order} className="flex justify-between px-1 py-[1px]" style={{ background: hit ? '#8B2B24' : undefined, color: hit ? '#FFF2E4' : '#B9C2C7' }} animate={hit ? { scale: [1, 1.08, 1] } : {}} data-ref={r.demo_ref}>
                  <span className="text-[#6F7C84]">{String(r.order).padStart(2, '0')}</span>
                  <span>{r.demo_ref}</span>
                </motion.div>
              )
            })}
          </div>
          {found && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 bg-[#2A1D1B] px-2 py-1 font-mono text-[11.5px] text-[#F5E9DA]" data-testid="ch5-hash-hit">
              row {t.oscar.row}・rank {t.oscar.rank}・score {f3(t.oscar.score)}
            </motion.div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Paper title="人事卡影本" code="DOC-25" tilt={0.6}>
            <div>姓：LIND　名：Oskar（本處手寫）</div>
            <div>護照英文名：OSCAR</div>
            <div>出生：1972 年 6 月 2 日（54 歲）</div>
          </Paper>
          <motion.div animate={misses >= 3 && !found ? { scale: [1, 1.03, 1] } : {}} transition={{ repeat: misses >= 3 && !found ? Infinity : 0, duration: 1.6 }}>
            <Paper title="灰鷗建檔規則" code="DOC-22" tilt={-0.4} className={misses >= 3 && !found ? 'ring-2 ring-[#C89A5B]' : ''}>
              <div className={misses >= 3 ? 'text-[14px] font-bold' : ''}>旅客鍵：姓|名|YYYY-MM-DD</div>
              <div className="text-[11.5px] text-[#4F5A62]">英文大寫，依護照拼法，直線兩側不留空白；參照碼取旅客鍵的 CRC32（八位十六進位）。</div>
            </Paper>
          </motion.div>
        </div>
      </div>

      {!found && (
        <div className="mt-3 bg-[#0B1117]/80 p-2.5" data-testid="ch5-hash-builder">
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                className="min-w-[96px] flex-1 bg-[#1A242D] px-2 py-1.5 text-center font-mono text-[13px] text-[#F0E9DC]"
                style={{ boxShadow: `inset 0 0 0 1px ${slots[i] ? BRASS : 'rgba(142,155,163,0.35)'}` }}
                onClick={() => setSlots((s) => s.filter((_, j) => j !== i))}
                data-slot={i}
              >
                {slots[i] ? (lower ? slots[i].v.toLowerCase() : slots[i].v) : <span className="font-serif-tc text-[11px] text-[#6F7C84]">{['第一格', '第二格', '第三格'][i]}</span>}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {TOKENS.map((tk) => (
              <button
                key={tk.v}
                className="btn !px-2 !py-0.5 font-mono !text-[12px]"
                disabled={slots.length >= 3 || slots.includes(tk)}
                onClick={() => {
                  audio.uiTick()
                  setSlots((s) => (s.length >= 3 ? s : [...s, tk]))
                }}
                data-token={tk.v}
              >
                {tk.v}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button className={`btn !px-2 !py-0.5 !text-[11.5px] ${lower ? 'btn-on' : ''}`} onClick={() => setLower((v) => !v)} data-testid="ch5-hash-case">
              {lower ? '小寫' : '大寫'}
            </button>
            <button className={`btn !px-2 !py-0.5 !text-[11.5px] ${spaced ? 'btn-on' : ''}`} onClick={() => setSpaced((v) => !v)} data-testid="ch5-hash-space">
              {spaced ? '直線兩側有空白' : '直線兩側無空白'}
            </button>
            <button className="btn btn-on !px-3 !py-0.5 !text-[12px]" onClick={compute} data-testid="ch5-hash-compute">
              計算 CRC32
            </button>
            {autoAvailable && (
              <button className="btn btn-ghost !px-2 !py-0.5 !text-[11px]" onClick={onAuto} data-testid="ch5-hash-auto">
                讓米洛照規則拼
              </button>
            )}
          </div>
          <div className="mt-2 font-mono text-[12px] text-[#B9C2C7]">
            旅客鍵：<span className="text-[#F0E9DC]">{key || '（空）'}</span>
          </div>
          {last && (
            <div className="mt-1 font-serif-tc text-[12px]" data-testid="ch5-hash-result">
              {last.hex && (
                <span className="font-mono text-[#F0E9DC]">
                  {last.hex}・{last.hits} 筆命中
                </span>
              )}
              {last.hint && <div className="mt-0.5 text-[#C8A679]">{last.hint}</div>}
            </div>
          )}
        </div>
      )}
    </PanelFrame>
  )
}

/* ----------------------------------------------------------------- B15 CarWatchPanel */
export type Intel = 'cam' | 'log' | 'ask'
export const INTEL_ZH: Record<Intel, { title: string; body: string }> = {
  cam: { title: '街口攝影機', body: '02:10 停進那個位置，四十分鐘輪胎沒轉過。跟蹤組不會停四十分鐘不動。' },
  log: { title: '追逐紀錄比對', body: '昨晚追兵全程移動 100%，羅許的保全全程移動 0%；車型對不上昨晚的追車。' },
  ask: { title: '問奧斯卡細節', body: '港區老牌木盒火柴；車頭正對前門，後巷口沒在看。' },
}
export function CarWatchPanel({
  bought,
  canBuy,
  onIntel,
  classify,
  onClassify,
  rocheNoticed,
  plate = 'il_sp5_03_car_outside',
}: {
  bought: Intel[]
  canBuy: boolean
  onIntel: (i: Intel) => void
  classify: boolean
  onClassify: (v: 'GUARD' | 'HUNT') => void
  rocheNoticed: boolean
  plate?: 'il_sp5_03_car_outside' | 'il_sp5_05_night_shift' | 'il_sp5_04_canal_umbrella'
}) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2" data-testid="ch5-car-watch">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Ch5Plate id={plate} rain={plate === 'il_sp5_05_night_shift' ? 'none' : 'normal'} className="absolute inset-0" />
        <div className="absolute left-3 top-3 bg-[#0D141A]/85 px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">
          {plate === 'il_sp5_03_car_outside' ? '二樓窗口・對街' : plate === 'il_sp5_05_night_shift' ? '一樓投幣洗衣店' : '運河步道'}
        </div>
      </div>
      <div className="grid shrink-0 grid-cols-3 gap-2">
        {(['cam', 'log', 'ask'] as Intel[]).map((k) => {
          const got = bought.includes(k)
          return (
            <button
              key={k}
              className={`choice !items-start !text-left ${got ? 'choice-accent' : ''}`}
              disabled={got || !canBuy}
              onClick={() => {
                audio.uiTick()
                onIntel(k)
              }}
              data-intel={k}
              data-got={got ? 1 : 0}
            >
              <div className="font-serif-tc text-[12.5px] font-bold tracking-[0.12em]">{INTEL_ZH[k].title}</div>
              {got && <div className="mt-0.5 font-serif-tc text-[11.5px] leading-snug text-[#C9D0D4]">{INTEL_ZH[k].body}</div>}
              {got && k === 'log' && rocheNoticed && (
                <div className="mt-1 bg-[#3E6B53]/40 px-1.5 py-0.5 font-serif-tc text-[11px] text-[#E4F0E8]" data-testid="ch5-roche-note">
                  昨晚妳就注意到了：羅許的保全全程 0% 移動。
                </div>
              )}
            </button>
          )
        })}
      </div>
      {classify && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grid shrink-0 grid-cols-2 gap-2" data-testid="ch5-classify">
          <button className="choice choice-accent" onClick={() => onClassify('GUARD')} data-classify="GUARD">
            守：羅許的人在保他，叫他照常留著
          </button>
          <button className="choice" onClick={() => onClassify('HUNT')} data-classify="HUNT">
            獵：追兵找來了，叫他走後門撤離
          </button>
        </motion.div>
      )}
    </div>
  )
}

/** 右欄微即時窗：倒數條（untimed 時不顯示） */
export interface MicroReq {
  prompt: string
  options: { id: string; label: string }[]
  deadline: { at: number; total: number } | null
}
export function MicroPanel({ req, onPick }: { req: MicroReq; onPick: (id: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5 bg-[#2A1D1B]/80 p-2" data-testid="ch5-micro">
      <div className="font-serif-tc text-[12.5px] font-bold text-[#F5E9DA]">{req.prompt}</div>
      {req.deadline && (
        <div className="relative h-[4px] bg-[#0B1117]">
          <motion.div className="absolute inset-y-0 left-0 bg-[#C89A5B]" initial={{ width: `${Math.max(0, (req.deadline.at - Date.now()) / req.deadline.total) * 100}%` }} animate={{ width: '0%' }} transition={{ duration: Math.max(0, req.deadline.at - Date.now()) / 1000, ease: 'linear' }} />
        </div>
      )}
      {req.options.map((o) => (
        <button key={o.id} className="choice !py-1.5 !text-[12.5px]" onClick={() => onPick(o.id)} data-micro={o.id}>
          {o.label}
        </button>
      ))}
    </motion.div>
  )
}

/* ----------------------------------------------------------------- B07 BlueRoomPanel */
export function BlueRoomPanel({ solved }: { solved: boolean }) {
  const t = sp5()
  const b = t.blue
  const maxLr = Math.max(...b.cum_lr)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2" data-testid="ch5-blue-room">
      <div className="relative min-h-[34%] flex-1 overflow-hidden">
        <Ch5Plate id="il_sp5_02_blue_thumb" className="absolute inset-0" />
        <div className="absolute left-3 top-3 bg-[#0D141A]/85 px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">藍廳・十二手想輸的喊注</div>
      </div>
      <div className="shrink-0 bg-[#111A22]/92 p-2.5">
        <div className="grid grid-cols-12 gap-1">
          {b.p.map((p, i) => (
            <div key={i} className="flex flex-col items-center gap-1" data-hand={i + 1}>
              <div className="relative h-[56px] w-full bg-[#0B1117]">
                <div className="absolute inset-x-0 bottom-0" style={{ height: `${p * 100}%`, background: '#56626B' }} />
                {solved && <div className="absolute inset-x-0" style={{ bottom: `${b.q[i] * 100}%`, height: 2, background: BRASS }} />}
              </div>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.y[i] ? WINE : 'transparent', boxShadow: `inset 0 0 0 1px ${b.y[i] ? '#B5514A' : '#56626B'}` }} />
              <span className="font-mono text-[9.5px] text-[#6F7C84]">{i + 1}</span>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-4 font-serif-tc text-[11px] text-[#8E9BA3]">
          <span>灰柱：公平發牌下他喊的那邊成立的機率</span>
          {solved && <span className="text-[#C89A5B]">銅線：努兒手法下他贏的機率</span>}
          <span>紅點：贏</span>
        </div>
        {solved ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2" data-testid="ch5-blue-result">
            <svg viewBox="0 0 240 60" className="h-[60px] w-full" aria-hidden>
              <line x1="0" x2="240" y1={58 - (1 / maxLr) * 54} y2={58 - (1 / maxLr) * 54} stroke="#56626B" strokeDasharray="4 3" />
              <polyline fill="none" stroke={BRASS} strokeWidth="2" points={b.cum_lr.map((v, i) => `${(i / 11) * 236 + 2},${58 - (v / maxLr) * 54}`).join(' ')} />
            </svg>
            <div className="grid grid-cols-4 gap-2 font-mono text-[12px] tabular text-[#E4DFD4]">
              <span>期望 {b.exp_wins.toFixed(2)}</span>
              <span>實際 {b.wins}</span>
              <span>尾機率 {b.tail.toFixed(6)}</span>
              <span>概似比 {b.lr.toFixed(2)}</span>
            </div>
            <div className="mt-1 font-serif-tc text-[11.5px] text-[#8E9BA3]">
              天真五成算法 p = {b.naive.toFixed(4)}；主賭廳 21 注 p = {b.main_tail.toFixed(3)}，完全正常。
            </div>
          </motion.div>
        ) : (
          <div className="mt-2 font-serif-tc text-[11.5px] text-[#8E9BA3]">十二手贏九次。每一手的公平勝率都不是五成。</div>
        )}
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------- B09 FinkScalePanel */
export function finkPosterior(lrs: number[], prior = 0.3) {
  const odds0 = prior / (1 - prior)
  const prod = lrs.reduce((a, b) => a * b, 1)
  const o = odds0 / prod
  return o / (1 + o)
}
export function FinkScalePanel({ withEv4, excluded, onToggle, solved, canToggle }: { withEv4: boolean; excluded: string[]; onToggle: (id: string) => void; solved: boolean; canToggle: boolean }) {
  const t = sp5()
  const cards = t.fink.cards.slice(0, withEv4 ? 4 : 3)
  const active = cards.filter((c) => !excluded.includes(c.id))
  const post = finkPosterior(active.map((c) => c.lr))
  /* 正值順時針：證據偏向 H2 時右盤下沉 */
  const tilt = Math.max(-16, Math.min(16, -Math.log(post / (1 - post) / (0.3 / 0.7)) * 3.4))
  return (
    <PanelFrame title="假說天平" code="事前 P(H1) = 0.30" testid="ch5-fink-scale">
      <div className="relative mx-auto h-[150px] w-full max-w-[520px]">
        <svg viewBox="0 0 520 150" className="absolute inset-0 h-full w-full" aria-hidden>
          <polygon points="250,140 270,140 260,50" fill="#3A4650" />
          <motion.g style={{ originX: '260px', originY: '50px' }} animate={{ rotate: tilt }} transition={{ type: 'spring', stiffness: 70, damping: 14 }}>
            <rect x="60" y="47" width="400" height="6" fill={BRASS} />
            <line x1="80" y1="53" x2="80" y2="90" stroke="#8A9095" />
            <line x1="440" y1="53" x2="440" y2="90" stroke="#8A9095" />
            <rect x="30" y="90" width="100" height="30" fill="#1A242D" />
            <rect x="390" y="90" width="100" height="30" fill="#1A242D" />
            <text x="80" y="110" textAnchor="middle" fontSize="13" fill="#E4DFD4">H1 被吸收</text>
            <text x="440" y="110" textAnchor="middle" fontSize="13" fill="#E4DFD4">H2 活招牌</text>
          </motion.g>
        </svg>
      </div>
      <div className="text-center">
        <div className="font-serif-tc text-[11px] tracking-[0.2em] text-[#8E9BA3]">P(H1｜證據)</div>
        <motion.div key={post.toFixed(4)} initial={{ scale: 1.12 }} animate={{ scale: 1 }} className="font-mono text-[28px] tabular" style={{ color: post < 0.1 ? '#9CC5AA' : '#E8A87C' }} data-testid="ch5-fink-post">
          {post.toFixed(4)}
        </motion.div>
      </div>
      <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))` }}>
        {cards.map((c) => {
          const out = excluded.includes(c.id)
          return (
            <button
              key={c.id}
              className={`choice !items-start !py-1.5 !text-left ${out ? '' : 'choice-accent'}`}
              disabled={!canToggle}
              onClick={() => {
                audio.uiTick()
                onToggle(c.id)
              }}
              style={{ opacity: out ? 0.45 : 1 }}
              data-card={c.id}
              data-out={out ? 1 : 0}
            >
              <div className="font-mono text-[11px] text-[#C89A5B]">{c.id}</div>
              <div className="font-serif-tc text-[12px] leading-snug">{c.zh}</div>
              <div className="mt-0.5 font-mono text-[10.5px] text-[#8E9BA3]">
                {c.p_h1.toFixed(2)} 對 {c.p_h2.toFixed(2)}・LR {c.lr.toFixed(3)}
              </div>
              <div className="font-serif-tc text-[10.5px] text-[#9CC5AA]">傾向 H2</div>
            </button>
          )
        })}
      </div>
      <div className="mt-2 font-serif-tc text-[11.5px] text-[#8E9BA3]">{canToggle ? '點卡片可暫時抽離，測試結論對哪一張最敏感。' : '等芬克提問後才能抽卡測試。'}</div>
      {solved && (
        <div className="mt-1 font-mono text-[11.5px] text-[#C9D0D4]" data-testid="ch5-fink-sens">
          全部 {(withEv4 ? t.fink.post_four : t.fink.post_all).toFixed(4)}・拿掉 EV-1 {(withEv4 ? t.fink.post4_no1 : t.fink.post_no1).toFixed(4)}・拿掉 EV-2 {(withEv4 ? t.fink.post4_no2 : t.fink.post_no2).toFixed(4)}・拿掉 EV-3 {(withEv4 ? t.fink.post4_no3 : t.fink.post_no3).toFixed(4)}
        </div>
      )}
    </PanelFrame>
  )
}

/** 循環標籤揭露卡（R5b 之後） */
export function LabelSrcCard() {
  const k = sp5().kestrel
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 gap-2 bg-[#0B1117]/85 p-2.5 font-serif-tc text-[12px] text-[#C9D0D4]" data-testid="ch5-label-src">
      <div>
        <div className="text-[10.5px] tracking-[0.2em] text-[#8E9BA3]">C 公開確認</div>
        <div className="font-mono text-[16px] tabular text-[#E4DFD4]">
          {k.C_gv} / {k.C}
        </div>
        <div className="text-[11px]">有 GV-7；這一類的 AUC {f3(k.auc_C)}</div>
      </div>
      <div>
        <div className="text-[10.5px] tracking-[0.2em] text-[#8E9BA3]">P 專屬來源</div>
        <div className="font-mono text-[16px] tabular text-[#E8A87C]">
          {k.P_gv} / {k.P}
        </div>
        <div className="text-[11px]">全部有 GV-7：標準答案是用 GV-7 篩出來的</div>
      </div>
    </motion.div>
  )
}

/* ----------------------------------------------------------------- B11 MimicTabletPanel */
export function MimicTabletPanel({ level, onLevel, scatter, onScatter }: { level: number; onLevel: (n: number) => void; scatter: boolean; onScatter: () => void }) {
  const t = sp5()
  const k = t.kroll
  const s = k.mimic[level]
  const pts = useMemo(() => t.rows.map((r, i) => [r[9], t.mimic.pred[i]] as [number, number]), [t])
  return (
    <PanelFrame title="仿製品・克羅爾補登" code={`MAE ${t.mimic.mae.toFixed(4)}`} testid="ch5-mimic">
      <div className="grid grid-cols-[1fr_1.2fr] gap-3">
        <div className="paper-sheet px-3 py-2 text-[#242D35]" style={{ background: '#E8E0CF' }}>
          <div className="font-serif-tc text-[13px] font-bold tracking-[0.2em]">克羅爾・船上保全主管</div>
          <div className="mt-1 font-mono text-[11.5px] leading-relaxed">
            trips_12m = {k.profile.trips_12m}
            <br />
            oneway_ratio = {k.profile.oneway_ratio.toFixed(2)}
            <br />
            pay_corp = {k.profile.pay_corp}
            <br />
            lead_days = {k.profile.lead_days}
            <br />
            gv7_n = <b className="text-[#7A2926]">{level}</b>
          </div>
        </div>
        <div className="flex flex-col justify-center">
          <div className="font-serif-tc text-[11px] tracking-[0.2em] text-[#8E9BA3]">仿製紅隼分數</div>
          <motion.div key={level} initial={{ scale: 1.12 }} animate={{ scale: 1 }} className="font-mono text-[34px] tabular" style={{ color: s >= 0.8 ? '#E8A87C' : '#F0E9DC' }} data-testid="ch5-kroll-score">
            {f3(s)}
          </motion.div>
          <div className="relative mt-1 h-[10px] bg-[#0B1117]">
            <motion.div className="absolute inset-y-0 left-0" style={{ background: s >= 0.8 ? WINE : '#56626B' }} animate={{ width: `${s * 100}%` }} />
            <div className="absolute inset-y-[-3px] w-[2px] bg-[#C89A5B]" style={{ left: '80%' }} />
          </div>
          <div className="mt-0.5 text-right font-mono text-[9.5px] text-[#C89A5B]">門檻 0.80</div>
        </div>
      </div>
      <div className="mt-3">
        <div className="flex items-center justify-between font-serif-tc text-[12px] text-[#C8A679]">
          <span>補登 GV-7 筆數</span>
          <span className="font-mono">{level} 筆</span>
        </div>
        <input type="range" min={0} max={3} step={1} value={level} onChange={(e) => onLevel(Number(e.target.value))} className="mt-1 w-full accent-[#C89A5B]" data-testid="ch5-kroll-slider" aria-label="補登 GV-7 筆數" />
        <div className="mt-1 grid grid-cols-4 gap-1 font-mono text-[11px] tabular text-[#8E9BA3]">
          {k.mimic.map((v, i) => (
            <span key={i} className="text-center" style={{ color: i <= level ? '#E4DFD4' : undefined }}>
              {i}：{f3(v)}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-3">
        <button className={`btn !px-3 !py-1 !text-[12px] ${scatter ? 'btn-on' : ''}`} onClick={onScatter} data-testid="ch5-scatter-btn">
          驗證散布圖
        </button>
        {scatter && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 bg-[#0B1117]/85 p-2" data-testid="ch5-scatter">
            <svg viewBox="0 0 300 180" className="h-[170px] w-full" aria-hidden>
              <line x1="20" y1="170" x2="290" y2="10" stroke="#3A4650" strokeDasharray="4 3" />
              {pts.map(([x, y], i) => (
                <circle key={i} cx={20 + x * 270} cy={170 - y * 160} r="1.6" fill={BRASS} opacity="0.7" />
              ))}
              <text x="24" y="20" fontSize="11" fill="#8E9BA3">仿製</text>
              <text x="250" y="166" fontSize="11" fill="#8E9BA3">原版</text>
            </svg>
            <div className="font-serif-tc text-[11.5px] text-[#C9D0D4]">600 點全落在對角線上：平均絕對誤差 {t.mimic.mae.toFixed(4)}，不是仿製，是影印。</div>
          </motion.div>
        )}
      </div>
    </PanelFrame>
  )
}

/* ----------------------------------------------------------------- B10 DrawerNote */
export function DrawerNote({ text }: { text: string | null }) {
  return (
    <div className="relative flex h-full min-h-0 items-center justify-center overflow-hidden bg-[#141C22]" data-testid="ch5-drawer">
      <svg viewBox="0 0 600 360" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="600" height="360" fill="#1B1511" />
        <rect x="40" y="60" width="520" height="260" fill="#2A1F18" />
        <rect x="60" y="80" width="480" height="220" fill="#140F0B" />
        <polygon points="430,170 470,150 500,185 470,215 432,205" fill="#7A2926" />
        <polygon points="430,170 470,150 466,186" fill="#94403A" />
        <rect x="120" y="220" width="60" height="8" fill="#B9965C" />
        <circle cx="116" cy="224" r="10" fill="none" stroke="#B9965C" strokeWidth="4" />
      </svg>
      <AnimatePresence>
        {text && (
          <motion.div className="relative z-10 rotate-[-3deg] bg-[#E8E0CF] px-6 py-4 font-serif-tc text-[22px] font-bold tracking-[0.2em] text-[#1D252D] shadow-[0_18px_40px_rgba(0,0,0,0.6)]" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} data-testid="ch5-note-text">
            {text}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute left-3 top-3 bg-[#0D141A]/85 px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">抽屜・二十面骰旁</div>
    </div>
  )
}
