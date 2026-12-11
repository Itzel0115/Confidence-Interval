// 統計明細元件（預設介面不顯示）：證據托盤（含相依細線）、機率條、千次圖示網格、進階表格。
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo } from 'react'
import { useEngine } from '../engine'
import type { Cand, Ev, ProbMap, Truth } from '../data/types'
import { CANDS, CAND_LABEL, evKey, pct, posteriorFor, quotas, seededPermutation } from '../logic/sp1'
import { useEscape } from './useDismiss'

export const CAND_COLOR: Record<Cand, string> = { A: '#7d8f99', B: '#6E9481', C: '#a3a8ad' }
const spring = { type: 'spring' as const, stiffness: 170, damping: 22, duration: 0.4 }

// ---------------------------------------------------------------- U2
const EV_TEXT: Record<Ev, { title: string; obs: string }> = {
  E1: { title: 'E1 內袋', obs: '只有灰風衣一直摸內袋（4 次）' },
  E2: { title: 'E2 港區閘口', obs: '綠圍巾、灰風衣：港區側；帽子：舊城側' },
  E3: { title: 'E3 軟底黑鞋', obs: '綠圍巾、灰風衣：軟底黑鞋；帽子：銀行硬底鞋' },
  E4: { title: 'E4 丟籌碼', obs: '只有綠圍巾看了（眼睛先到）' },
}

export function EvidenceTray({ acquired, truth }: { acquired: Ev[]; truth: Truth }) {
  const both = acquired.includes('E2') && acquired.includes('E3')
  const order = (['E1', 'E2', 'E3', 'E4'] as Ev[]).filter((e) => acquired.includes(e))
  return (
    <section aria-label="證據托盤" className="relative">
      <div className="panel-title">證據托盤（E1–E4）</div>
      <div className="relative grid grid-cols-4 gap-2 min-h-[92px]">
        <AnimatePresence>
          {order.map((e) => (
            <motion.div
              key={e}
              data-ev={e}
              initial={{ y: -40, opacity: 0, rotate: -3 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="border border-[#2F404B] bg-[#202D38] p-2 text-[12px] leading-snug"
              style={{ gridColumn: ['E1', 'E2', 'E3', 'E4'].indexOf(e) + 1 }}
            >
              <div className="font-semibold text-[#E4DFD4]">{EV_TEXT[e].title}</div>
              <div className="text-[#8FA1AB]">{EV_TEXT[e].obs}</div>
              <div className="mt-1 text-[10px] text-[#8FA1AB]/80">
                {truth.platform.evidence[e].source === 'MILO' ? '米洛' : '奧斯卡'} ·{' '}
                {truth.platform.evidence[e].group === 'EMPLOY' ? '篩選：是否賭場員工' : e === 'E4' ? '分辨：誰是發牌員' : '主動回報'}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {both && (
          <motion.svg
            className="pointer-events-none absolute left-[25%] right-[25%] -bottom-3 h-6 w-[50%]"
            viewBox="0 0 100 20"
            preserveAspectRatio="none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <path d="M25 0 V10 H75 V0" fill="none" stroke="#964641" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
          </motion.svg>
        )}
      </div>
      {both && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-3 text-center text-[12px] text-[#D0837B]"
          data-testid="dependency-line"
        >
          相依：都在回答「是不是賭場員工」
        </motion.div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- U1
export function PlatformBars({ post, excluded = [], frozenLabel }: { post: ProbMap; excluded?: Cand[]; frozenLabel?: string }) {
  return (
    <section aria-label="後驗機率" className="space-y-2">
      <div className="panel-title flex justify-between">
        <span>後驗機率：誰是交貨人？</span>
        {frozenLabel && <span className="text-[#D0837B]">{frozenLabel}</span>}
      </div>
      {CANDS.map((c) => {
        const v = post[c]
        const gone = excluded.includes(c) || v === undefined
        return (
          <div key={c} className={`flex items-center gap-2 ${gone ? 'opacity-35' : ''}`} data-cand={c}>
            <div className="w-20 text-[13px]">
              {c} {CAND_LABEL[c]}
            </div>
            <div className="relative h-6 flex-1 overflow-hidden rounded-sm bg-[#17222C] border border-[#2F404B]">
              <motion.div
                className="absolute inset-y-0 left-0"
                style={{ background: CAND_COLOR[c] }}
                animate={{ width: gone ? '0%' : `${(v ?? 0) * 100}%` }}
                transition={spring}
              />
              {gone && <div className="absolute inset-0 flex items-center pl-2 text-[11px] text-[#8FA1AB]">被排除</div>}
            </div>
            <div className="w-16 text-right font-mono text-[14px] tabular-nums" data-testid={`prob-${c}`}>
              {gone ? '—' : pct(v, v !== undefined && v > 0 && v < 1 && (v < 0.005 || v >= 0.995) ? 1 : 0)}
            </div>
          </div>
        )
      })}
    </section>
  )
}

export function FollowBar({ p, threshold, hist }: { p: number; threshold: number; hist: number[] }) {
  return (
    <section aria-label="被跟機率" className="space-y-2">
      <div className="panel-title">有人跟著他？（這一路，不是此刻）</div>
      <div className="relative h-8 rounded-sm bg-[#17222C] border border-[#2F404B] overflow-hidden">
        <motion.div className="absolute inset-y-0 left-0 bg-[#6B2F2C]" animate={{ width: `${p * 100}%` }} transition={spring} />
        <div className="absolute inset-y-0 border-l-2 border-dashed border-[#964641]" style={{ left: `${threshold * 100}%` }} />
        <div className="absolute -top-0.5 text-[10px] text-[#D0837B]" style={{ left: `calc(${threshold * 100}% + 4px)` }}>
          50% 五成以上就繞
        </div>
        <div className="absolute right-2 inset-y-0 flex items-center font-mono text-[15px] tabular-nums" data-testid="follow-p">
          {pct(p, 1)}
        </div>
      </div>
      <div className="flex gap-1 text-[11px] text-[#8FA1AB] font-mono">
        <span>25.0%</span>
        {hist.map((h, i) => (
          <span key={i}>→ {pct(h, 1)}</span>
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- 千次圖示網格
export function IconGrid({ probs, labels, colors, seed, caption }: {
  probs: number[]
  labels: string[]
  colors: string[]
  seed: number
  caption: string
}) {
  const cells = useMemo(() => {
    const q = quotas(probs, 1000)
    const kinds: number[] = []
    q.forEach((n, k) => {
      for (let i = 0; i < n; i++) kinds.push(k)
    })
    const perm = seededPermutation(seed, 1000)
    const out = new Array<number>(1000)
    perm.forEach((pos, i) => (out[pos] = kinds[i]))
    return { out, q }
  }, [probs, seed])
  return (
    <div aria-label="千次圖示網格">
      <div className="text-[12px] text-[#8FA1AB] mb-1">{caption}</div>
      <svg viewBox="0 0 500 200" className="w-full rounded-sm bg-[#17222C] border border-[#2F404B]">
        {cells.out.map((k, i) => (
          <rect key={i} x={(i % 50) * 10 + 1.5} y={Math.floor(i / 50) * 10 + 1.5} width={7} height={7} rx={1.5} fill={colors[k]} />
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap gap-3 text-[12px]">
        {labels.map((l, k) => (
          <span key={l} className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: colors[k] }} />
            {l} <b className="font-mono">{cells.q[k]}</b> / 1000
          </span>
        ))}
      </div>
      <div className="text-[10px] text-[#8FA1AB]/70 mt-0.5">固定種子 {seed}（只影響圖示排列位置）</div>
    </div>
  )
}

// ---------------------------------------------------------------- 進階檢視
export function AdvancedPlatform({ truth, acquired, excluded }: { truth: Truth; acquired: Ev[]; excluded: Cand[] }) {
  const key = evKey(acquired)
  const both = acquired.includes('E2') && acquired.includes('E3')
  const dep = truth.platform.posteriors[key]
  const post = dep
  const odds = (c: Cand) => {
    const v = post[c] ?? 0
    return v >= 1 ? '∞' : (v / (1 - v)).toFixed(3)
  }
  return (
    <div className="space-y-2 text-[12px]">
      <table className="w-full text-left">
        <thead className="text-[#8FA1AB]">
          <tr>
            <th>卡</th><th>P(是|交貨人)</th><th>P(是|非)</th><th>LR 是</th><th>LR 否</th><th>相依</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {(['E1', 'E2', 'E3', 'E4'] as Ev[]).map((e) => {
            const ev = truth.platform.evidence[e]
            const other = e === 'E2' ? 'E3' : e === 'E3' ? 'E2' : null
            return (
              <tr key={e} className={acquired.includes(e) ? 'text-[#E4DFD4]' : 'text-[#8FA1AB]/70'}>
                <td>{e}</td>
                <td>{ev.p_courier.toFixed(2)}</td>
                <td>{ev.p_not_courier.toFixed(2)}</td>
                <td>{ev.lr_yes.toFixed(3)}</td>
                <td>{ev.lr_no.toFixed(3)}</td>
                <td className="font-sans">{other && (acquired.includes(e) || acquired.includes(other)) ? `與 ${other} 相依` : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="font-mono text-[#8FA1AB]">
        勝算（三位小數）：{CANDS.map((c) => `${c} ${odds(c)}`).join(' ・ ')}
        {excluded.length > 0 && <span className="text-[#D0837B]"> ・ 已排除 {excluded.join('、')}</span>}
      </div>
      {both ? (
        <table className="w-full text-left">
          <thead className="text-[#8FA1AB]">
            <tr><th>E2+E3 模型</th><th>A</th><th>B</th><th>C</th></tr>
          </thead>
          <tbody className="font-mono">
            {(
              [
                ['相依聯合表（採用）', truth.platform.posteriors[key]],
                ['獨立連乘（誤算）', truth.platform.posteriors_independent_ref[key]],
                ['完全相依（=E1+E2）', key === 'E1+E2+E3' ? truth.platform.posteriors_fully_dependent_ref[key] : undefined],
              ] as [string, ProbMap | undefined][]
            )
              .filter(([, p]) => p)
              .map(([n, p]) => (
                <tr key={n}>
                  <td className="font-sans">{n}</td>
                  {CANDS.map((c) => (
                    <td key={c}>{(p![c] ?? 0).toFixed(3)}</td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      ) : (
        <div className="text-[#8FA1AB]/80">同時取得 E2 與 E3 後，這裡會並列相依模型 vs 獨立模型。</div>
      )}
      <div className="text-[#8FA1AB]/80">
        事前期望命中率：E2+E3（相依）{pct(truth.platform.prior_expected_hit_rate['E1+E2+E3'], 1)} ＜ E4{' '}
        {pct(truth.platform.prior_expected_hit_rate['E1+E4'], 1)}；誤用獨立模型會高估成{' '}
        {pct(truth.platform.prior_expected_hit_rate_independent_e23, 1)}
      </div>
    </div>
  )
}

export function AdvancedExit({ truth }: { truth: Truth }) {
  return (
    <table className="w-full text-left text-[12px]">
      <thead className="text-[#8FA1AB]">
        <tr><th>類別</th><th>被跟</th><th>未被跟</th><th>LR</th></tr>
      </thead>
      <tbody className="font-mono">
        {(
          [
            ['N', '0.40', '0.70'],
            ['S', '0.30', '0.22'],
            ['R', '0.20', '0.06'],
            ['C', '0.10', '0.02'],
          ] as const
        ).map(([k, a, b]) => (
          <tr key={k}>
            <td className="font-sans">{truth.exit.class_label[k]}（{k}）</td>
            <td>{a}</td>
            <td>{b}</td>
            <td>{truth.exit.lr[k].toFixed(3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ---------------------------------------------------------------- 統計明細（唯一顯示正式符號 E1–E4、LR、勝算、相依表的地方）
const CLASS_DEFS: [string, string][] = [
  ['無異常 N（LR 0.571）', '這段沒看到任何可疑的人或行為。'],
  ['單次可疑 S（LR 1.364）', '看見一次可疑的人或行為，只在一個地點。'],
  ['重複目擊 R（LR 3.333）', '同一個人在兩個以上的地點／攝影機出現。'],
  ['配合動作 C（LR 5.000）', '看見對方之間有交接、手勢或接力。'],
]

/** 統計明細：只讀「已在 R 中解完」的線索 shown（不劇透待解 R 任務），並套用 6B 排除。 */
export function StatsDetail({ onClose, exit, shown, excluded, exitP }: { onClose: () => void; exit: boolean; shown: Ev[]; excluded: Cand[]; exitP: number | null }) {
  const { truth } = useEngineTruth()
  useEscape(true, onClose)
  const acquired = shown
  const post = acquired.length ? posteriorFor(truth, acquired, excluded) : truth.platform.posteriors.NONE
  const probs = CANDS.map((c) => post[c] ?? 0)
  const p = exitP ?? truth.exit.p0
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1117]/80" onClick={onClose}>
      <div
        role="dialog"
        aria-label="統計明細"
        className="max-h-[90vh] w-[min(820px,94vw)] overflow-y-auto border border-[#2F404B] bg-[#17222C] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="text-[15px] tracking-widest">統計明細 <span className="ml-2 text-[11px] tracking-normal text-[#8FA1AB]">（只含已在 R 中更新完成的線索 ・ Esc 關閉）</span></div>
          <button className="btn" onClick={onClose} aria-label="關閉">
            ×
          </button>
        </div>
        {!exit ? (
          <div className="space-y-4">
            <EvidenceTray acquired={acquired} truth={truth} />
            <PlatformBars post={post} excluded={excluded} />
            <AdvancedPlatform truth={truth} acquired={acquired} excluded={excluded} />
            <IconGrid probs={probs} labels={['A 帽子', 'B 綠圍巾', 'C 灰風衣']} colors={[CAND_COLOR.A, CAND_COLOR.B, CAND_COLOR.C]} seed={truth.meta.icon_grid_seed} caption="一千個這樣的月台，交貨人站在哪裡？" />
          </div>
        ) : (
          <div className="space-y-4">
            <ul className="space-y-1 text-[13px] text-[#8FA1AB]">
              {CLASS_DEFS.map(([k, v]) => (
                <li key={k}>
                  <b className="font-normal text-[#E4DFD4]">{k}</b>：{v}
                </li>
              ))}
            </ul>
            <AdvancedExit truth={truth} />
            <IconGrid probs={[p, 1 - p]} labels={['真的被跟', '沒被跟']} colors={['#964641', '#283743']} seed={truth.meta.icon_grid_seed} caption="一千個這樣的晚上，有幾次真的被跟？" />
          </div>
        )}
      </div>
    </div>
  )
}

function useEngineTruth() {
  return { truth: useEngine().truth }
}
