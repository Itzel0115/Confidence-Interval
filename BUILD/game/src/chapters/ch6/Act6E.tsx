// 場五　海爾切進頻道（22:24–22:58）＋場六　骰子到防波堤（23:04–23:48）。
// 場五：船離開九號碼頭；海爾切進頻道（右欄是 A141 的她），米洛換掉頻率；艾達的紀錄、抽屜裡的便條、
// 剖面圖上的路（點路就是下令）；R 實作 5；第二回合她在猜你會怎麼躲。
// 場六：先決定交給骰子（030、030A、031），再寫 R 實作 6；二十面骰在艾達的桌上真的擲（A142、A143），
// 她守哪個門、有沒有攔到也真的抽；開發用 ?ch6r3=骰子,v3,u3 指定。判定與評分照舊。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine, useSequence } from '../../engine'
import { RadioRoomComposite } from './Act6C'
import { Die3D } from './Die3D'
import type { DieThrowVec } from './Die3D'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { Exit3, ExitRoute } from './core'
import { R_WIN, R_WIN_R4, ZONE_R1, dieExit, dieFail, dieGuarantee, grade6E, minimax, r1Posterior, r2Block, roundRank, thetaOf } from './core'
import { assetUrl } from './Plates'
import type { ActProps } from './run'
import type { MapBeat, MapRoute, Pt } from './Stage6'
import { BrassSlider, PLACE, ShipMapView, useCh6UI, walk, walkVia } from './Stage6'
import { taskR5, taskR6 } from './tasks'
import { exitRouteOf, parseR3Override, pickDie, r3Outcome } from './dice'

export const EXIT_ZH: Record<Exit3, string> = { '3A': '前門・四層登船口', '3B': '補給門・二層', '3C': '引水梯・六層右舷' }
const EXIT_SHORT: Record<Exit3, string> = { '3A': '前門', '3B': '補給門', '3C': '引水梯' }
const EXIT_COLOR: Record<Exit3, string> = { '3A': '#8C6A3E', '3B': '#3E6B53', '3C': '#6B2F2C' }
export const ROUTE_LABEL: Record<ExitRoute, string> = { FRONT_DOOR: '登船口前門', SUPPLY_DOOR: '補給門', PILOT_LADDER: '引水梯', VDB_LAUNCH: '范德堡夫人的小艇', SWIM: '游上九號碼頭' }
const P_CATCH = 0.8
const ROLL_LIMIT_S = 60

/** 剖面圖上的路（A113 座標）：每條路的終點和路旁的地名；代號只留在 R 裡 */
const fl = (d: 2 | 3 | 4 | 5 | 6) => ({ 2: 715, 3: 656, 4: 597, 5: 537, 6: 479 })[d]
const R1_END: Record<string, Pt> = { '1A': PLACE.laundry, '1B': { x: 1350, y: fl(4) }, '1C': { x: 820, y: fl(5) } }
const R1_NAME: Record<string, string> = { '1A': '巷子往下・三層洗衣房', '1B': '右舷甲板・往船艉', '1C': '大樓梯往上・五層大賭廳' }
const R2_END: Record<string, Pt> = { '2A': { x: 540, y: fl(2) }, '2B': { x: 1060, y: fl(3) }, '2C': { x: 880, y: fl(5) } }
const R2_NAME: Record<string, string> = { '2A': '機艙旁的巷子・二層', '2B': '員工樓梯・三層船員餐廳', '2C': '穿過五層大賭廳' }
const R2_HINT = ['照習慣走', '避開她猜的那條', '猜她會猜你避開']
const DOOR: Record<Exit3, Pt> = { '3A': PLACE.front, '3B': PLACE.supply, '3C': PLACE.pilot }
const PIER: Pt = { x: 300, y: 796 }

const DESK_SRC = 'assets/ch6/ch6_die_desk_A142.webp'
const HAND_OPEN_SRC = 'assets/ch6/ch6_ada_hand_open_A159.webp'
const HAIER_PORTRAIT_SRC = 'assets/portraits/portrait_sabine.webp'
const WINDOW_PLATE = 'assets/illustrations/il_sp6_06_sabine_radio.webp'
const GANGWAY_PLATE = 'assets/illustrations/il_sp6_07_gangway_exit.webp'

/** 開發與檢查用：?ch6r3=骰子,v3,u3（沒給就真的隨機） */
export const r3Override = () => (typeof window === 'undefined' ? {} : parseR3Override(window.location.search))

type Phase = 'intro' | 'r1' | 'r2' | 'r3' | 'exit'
type Stage = 'map' | 'window' | 'dice' | 'gangway'

export function Act6E({ t, f, run, setRun, next }: ActProps) {
  const R = useRHold()
  const ui = useCh6UI()
  const eng = useEngine()
  /** QA（?qa=1）：這一回合她守的那條，讓自動測試知道怎麼避開或撞上 */
  const [qaBlock, setQaBlock] = useState('')
  const reduce = useReducedMotion()
  const th = useMemo(() => thetaOf(f.habit), [f.habit])
  const r4 = f.hasFrontDoorCode
  const rr = r4 ? R_WIN_R4 : R_WIN
  const mm = useMemo(() => minimax(rr), [rr])
  const qHer = useMemo(() => minimax(R_WIN).q_star, [])
  const fx = t.fixed_6e
  const [phase, setPhase] = useState<Phase>('intro')
  const [stage, setStage] = useState<Stage>('window')
  const [radioLive, setRadioLive] = useState(false)
  const [beat, setBeat] = useState<MapBeat>({ key: '6E0', time: '22:24', title: '子午線號提早開船', decks: [4], oscar: [PLACE.purser], ship: 'leaving', places: ['purser'] })
  const [dark, setDark] = useState(false)
  const [haierOn, setHaierOn] = useState(false)
  const [typed, setTyped] = useState(false)
  const [intercept, setIntercept] = useState(false)
  const [clock, setClock] = useState('22:24')
  const [r5Done, setR5Done] = useState(false)
  const [showRecord, setShowRecord] = useState(false)
  const [reroll, setReroll] = useState(false)
  const total = reroll ? 18 : 20
  const def = t.best_die[r4 ? 'R4' : 'noR4'].w
  const [wa, setWa] = useState(def[0])
  const [wb, setWb] = useState(def[1])
  const w = [wa, wb, Math.max(0, total - wa - wb)]
  const wRef = useRef(w)
  wRef.current = w
  const rerollRef = useRef(reroll)
  rerollRef.current = reroll
  const [diePhase, setDiePhase] = useState<'held' | 'windup' | 'rolling' | 'rerolling' | 'settled' | 'retracted'>('held')
  const [dieTarget, setDieTarget] = useState<number>(20)
  const [rollKey, setRollKey] = useState(0)
  const [face, setFace] = useState<number | null>(null)
  const [revealStage, setRevealStage] = useState<0 | 1 | 2 | 3>(0)
  const [rerollTag, setRerollTag] = useState<number | null>(null)
  const [throwVec, setThrowVec] = useState<DieThrowVec | null>(null)
  const [left, setLeft] = useState(ROLL_LIMIT_S)
  const rollGate = useGate<'roll' | 'timeout'>()
  const triggerRoll = (vec?: DieThrowVec) => {
    setThrowVec(vec ?? null)
    rollGate.fire('roll')
  }
  const routeGate = useGate<string>()
  const [route, setRoute] = useState<ExitRoute | null>(null)
  const [choices, setChoices] = useState<{ id: string; label: string; sub?: string }[]>([])

  useSequence(
    async (s) => {
      // ------------------------------------------------ 拍 1：開船（F14：024～024B 左裁 il_sp6_06，只留拖船與船殼）
      ui.setBeat({ key: '6E0', time: '22:24', title: '子午線號提早開船', decks: [4], oscar: [PLACE.purser], ship: 'leaving', places: ['purser'] }, false)
      audio.trainWhistle()
      await s.say('CH6_024', 'CH6_024A')
      // ------------------------------------------------ 拍 2：海爾切進來（F14：025 起淡入 F4 無線電室）
      await s.say('CH6_024B')
      audio.squelch()
      setRadioLive(true)
      setHaierOn(true)
      await s.say('CH6_025', 'CH6_025A')
      setTyped(true)
      await s.say('CH6_025B')
      setTyped(false)
      await s.say('CH6_025C')
      setDark(true)
      setHaierOn(false)
      audio.squelch()
      await s.say('CH6_025D', 'CH6_025E')
      // ------------------------------------------------ 第一回合
      setStage('map')
      setPhase('r1')
      setClock('22:30')
      const rank1 = roundRank(th, 1)
      const b1 = rank1[0].o
      if (eng.qa) setQaBlock(b1)
      const zone = ZONE_R1[b1]
      const r1Routes = (pick?: string): MapRoute[] =>
        rank1.map((x) => ({ id: x.o, pts: walk(PLACE.purser, R1_END[x.o]), label: R1_NAME[x.o], tone: pick === x.o ? 'pick' : 'plain' }))
      const r1Beat = (extra: Partial<MapBeat> = {}): MapBeat => ({ key: '6E1', time: '22:30', title: '第一回合：她會派人守哪一條？', decks: [3, 4, 5], oscar: [PLACE.purser], ship: 'leaving', routes: r1Routes(), ...extra })
      setBeat(r1Beat())
      await s.say('CH6_026', 'CH6_026A')
      setShowRecord(true)
      await s.say('CH6_026B')
      const zoneEnds = rank1.filter((x) => ZONE_R1[x.o] === zone).map((x) => R1_END[x.o])
      // F7：兩個終點各站一個保全剪影，區名只標一次在上方空白處不蓋路名
      const guardPts = zoneEnds.map((pt) => ({ pt: { x: pt.x + 28, y: pt.y } }))
      const zoneMidX = zoneEnds.reduce((a, p) => a + p.x, 0) / Math.max(1, zoneEnds.length)
      const zoneTopY = Math.min(...zoneEnds.map((p) => p.y)) - 56
      const r1Guards: Partial<MapBeat> = {
        marks: zoneEnds.map((pt) => ({ pt })),
        guards: guardPts,
        zoneLabel: { pt: { x: zoneMidX, y: zoneTopY }, text: `${zone} 區・兩個保全` },
      }
      setBeat(r1Beat(r1Guards))
      await R.run(s, taskR5(f.habit))
      setR5Done(true)
      R.setHold(false)
      const post = r1Posterior(th, zone)
      setChoices(rank1.map((x) => ({ id: x.o, label: R1_NAME[x.o], sub: `她守這條的機會 ${post[x.o].toFixed(2)}` })))
      const p1 = await routeGate.wait(s)
      setChoices([])
      setBeat(r1Beat({ routes: r1Routes(p1), oscar: walk(PLACE.purser, R1_END[p1]), ...r1Guards }))
      const contact1 = p1 === b1 && fx.u1 < P_CATCH
      if (p1 === b1) await s.say('CH6L_6E_R1_LUCK')
      else if (p1 === '1C') await s.say('CH6L_6E_R1_C')
      else await s.say('CH6_027_R1_OK')
      // ------------------------------------------------ 第二回合
      setPhase('r2')
      setClock('22:48')
      const from2 = R1_END[p1]
      const rank2 = roundRank(th, 2)
      const r2Routes = (pick?: string): MapRoute[] =>
        rank2.map((x, i) => ({ id: x.o, pts: walk(from2, R2_END[x.o]), label: `${R2_NAME[x.o]}・${R2_HINT[i]}`, tone: pick === x.o ? 'pick' : 'plain' }))
      const r2Beat = (extra: Partial<MapBeat> = {}): MapBeat => ({ key: '6E2', time: '22:48', title: '第二回合：她在猜你會怎麼躲', decks: [2, 3, 4, 5], oscar: [from2], ship: 'leaving', routes: r2Routes(), ...extra })
      setBeat(r2Beat())
      setIntercept(true)
      await s.say('CH6_028')
      setIntercept(false)
      const b2 = r2Block(th, p1)
      if (eng.qa) setQaBlock(b2)
      setChoices(rank2.map((x, i) => ({ id: x.o, label: R2_NAME[x.o], sub: R2_HINT[i] })))
      const p2 = await routeGate.wait(s)
      setChoices([])
      setBeat(r2Beat({ routes: r2Routes(p2), oscar: walk(from2, R2_END[p2]) }))
      const contact2 = p2 === b2 && fx.u2 < P_CATCH
      if (contact2) await s.say(run.demo?.fl.includes('K') && run.tier !== 'SAFETY_NET' ? 'CH6_029_R2_KROLL' : 'CH6L_6E_R2_PLAIN')
      else await s.say('CH6_029_R2_OK')
      await s.say('CH6L_6E_R2_ADA')
      // ------------------------------------------------ 第三回合：先決定交給骰子，再算怎麼分
      setPhase('r3')
      setClock('23:04')
      const from3 = R2_END[p2]
      const doorRoutes = (pick?: Exit3): MapRoute[] => (['3A', '3B', '3C'] as Exit3[]).map((e) => ({ pts: walk(from3, DOOR[e]), label: EXIT_ZH[e], tone: pick === e ? 'pick' : 'plain' }))
      setBeat({ key: '6E3', time: '23:04', title: '第三回合：三個門', decks: [2, 4, 6], oscar: [from3], ship: 'leaving', routes: doorRoutes() })
      await s.say('CH6_030', 'CH6_030A', 'CH6_031')
      await R.run(s, taskR6(r4))
      R.setHold(false)
      setStage('dice')
      setDiePhase('held')
      setFace(null)
      setRevealStage(0)
      setThrowVec(null)
      setRerollTag(null)
      setLeft(ROLL_LIMIT_S)
      const iv = window.setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000)
      const to = window.setTimeout(() => rollGate.fire('timeout'), ROLL_LIMIT_S * 1000)
      let act: 'roll' | 'timeout'
      try {
        act = await rollGate.wait(s)
      } finally {
        window.clearInterval(iv)
        window.clearTimeout(to)
      }
      const wFinal = [...wRef.current]
      const rer = rerollRef.current
      const ov = r3Override()
      let exit: Exit3
      let die: number | null = null
      if (act === 'roll') {
        die = pickDie(ov, rer)
        // 手腕微後收蓄力 → 放手離手（無雙骰、無跳動）
        if (!reduce) {
          audio.diceRelease()
          setDiePhase('windup')
          await s.wait(150)
        }
        // F8：勾了重擲且擲到 19、20（或 ?ch6r3=19/20 指定觸發）：先落到 19/20 再跳起滾第二次
        const triggerReroll = rer && (ov.die === 19 || ov.die === 20 || (ov.die === undefined && Math.random() < 0.1))
        if (triggerReroll && !reduce) {
          const firstFace = ov.die === 19 || ov.die === 20 ? ov.die : Math.random() < 0.5 ? 19 : 20
          setDieTarget(firstFace)
          setDiePhase('rolling')
          setRollKey((k) => k + 1)
          await s.wait(1580)
          setRerollTag(firstFace)
          await s.wait(520)
          setRerollTag(null)
          audio.diceRelease()
          setDieTarget(die)
          setDiePhase('rerolling')
          setRollKey((k) => k + 1)
          await s.wait(1500)
        } else {
          setDieTarget(die)
          setDiePhase(reduce ? 'settled' : 'rolling')
          setRollKey((k) => k + 1)
          await s.wait(reduce ? 120 : 1600)
        }
        setDiePhase('settled')
        // 停穩分三拍：1. 先看清骰面數字 → 2. 20 格條該格與該門區段亮起 → 3. 桌面底緣顯示對應艙門
        setRevealStage(1)
        await s.wait(reduce ? 80 : 380)
        setFace(die)
        setRevealStage(2)
        await s.wait(reduce ? 80 : 320)
        setRevealStage(3)
        await s.wait(reduce ? 80 : 280)
        await s.say('CH6_032', 'CH6_032A')
        exit = dieExit(die, wFinal)
        await s.say(exit === '3A' ? 'CH6L_6E_DIE_A' : exit === '3B' ? 'CH6L_6E_DIE_B' : 'CH6L_6E_DIE_C')
      } else {
        // 60 秒沒擲：手連骰子一起收走，不滾
        setDiePhase('retracted')
        await s.wait(reduce ? 120 : 450)
        exit = '3B'
        await s.say('CH6L_6E_TIMEOUT')
      }
      // 她守哪個門、攔不攔得到：真的抽（算法照舊）
      const v3 = ov.v3 ?? Math.random()
      const u3 = ov.u3 ?? Math.random()
      const { fail3 } = r3Outcome(exit, v3, u3, qHer, rr)
      // 在前門或補給門被攔，夫人就出手
      const rt: ExitRoute = exitRouteOf(exit, fail3)
      setRoute(rt)
      setPhase('exit')
      audio.setMusic(['duty', 0])
      setClock('23:18')
      audio.setRain('platform')
      const toPier = walkVia(from3, DOOR[exit], PIER)
      setBeat({
        key: '6E4',
        time: '23:18',
        title: rt === 'VDB_LAUNCH' ? '范德堡夫人的小艇' : `奧斯卡走${EXIT_SHORT[exit]}`,
        decks: [DOOR[exit] === PLACE.supply ? 2 : DOOR[exit] === PLACE.pilot ? 6 : 4],
        oscar: rt === 'VDB_LAUNCH' ? walkVia(from3, DOOR[exit], { x: 256, y: 794 }) : toPier,
        vdb: rt === 'VDB_LAUNCH' ? [{ x: 215, y: 794 }] : undefined,
        ship: 'leaving',
        routes: doorRoutes(exit),
      })
      if (rt === 'FRONT_DOOR') {
        setStage('gangway')
        await s.say('CH6_033_FRONT')
      } else {
        setStage('map')
        if (rt === 'SUPPLY_DOOR') await s.say(...(act === 'roll' ? ['CH6L_6E_EXIT_SUPPLY', 'CH6L_6E_PIER'] : ['CH6L_6E_PIER']))
        else if (rt === 'PILOT_LADDER') await s.say('CH6L_6E_EXIT_PILOT', 'CH6L_6E_PIER')
        else if (rt === 'VDB_LAUNCH') await s.say('CH6_033_LAUNCH_P', 'CH6_033_LAUNCH', 'CH6_033_LAUNCH_A', 'CH6L_6E_LAUNCH_OK', 'CH6L_6E_PIER')
        else await s.say('CH6_033_SWIM', 'CH6L_6E_PIER')
      }
      // 23:48 船過防波堤，奧斯卡留在碼頭
      setClock('23:48')
      setStage('map')
      setBeat({ key: '6E5', time: '23:48', title: '子午線號開過防波堤', decks: [], oscar: [PIER], ship: 'breakwater' })
      audio.trainWhistle()
      await s.say('CH6_034', 'CH6_035', 'CH6_035A', 'CH6_035B')
      const contacts = (contact1 ? 1 : 0) + (contact2 ? 1 : 0)
      const r1Best = post[p1] <= Math.min(...Object.values(post)) + 1e-12
      const guarantee = act === 'roll' ? dieGuarantee(wFinal, rr) : 0.8
      const tot = wFinal.reduce((a, b) => a + b, 0)
      const weightsClose = act === 'roll' && wFinal.every((x, i) => Math.abs(x / tot - mm.p_star[i]) <= 0.05)
      const avoided = p2 !== b2
      const g = grade6E(contacts, fail3, r1Best, guarantee, avoided, weightsClose, avoided)
      setRun((r) => ({
        exitRoute: rt,
        rolledDie: act === 'roll',
        dieValue: die,
        weights: wFinal,
        grades: { ...r.grades, '6E': g },
        notes: { ...r.notes, '6E': `第一回合走${R1_NAME[p1]}・第二回合走${R2_NAME[p2]}・${act === 'roll' ? `骰子 ${wFinal.join('／')} 擲出 ${die}` : '沒有擲骰'}・${ROUTE_LABEL[rt]}・最壞被攔 ${guarantee.toFixed(3)}` },
      }))
      await s.wait(1200)
      next()
    },
    [],
  )

  // 空白鍵／Enter 也能擲骰（焦點在滑桿或勾選框上時不搶）
  const canRoll = phase === 'r3' && rollGate.waiting
  useEffect(() => {
    if (!canRoll) return
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.getAttribute('role') === 'slider' || el.tagName === 'BUTTON')) return
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        triggerRoll()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [canRoll, rollGate])

  const fails = dieFail(w, rr)
  const worst = Math.max(...fails)
  const sayingId = eng.speaking ? eng.line?.id : undefined

  // ------------------------------------------------------------- 上半：舞台
  const stageView = (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0A0F13]" style={{ containerType: 'size' }} data-testid="other-chair" data-stage={stage} data-qa-block={qaBlock || undefined}>
      {stage === 'map' && <ShipMapView beat={beat} onRoute={routeGate.waiting ? (id) => routeGate.fire(id) : undefined} />}
      {stage === 'window' && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden" style={{ width: 'max(100cqw, calc(100cqh * 1672 / 941))', aspectRatio: '1672 / 941' }} data-testid="stage-window" data-radio={radioLive ? '1' : '0'}>
          {/* F14：024～024B 左裁 il_sp6_06（放大 1.58 倍靠左，只留拖船、海面與船殼，窗裡的人不入鏡） */}
          <img
            src={assetUrl(WINDOW_PLATE)}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ transform: 'scale(1.58)', transformOrigin: '0% 50%' }}
            draggable={false}
          />
          {/* F14：025 起淡入 F4 疊好的三層無線電室；025D 變暗照舊 */}
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: radioLive ? 1 : 0, filter: dark ? 'brightness(0.28) saturate(0.6)' : 'brightness(1) saturate(1)' }}
            transition={{ duration: reduce ? 0 : 1.0 }}
          >
            <RadioRoomComposite />
          </motion.div>
        </div>
      )}
      {stage === 'gangway' && <img src={assetUrl(GANGWAY_PLATE)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
      {stage === 'dice' && (
        <DiceDesk
          diePhase={diePhase}
          dieTarget={dieTarget}
          rollKey={rollKey}
          face={face}
          revealStage={revealStage}
          rerollTag={rerollTag}
          throwVec={throwVec}
          canInteract={canRoll}
          onRoll={triggerRoll}
          w={w}
          total={total}
          reduce={!!reduce}
        />
      )}
      {/* 右上角：出防波堤前還有多久 */}
      {phase !== 'exit' && stage !== 'dice' && (
        <div className="absolute right-3 top-3 bg-[#0B1116]/85 px-2.5 py-1 text-right" data-testid="breakwater-countdown">
          <div className="font-serif-tc text-[12px] tracking-[0.12em] text-[#8E9BA3]">出防波堤前</div>
          <div className="font-mono text-[16px] text-[#E4C48F]">{minsLeft(clock)} 分</div>
        </div>
      )}
      <AnimatePresence>
        {typed && (
          <motion.div className="absolute bottom-3 left-3 max-w-[78%] bg-[#070B0F]/92 px-3 py-2 font-mono text-[13px] text-[#BFD8CF]" style={{ borderLeft: '2px solid #64807A' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="milo-typed">
            <div className="mb-0.5 font-serif-tc text-[12px] tracking-[0.14em] text-[#8E9BA3]">米洛（打字）</div>
            <TypeLine text={eng.script['CH6_025B']?.zh ?? ''} reduce={!!reduce} />
          </motion.div>
        )}
        {intercept && (
          <motion.div className="absolute left-3 top-3 bg-[#5B2724]/90 px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.14em] text-[#F0E4CC]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="intercepted">
            截到的保全頻道・海爾
          </motion.div>
        )}
      </AnimatePresence>
      {route && stage !== 'dice' && <div className="absolute bottom-3 right-3 bg-[#0B1116]/85 px-3 py-1 font-serif-tc text-[13px] tracking-[0.16em] text-[#F0E9DC]" data-testid="exit-route">{ROUTE_LABEL[route]}</div>}
    </div>
  )

  // ------------------------------------------------------------- 下半：紀錄、便條、骰子
  const habitTable = (
    <div className="paper-sheet min-w-0 flex-1 px-3 py-2" data-testid="habit-reveal">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] font-bold tracking-[0.12em] text-[#262E36]">昨晚的紀錄：奧斯卡怎麼轉彎</span>
        <span className="font-serif-tc text-[12px] text-[#665C50]">{f.habitKnown ? '昨晚的追逐' : '參考局'}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-[12px] text-[#3A3128]">
        {(
          [
            ['往水邊', f.habit.W, f.habit.nW],
            ['走員工通道', f.habit.S, f.habit.nS],
            ['往下層甲板', f.habit.D, f.habit.nD],
          ] as const
        ).map(([lab, k, n], i) => (
          <div key={lab} className="flex flex-col">
            <span className="font-serif-tc">{lab}</span>
            <span className="font-mono text-[15px] font-bold">
              {k}／{n} 次
            </span>
            <span className="font-mono text-[12px] text-[#665C50]">{r5Done ? `照表估 ${th[i].toFixed(2)}` : '　'}</span>
          </div>
        ))}
      </div>
    </div>
  )
  const note = (
    <div className="shrink-0 bg-[#E9E1CF] px-3 py-2 shadow-[0_6px_16px_rgba(0,0,0,0.4)]" style={{ transform: 'rotate(-1.2deg)' }} data-testid="ch5-note">
      <div className="font-serif-tc text-[12px] tracking-[0.16em] text-[#665C50]">抽屜裡的便條</div>
      <div className="font-serif-tc text-[18px] text-[#262E36]">{f.note}</div>
    </div>
  )
  const record = (phase === 'r1' || phase === 'r2') && showRecord && (
    <div className={`flex shrink-0 gap-3 ${R.showR ? 'flex-col items-stretch' : 'items-start'}`} data-testid="ada-record">
      {note}
      {habitTable}
    </div>
  )

  const setWeight = (i: 0 | 1, v: number) => {
    if (i === 0) {
      setWa(Math.min(v, total))
      if (v + wb > total) setWb(Math.max(0, total - v))
    } else setWb(Math.min(v, total - wa))
  }
  const locked = phase !== 'r3' || !rollGate.waiting || diePhase !== 'held' || face !== null
  const dice = stage === 'dice' && (
    <div className="flex shrink-0 flex-col gap-2 bg-[#0F161C]/92 px-3 py-2" data-testid="dice-panel">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.14em] text-[#E4DFD4]">二十面骰：哪幾面走哪個門</span>
        <span className="font-serif-tc text-[12px] text-[#8E9BA3]">只挑一個門，最壞 0.80 會被攔；排得最好可以壓到 {mm.v_star.toFixed(3)}</span>
      </div>
      <div className="flex h-6 w-full gap-px" aria-label="二十面骰分給三個門">
        {Array.from({ length: 20 }, (_, i) => {
          const n = i + 1
          if (n > total)
            return (
              <div key={n} className="flex flex-1 items-center justify-center bg-[#26313A] font-mono text-[12px] text-[#8E9BA3]">
                {n}
              </div>
            )
          const e = dieExit(n, w)
          const chosenExit = face !== null && face <= total ? dieExit(face, w) : null
          const isExact = face === n
          const inSegment = chosenExit !== null && e === chosenExit
          return (
            <div
              key={n}
              className="flex flex-1 items-center justify-center font-mono text-[12px] text-[#F0E9DC] transition-all duration-300"
              style={{
                background: EXIT_COLOR[e],
                outline: isExact ? '2px solid #F6EEDD' : undefined,
                boxShadow: isExact ? '0 0 10px rgba(242,232,210,0.45)' : inSegment ? 'inset 0 0 0 1px rgba(240,233,220,0.38)' : undefined,
                filter: isExact ? 'brightness(1.25)' : inSegment ? 'brightness(1.12)' : undefined,
                opacity: face !== null ? (isExact ? 1 : inSegment ? 0.92 : 0.42) : 1,
                transform: isExact ? 'translateY(-1px)' : undefined,
              }}
              data-face={n}
              data-exit={e}
              data-segment-lit={inSegment ? '1' : '0'}
            >
              {n}
            </div>
          )
        })}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {(['3A', '3B', '3C'] as Exit3[]).map((e, i) => (
          <div key={e} className="flex min-w-0 flex-col gap-0.5">
            <span className="font-serif-tc text-[13px] text-[#E4DCCB]">
              <span className="mr-1 inline-block h-2.5 w-2.5" style={{ background: EXIT_COLOR[e] }} />
              {EXIT_ZH[e]}
            </span>
            {i < 2 ? (
              <BrassSlider value={i === 0 ? wa : wb} min={0} max={total} step={1} onChange={(v) => setWeight(i as 0 | 1, v)} label={`${EXIT_ZH[e]} 的面數`} testid={`w-${e}`} disabled={locked} />
            ) : (
              <div className="flex h-6 items-center font-serif-tc text-[12px] text-[#8E9BA3]">剩下的面</div>
            )}
            <span className="font-mono text-[12px] text-[#D6CEBE]">
              {w[i]} 面・她守這裡時被攔 {fails[i].toFixed(3)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="font-serif-tc text-[12px] tracking-[0.1em] text-[#8E9BA3]">最壞會被攔的機會（她守哪個門都不會更糟）</div>
          <div className={`font-mono text-[28px] leading-none ${worst <= 0.36 ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}`} data-testid="die-guarantee">
            {worst.toFixed(3)}
          </div>
        </div>
        <button
          className={`flex items-center gap-2 px-2 py-1 font-serif-tc text-[13px] ${reroll ? 'bg-[#3A3120] text-[#F0E4CC] ring-1 ring-[#C8A679]' : 'bg-[#141C22] text-[#AEB8BF]'} disabled:opacity-50`}
          disabled={locked}
          aria-pressed={reroll}
          onClick={() => {
            const on = !reroll
            setReroll(on)
            const tt = on ? 18 : 20
            const a = Math.min(wa, tt)
            setWa(a)
            setWb(Math.min(wb, tt - a))
          }}
          data-testid="reroll-toggle"
        >
          <span className={`inline-block h-3 w-3 border border-[#C8A679] ${reroll ? 'bg-[#C8A679]' : ''}`} />
          擲到 19、20 重擲
        </button>
      </div>
    </div>
  )

  const leftCol = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      {stageView}
      {record}
      {dice}
    </div>
  )

  const rightActions =
    phase === 'r3' && rollGate.waiting ? (
      <ActionCard title={`60 秒內不擲，奧斯卡會自己走（${left}）`}>
        <button className="choice choice-accent text-left" onClick={() => triggerRoll()} data-testid="btn-roll">
          <div className="font-serif-tc text-[14px]">擲出二十面骰</div>
          <div className="text-[12px] text-[#8E9BA3]">
            {w.join('／')}・最壞被攔 {worst.toFixed(3)}
          </div>
        </button>
      </ActionCard>
    ) : routeGate.waiting && choices.length ? (
      <ActionCard title={phase === 'r1' ? '奧斯卡走哪一條？（也可以點剖面圖上的路）' : '這一次走哪一條？'}>
        {choices.map((c) => (
          <button key={c.id} className="choice text-left" onClick={() => routeGate.fire(c.id)} data-testid={`route-${c.id}`}>
            <div className="font-serif-tc text-[14px]">{c.label}</div>
            {c.sub && <div className="text-[12px] text-[#8E9BA3]">{c.sub}</div>}
          </button>
        ))}
      </ActionCard>
    ) : undefined

  const portrait = haierOn ? <HaierFrame speaking={sayingId?.startsWith('CH6_025') ?? false} /> : undefined

  return (
    <Ch6Shell
      step={4}
      title={phase === 'exit' ? '九號碼頭' : '子午線號・離港'}
      subtitle="伍 隔海對局"
      clock={clock}
      clockSub={phase === 'exit' ? '九號碼頭' : '離港倒數'}
      progress={{ intro: 0.05, r1: 0.25, r2: 0.5, r3: 0.75, exit: 1 }[phase]}
      left={leftCol}
      goal={phase === 'r3' ? '把二十面分給三個門：不管她守哪個門，被攔的機會都一樣低' : phase === 'r2' ? '她在猜你會怎麼躲' : phase === 'r1' ? '她會派人守哪一條？' : phase === 'exit' ? '奧斯卡下船' : '有人切進頻道'}
      showR={R.showR}
      rightActions={rightActions}
      portrait={portrait}
      sabineBlank
    />
  )
}

const minsLeft = (clock: string) => {
  const [h, m] = clock.split(':').map(Number)
  return Math.max(0, 23 * 60 + 48 - (h * 60 + m))
}

/** 右欄：海爾正式正面肖像（與奧斯卡／米洛右欄通訊框風格一致） */
function HaierFrame({ speaking }: { speaking: boolean }) {
  return (
    <motion.div className="relative w-full shrink-0 bg-[#1A2026] p-1.5 pb-2 shadow-[0_12px_28px_rgba(0,0,0,0.62)] ring-1 ring-[#8A9095]/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="haier-frame">
      <div className="relative w-full overflow-hidden bg-[#141B21]" style={{ height: 'clamp(182px, 31vh, 256px)' }}>
        <img
          src={assetUrl(HAIER_PORTRAIT_SRC)}
          alt="海爾"
          className="h-full w-full object-cover object-top"
          draggable={false}
        />
      </div>
      <div className="mt-1.5 flex items-baseline justify-between px-1">
        <span className="font-serif-tc text-[13px] font-bold tracking-[0.2em] text-[#E4DCCB]">海爾</span>
        <span className="font-serif-tc text-[12px] tracking-[0.14em] text-[#8A9095]">{speaking ? '切進我們的頻道' : '頻道上'}</span>
      </div>
    </motion.div>
  )
}

/** 米洛在艾達螢幕上打的那一行字 */
function TypeLine({ text, reduce }: { text: string; reduce: boolean }) {
  const [n, setN] = useState(reduce ? text.length : 0)
  useEffect(() => {
    if (reduce) return
    const id = window.setInterval(() => setN((x) => (x >= text.length ? x : x + 1)), 45)
    return () => window.clearInterval(id)
  }, [text, reduce])
  return (
    <span>
      {text.slice(0, n)}
      <span className="animate-pulse">▍</span>
    </span>
  )
}

/** F8 精修：艾達的桌上（A142）＋空手（A159）＋立體二十面骰（A160），支援直接單擊或拖曳投擲（僅影響視覺軌跡，不影響 RNG） */
function DiceDesk({
  diePhase,
  dieTarget,
  rollKey,
  face,
  revealStage,
  rerollTag,
  throwVec,
  canInteract,
  onRoll,
  w,
  total,
  reduce,
}: {
  diePhase: 'held' | 'windup' | 'rolling' | 'rerolling' | 'settled' | 'retracted'
  dieTarget: number
  rollKey: number
  face: number | null
  revealStage: 0 | 1 | 2 | 3
  rerollTag: number | null
  throwVec: DieThrowVec | null
  canInteract: boolean
  onRoll: (vec?: DieThrowVec) => void
  w: number[]
  total: number
  reduce: boolean
}) {
  const e = face !== null && face <= total ? dieExit(face, w) : null
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ id: number; x0: number; y0: number } | null>(null)
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null)
  const [pos, setPos] = useState({ x: 54.6, y: 47.2, h: 0 })

  useEffect(() => {
    if (diePhase === 'held') setPos({ x: 54.6, y: 47.2, h: 0 })
    else if (diePhase === 'settled' && reduce) setPos({ x: 45.5, y: 58, h: 0 })
  }, [diePhase, reduce])
  const onRollRef = useRef(onRoll)
  onRollRef.current = onRoll
  const canInteractRef = useRef(canInteract)
  canInteractRef.current = canInteract

  useEffect(() => {
    if (!canInteract) {
      dragRef.current = null
      setDrag(null)
    }
  }, [canInteract])

  // 全域 pointermove／pointerup：不論游標或手指拖到畫面哪裡放開，都能穩定完成投擲
  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current
      if (!d || d.id !== ev.pointerId) return
      setDrag({ dx: ev.clientX - d.x0, dy: ev.clientY - d.y0 })
    }
    const onEnd = (ev: PointerEvent, cancelled: boolean) => {
      const d = dragRef.current
      if (!d || d.id !== ev.pointerId) return
      dragRef.current = null
      const dx = ev.clientX - d.x0
      const dy = ev.clientY - d.y0
      setDrag(null)
      if (cancelled || !canInteractRef.current) return
      const dist = Math.hypot(dx, dy)
      if (dist < 10) {
        onRollRef.current()
        return
      }
      const power = Math.min(1, dist / 140)
      const throwDx = dx > 18 ? -Math.min(1, dx / 130) : Math.max(-1, dx / 130)
      const throwDy = dx > 18 ? -Math.max(-1, Math.min(1, dy / 130)) * 0.7 : Math.max(-1, Math.min(1, dy / 130))
      onRollRef.current({ dx: throwDx, dy: throwDy, power })
    }
    const handleUp = (ev: PointerEvent) => onEnd(ev, false)
    const handleCancel = (ev: PointerEvent) => onEnd(ev, true)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
    }
  }, [])

  const rollingNow = diePhase === 'rolling' || diePhase === 'rerolling'
  const showHand = diePhase === 'held' || diePhase === 'windup'
  const retracted = diePhase === 'retracted'
  const onDesk = rollingNow || diePhase === 'settled'
  const dieMode = diePhase === 'held' || diePhase === 'windup' || retracted ? 'held' : rollingNow ? 'rolling' : 'settled'
  const shadowScale = 1 - pos.h * 0.38
  const shadowOpacity = Math.max(0.18, 0.72 - pos.h * 0.48)

  // 拖曳偏移轉成輕微視覺拉動（百分比）；手腕與指間骰子同步微動
  const dragDist = drag ? Math.hypot(drag.dx, drag.dy) : 0
  const maxPullPx = 110
  const pullNorm = drag ? { x: Math.max(-1, Math.min(1, drag.dx / maxPullPx)), y: Math.max(-1, Math.min(1, drag.dy / maxPullPx)) } : null
  const handOffsetX = diePhase === 'windup' ? 2.1 : pullNorm ? pullNorm.x * 2.4 : 0
  const handOffsetY = diePhase === 'windup' ? -1.3 : pullNorm ? pullNorm.y * 1.9 : 0

  const onPointerDown = (ev: React.PointerEvent<HTMLButtonElement>) => {
    if (!canInteract) return
    ev.preventDefault()
    dragRef.current = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY }
    setDrag({ dx: 0, dy: 0 })
  }

  // 拖曳時的極淡舊黃銅方向預告點（僅視覺提示，不搶手繪質感）
  const guideDx = drag && dragDist >= 10 ? (drag.dx > 18 ? -Math.min(1, drag.dx / 130) : Math.max(-1, drag.dx / 130)) : 0
  const guideDy = drag && dragDist >= 10 ? (drag.dx > 18 ? -Math.max(-1, Math.min(1, drag.dy / 130)) * 0.7 : Math.max(-1, Math.min(1, drag.dy / 130))) : 0
  const guidePwr = Math.min(1, dragDist / 140)
  const guideEndX = Math.max(24, Math.min(62, 45.5 + guideDx * (11 + guidePwr * 7)))
  const guideEndY = Math.max(39, Math.min(67, 57.5 + guideDy * (8 + guidePwr * 5)))

  return (
    <div className="relative h-full w-full overflow-hidden" data-testid="dice-desk" data-die-phase={diePhase}>
      <div
        ref={stageRef}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden"
        style={{ width: 'max(100cqw, calc(100cqh * 1672 / 941))', aspectRatio: '1672 / 941' }}
      >
        <img src={assetUrl(DESK_SRC)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        {/* 拖曳投擲時的克制舊黃銅虛線弧（僅拖動超過 10px 出現） */}
        {canInteract && drag && dragDist >= 10 && !reduce && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[5] h-full w-full" aria-hidden>
            <path
              d={`M ${pos.x + handOffsetX} ${pos.y + handOffsetY} Q ${(pos.x + guideEndX) / 2} ${Math.min(pos.y, guideEndY) - 6} ${guideEndX} ${guideEndY}`}
              fill="none"
              stroke="rgba(200,166,121,0.45)"
              strokeWidth="0.35"
              strokeDasharray="1.1 1.4"
            />
            <circle cx={guideEndX} cy={guideEndY} r="0.9" fill="none" stroke="rgba(200,166,121,0.52)" strokeWidth="0.28" />
          </svg>
        )}
        {/* 桌上影子（跟著高度變大變小） */}
        {onDesk && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${pos.x}%`,
              top: `${pos.y + pos.h * 11 + 3.8}%`,
              width: `${8.2 * shadowScale}%`,
              height: `${3.1 * shadowScale}%`,
              background: 'radial-gradient(ellipse, rgba(6,4,3,0.85) 0%, rgba(6,4,3,0.35) 55%, rgba(6,4,3,0) 100%)',
              opacity: shadowOpacity,
              filter: `blur(${2 + pos.h * 5}px)`,
            }}
          />
        )}
        {/* 立體二十面骰（在手的下面，讓 A159 指尖壓住骰子邊緣；60 秒沒擲連手一起往右下收走） */}
        <motion.div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${pos.x + (showHand ? handOffsetX : 0)}%`,
            top: `${pos.y + (showHand ? handOffsetY : 0)}%`,
            width: '9.4%',
            aspectRatio: '1',
          }}
          animate={retracted ? { x: '160%', y: '140%', opacity: 0 } : { x: '0%', y: '0%', opacity: 1 }}
          transition={{ duration: reduce ? 0 : 0.35, ease: 'easeIn' }}
          data-testid="die-face"
          data-face={face ?? ''}
          aria-live="polite"
          aria-label={face ? `骰子停在 ${face}` : '骰子'}
        >
          <Die3D
            mode={dieMode}
            target={dieTarget}
            rollKey={rollKey}
            durationMs={1560}
            reduce={reduce}
            throwVec={throwVec}
            pullTilt={pullNorm}
            onMotion={setPos}
            onBounce={(strength) => audio.diceBounce(strength)}
          />
        </motion.div>
        {/* 空手 A159（在骰子上方，蓄力微收→離手往右下滑出，絕無雙骰跳動） */}
        <AnimatePresence>
          {showHand && (
            <motion.img
              key="hand-open"
              src={assetUrl(HAND_OPEN_SRC)}
              alt=""
              className="pointer-events-none absolute inset-0 z-20 h-full w-full object-cover"
              initial={{ opacity: 0, x: '6%', y: '4%' }}
              animate={{ opacity: 1, x: `${handOffsetX}%`, y: `${handOffsetY}%` }}
              exit={{ opacity: 0, x: '15%', y: '17%' }}
              transition={{ duration: reduce ? 0 : drag ? 0.04 : diePhase === 'windup' ? 0.14 : 0.34, ease: 'easeInOut' }}
              draggable={false}
            />
          )}
        </AnimatePresence>
        {/* 直接點擊或拖曳骰子互動熱區（滑鼠＋觸控；不阻擋右側按鈕） */}
        {canInteract && (
          <button
            type="button"
            className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-full touch-none outline-none focus-visible:ring-1 focus-visible:ring-[#C8A679]/80 ${drag ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{ left: `${pos.x + handOffsetX}%`, top: `${pos.y + handOffsetY}%`, width: '16%', aspectRatio: '1' }}
            onPointerDown={onPointerDown}
            aria-label="點一下或拖曳擲出二十面骰"
            data-testid="die-interactive"
          />
        )}
      </div>
      {/* 可視區底緣提示與結果細條（絕不因 16:9 裁切而溢出視窗） */}
      {canInteract && !drag && (
        <div className="pointer-events-none absolute bottom-2.5 left-1/2 z-30 -translate-x-1/2 font-serif-tc text-[12px] tracking-[0.14em] text-[#D6CEBE]/82" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.9)' }}>
          點擊或拖曳骰子擲出
        </div>
      )}
      {rerollTag !== null && (
        <motion.div
          className="pointer-events-none absolute bottom-2.5 left-1/2 z-30 -translate-x-1/2 border-b border-[#C8A679]/70 bg-[#0B1116]/72 px-3 py-1 font-serif-tc text-[13px] tracking-[0.16em] text-[#E4C48F]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          data-testid="die-reroll-tag"
        >
          {rerollTag}・重擲
        </motion.div>
      )}
      {diePhase === 'settled' && revealStage >= 3 && face !== null && e && (
        <motion.div
          className="pointer-events-none absolute bottom-2.5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 border-b border-[#C8A679]/55 bg-[#0B1116]/62 px-3.5 py-1 font-serif-tc text-[14px] tracking-[0.16em] text-[#F0E4CC] backdrop-blur-[2px]"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.35 }}
          data-testid="die-result"
        >
          <span className="inline-block h-2 w-2" style={{ background: EXIT_COLOR[e] }} />
          <span className="font-mono text-[#E4C48F]">{face}</span>
          <span>・</span>
          <span>{EXIT_ZH[e]}</span>
        </motion.div>
      )}
    </div>
  )
}
