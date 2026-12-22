/* CH6 第二輪全章檢查（CH6_ALL_Claude.md 第 12 步）。
   一、兩份劇本一字不差、146 筆；lines.ts 44 筆；id 不重複；每一句等於補丁定稿（指紋）。
   二、停播的 8 句沒有任何 say 播得到；新增的 93 筆都播得到；每一句在用的台詞都有人播。
   三、每一場的台詞順序與條件（原始碼裡第一次出現的先後＋分支的判斷式；退路：靜態比對，不跑 React 序列）。
   四、R1–R6 的正解照舊通過，答案（各種輸入）跟 main 9c9c624 一樣（指紋）。
   五、grade6A–E 在 2,848 組固定輸入上跟 main 9c9c624 一樣（指紋）。
   六、場六：二十面骰與她守的門真的隨機，200 局三個門都走得到；?ch6r3= 指定照用；前門或補給門被攔，夫人的小艇出手。
   七、本章畫面上的字（字串與 JSX 文字，不含註解與程式名稱）和台詞不再出現停用的字（CH6_021D 是台詞，例外）；字不小於 12px。
   八、ci_ch6_flags 欄位不變；沒有前面章節的存檔也能直接開始。 */
import { Interp, numValue } from '../rlab/rmini'
import { solution } from '../rlab/tasks'
import type { RTask } from '../rlab/tasks'
import * as CORE from '../chapters/ch6/core'
import type { Alloc, Habit, Sp6Truth, Tier } from '../chapters/ch6/core'
import { exitRouteOf, parseR3Override, pickDie, r3Outcome, rollDie } from '../chapters/ch6/dice'
import { loadCh6Flags } from '../chapters/ch6/flags'
import { CH6_LOCAL_LINES } from '../chapters/ch6/lines'
import * as TASKS from '../chapters/ch6/tasks'
import type { ScriptFile, ScriptLine } from '../data/types'
import { must, same } from './harness'
import type { Check, Ctx } from './harness'
import { pngExists } from './ch4-png'

const fnv = (s: string) => {
  let h = 0x811c9dc5
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
const truth = (ctx: Ctx) => JSON.parse(ctx.file('public/data/sp6_truth.json')) as Sp6Truth

/* ---------------------------------------------------------------- 四、五：指紋（也給基準腳本用舊版模組跑） */
type CoreMod = typeof CORE
type TasksMod = typeof TASKS
/** 跑一題 R：setup → 正解 → check；回傳數值變數（照名稱排序、取到 1e-9） */
function runTask(t: RTask): { ok: true | string; vals: string } {
  const it = new Interp()
  it.env.set('p_ok', { t: 'num', v: [0.9] })
  if (t.setup) it.run(t.setup)
  it.run(solution(t))
  const ok = t.check(it, solution(t))
  const vals = [...it.env.keys()]
    .sort()
    .map((k) => {
      const v = numValue(it.env.get(k))
      return v ? `${k}=${v.map((x) => (Number.isFinite(x) ? x.toFixed(9) : String(x))).join(',')}` : ''
    })
    .filter(Boolean)
    .join(';')
  return { ok, vals }
}
const KS = [
  [3, 1, 1, 0, 0, 0],
  [5, 0, 0, 0, 0, 0],
  [2, 1, 1, 1, 0, 0],
  [3, 0, 1, 0, 1, 0],
  [1, 1, 1, 1, 1, 0],
  [4, 1, 0, 0, 0, 0],
  [3, 1, 0, 0, 0, 1],
]
const HABITS: Habit[] = [
  { W: 5, nW: 6, S: 4, nS: 5, D: 3, nD: 4 },
  { W: 6, nW: 6, S: 5, nS: 5, D: 4, nD: 4 },
  { W: 0, nW: 6, S: 0, nS: 5, D: 0, nD: 4 },
  { W: 3, nW: 6, S: 2, nS: 5, D: 1, nD: 4 },
  { W: 1, nW: 6, S: 4, nS: 5, D: 4, nD: 4 },
]
export function rFingerprint(core: CoreMod, tasks: TasksMod, t: Sp6Truth): { fp: string; n: number; fails: string[] } {
  const list: RTask[] = [tasks.taskR1(), tasks.taskR4(t), tasks.taskR6(false), tasks.taskR6(true)]
  for (const k of KS) {
    list.push(tasks.taskR2(k))
    const demo = core.demoInit(k)
    if (demo.fl.length) list.push(tasks.taskR3(demo, core.d0Of(demo.m, false, demo.fl.includes('R'), false)))
  }
  for (const h of HABITS) list.push(tasks.taskR5(h))
  const fails: string[] = []
  const vals = list.map((task) => {
    const r = runTask(task)
    if (r.ok !== true) fails.push(`${task.id}：${r.ok}`)
    return `${task.id}|${r.vals}`
  })
  return { fp: fnv(vals.join('\n')), n: list.length, fails }
}
const TIERS: Tier[] = ['ROUT', 'COLLAPSE', 'REMEDY', 'SAFETY_NET']
const B = [false, true]
/** 5 顆存根分給 6 個人的全部排法（462 種） */
function allocs(core: CoreMod): Alloc[] {
  const out: Alloc[] = []
  const rec = (i: number, left: number, cur: number[]) => {
    if (i === 5) {
      const ks = [...cur, left]
      out.push(Object.fromEntries(core.PLAN_GUESTS.map((g, j) => [g, ks[j]])) as Alloc)
      return
    }
    for (let x = 0; x <= left; x++) rec(i + 1, left - x, [...cur, x])
  }
  rec(0, 5, [])
  return out
}
export function gradeFingerprint(core: CoreMod, t: Sp6Truth): { fp: string; n: number } {
  const g: string[] = []
  const s = (x: { outcome: string; judgment: string; analysis: string }) => x.outcome + x.judgment + x.analysis
  for (const a of allocs(core)) for (const tier of TIERS) for (const rr of B) g.push(s(core.grade6A(a, t, tier, rr)))
  for (const tier of TIERS) for (const a of B) for (const b of B) for (const c of B) for (const d of B) g.push(s(core.grade6B(tier, a, b, c, d)))
  for (const fd of [null, 0, 1, 2, 3]) for (const a of B) for (const b of B) for (const c of B) for (const d of B) g.push(s(core.grade6C(fd, a, b, c, d)))
  for (const a of B) for (const b of B) for (const c of B) for (const d of B) g.push(s(core.grade6D(a, b, c, d)))
  for (const ct of [0, 1, 2]) for (const f3 of B) for (const r1 of B) for (const gu of [0.33, 0.335, 0.347, 0.36, 0.37, 0.5, 0.8]) for (const a of B) for (const b of B) for (const c of B) g.push(s(core.grade6E(ct, f3, r1, gu, a, b, c)))
  return { fp: fnv(g.join(',')), n: g.length }
}
/** main 9c9c624 的 core.ts、tasks.ts 跑同一套輸入得到的指紋（BUILD/tools 外的一次性基準腳本算出，見回報） */
const BASE_R_FP = 'b9b2b0e2'
const BASE_GRADE_FP = 'd6b08bfb'

const LINE_DIGEST: Record<string, string> = {
  CH6_001: '628c84df',
  CH6_002: '1af75c6a',
  CH6_001B: '1b173e60',
  CH6_001C: '8e6fb64c',
  CH6_001D: 'fb31d617',
  CH6_001E: 'ae1bb4a2',
  CH6_001F: 'c697a9fb',
  CH6_003: '7159dad9',
  CH6_004: '78b0aea0',
  CH6_002A: '0eb32ec4',
  CH6_002B: '8f920fcd',
  CH6_005: '5f4b5eff',
  CH6_006: 'bdbd7bc3',
  CH6_006A: '355f5bb2',
  CH6_008_BDAY: '3ec01357',
  CH6_008_ASK: 'de8465d1',
  CH6_008_O: '459efb8f',
  CH6_008_K: '94a1e6e4',
  CH6_008_D: '445663cd',
  CH6_008_P: '33ed71f0',
  CH6_008_V: '11eae273',
  CH6_007: '3c448705',
  CH6_007A: '1609a570',
  CH6_007B: '2945fd6f',
  CH6_008_SIGN: 'f45d7ace',
  CH6_008_SIGN2: '450a3031',
  CH6_009_OK: 'e4f46e27',
  CH6_008: 'af705eac',
  CH6_008_R: 'd35c2e6e',
  CH6_008_W: '29ab3e3f',
  CH6L_6A_SOMM_V: 'c6698a18',
  CH6_009_REF: 'd3b994a2',
  CH6_009B: 'dad4451f',
  CH6_009C: '8650dc79',
  CH6_009D_OK: 'c481f654',
  CH6_009D_SHORT: 'fb0a7dcd',
  CH6_009E: 'ad4b3576',
  CH6_009F: '5dcfdfbc',
  CH6_009G: '74dd58e7',
  CH6_009H: '6a335111',
  CH6_009_ALT: '82dc145a',
  CH6_010: '55eb79e9',
  CH6_010A: '5094d396',
  CH6_011: '3bbb8a15',
  CH6_012_KROLL: '5cdd52ae',
  CH6_013_DASK: 'ceafd98f',
  CH6L_6B_DASK_NOT: 'bbd1c497',
  CH6_014_PELL: 'e63a299e',
  CH6_015_VDB: '044cffbb',
  CH6L_6B_VDB_NOT: '5cd324c1',
  CH6L_6B_ROCHE_SELF: '844a392f',
  CH6L_6B_ANDRE: '7499dd13',
  CH6_016_SELWYN: '2ae057c6',
  CH6_017_ROCHE: '25557f73',
  CH6_017A: '8ee9bee8',
  CH6_018: '31832b8f',
  CH6_018A: 'f1558c7c',
  CH6_018B: 'c3b8f28d',
  CH6_018C: 'fed3ce40',
  CH6_019: '7e4076d0',
  CH6_019A: '91177a51',
  CH6_018D: '1eee0593',
  CH6L_6C_STALL1_MILO: '642f365a',
  CH6L_6C_STALL2_MILO: '2c8e0c9f',
  CH6L_6C_SIT_KROLL0: '778d33b3',
  CH6L_6C_SIT_ROCHE0: '4eb40cae',
  CH6L_6C_SIT_ROCHE2: '36b84777',
  CH6_020_CLEAN: '6d7e021c',
  CH6_020_DISC: 'c4e30cb4',
  CH6_020_DISC_VDB: '3f2349f8',
  CH6_021P1: 'ab80efbd',
  CH6_021P2: 'f03c0f55',
  CH6_021P3: 'a1fa6b4e',
  CH6_021: '498d30e3',
  CH6_021A: '61b3c8e0',
  CH6_021B: 'ba5f961b',
  CH6_021C: '94c12813',
  CH6_021D: '05b2c178',
  CH6_022: '589c51d0',
  CH6_022A: '316b625c',
  CH6_022D: '9316bf90',
  CH6_022B: '487dbf44',
  CH6_022C: '7f93dc5d',
  CH6_023_GO: '3efe6bde',
  CH6_023_RIGHT: 'faca8ea6',
  CH6_023_WRONG: 'ade1f2f5',
  CH6_023_WRONG2: 'a447eb6d',
  CH6_024: 'fcabfe04',
  CH6_024A: 'c35074f9',
  CH6_024B: '1111d18f',
  CH6_025: 'bac87dbf',
  CH6_025A: '088eca57',
  CH6_025B: '60e9dddc',
  CH6_025C: 'fe7b85eb',
  CH6_025D: '05594bfa',
  CH6_025E: '225b1bfc',
  CH6_026: '0dcad85b',
  CH6_026A: '505ac9be',
  CH6_026B: 'a31d1b32',
  CH6_027_R1_OK: '5127cfdd',
  CH6_027_R1_HIT: '765485e7',
  CH6_028: 'd745d393',
  CH6_029_R2_KROLL: 'b4ada90f',
  CH6_029_R2_OK: 'af438a3a',
  CH6_030: 'c6d4237e',
  CH6_030A: 'ebf740e1',
  CH6_031: '8cd99859',
  CH6_032: 'e74505bb',
  CH6_032A: '3b71b1e6',
  CH6_033_FRONT: 'd754aad6',
  CH6_033_LAUNCH_P: '9b161b50',
  CH6_033_LAUNCH: '67ea231b',
  CH6_033_LAUNCH_A: '02c45bc2',
  CH6_033_SWIM: 'cdb1ec81',
  CH6_034: '09cbf888',
  CH6_035: '3ae74cec',
  CH6_035A: 'd24580f4',
  CH6_035B: '52bfa807',
  CH6_036: '7261f7c0',
  CH6_036A: '6249faaa',
  CH6_037: 'de315733',
  CH6_037C: 'b60bc08b',
  CH6_037D: 'b037d531',
  CH6_037A: 'b8010b10',
  CH6_037E: 'f619e068',
  CH6_037F: 'de0000c4',
  CH6_037B: '4efa8b04',
  CH6_038: 'fc854a38',
  CH6_038A: 'a8253e0a',
  CH6_038C: '4120de69',
  CH6_038D: '4049cabb',
  CH6_038B: 'a5640662',
  CH6_039: 'c634f7d8',
  CH6_039A: '4c57b391',
  CH6_040_NAVY: 'f4e1fd5a',
  CH6_040_CRIMSON: 'a0c9cdee',
  CH6_040_SELF: 'f8a3b139',
  CH6_039B: '561a2daa',
  CH6_041: '9c401b48',
  CH6_042: '720c18ee',
  CH6_043: 'f9d2c183',
  CH6_043A: 'e789ad32',
  CH6_044: '5ec9b7a9',
  CH6_044A: '8c663a01',
  CH6_044B: '9ab81801',
  CH6_044C: '312bee88',
  CH6L_6A_OPEN: '993aded4',
  CH6L_6A_ADA_IRONED: 'a136db97',
  CH6L_6A_FINK_TWO: '813b71aa',
  CH6L_6A_SOMM: '91f6434f',
  CH6L_6A_ROCHE: '71028fad',
  CH6L_6A_SENT: 'b3592fd7',
  CH6L_6A_SYNC_FAIL: 'ca8b7f37',
  CH6L_6B_KROLL_NOT: '9afaf31a',
  CH6L_6B_PELL_LOW: 'f7372d41',
  CH6L_6B_I1: 'bdf7f772',
  CH6L_6B_I1_EARLY: '88837643',
  CH6L_6B_I2: 'bc882bba',
  CH6L_6B_I2_ROCHE: '613d09f2',
  CH6L_6B_I3: '7e3e7d58',
  CH6L_6B_I3_DASK: '4dedb6d9',
  CH6L_6B_I3_NONE: 'bd1edc64',
  CH6L_6B_SAFETY: '98f86bd3',
  CH6L_6B_SAFETY_SELWYN: '10a6f026',
  CH6L_6B_DESSERT: '4545028c',
  CH6L_6B_OVER: '78156969',
  CH6L_6B_REMEDY_NEED: '1c076a40',
  CH6L_6C_LOCK: '1184ee2d',
  CH6L_6C_SIT_KROLL: '547ba655',
  CH6L_6C_SIT_ROCHE: '412ba787',
  CH6L_6C_STALL1: '44c092d5',
  CH6L_6C_STALL1_PELL: 'be74a7e4',
  CH6L_6C_STALL2: 'dee44624',
  CH6L_6C_STALL2_SELWYN: '64fac797',
  CH6L_6C_NONE: '035f2754',
  CH6L_6C_START: 'ce94b159',
  CH6L_6D_PULL_C: 'e5946529',
  CH6L_6E_R1_C: '79a2dad3',
  CH6L_6E_R1_LUCK: '425ec47a',
  CH6L_6E_R2_PLAIN: 'f712e8b8',
  CH6L_6E_R2_ADA: '4b100e94',
  CH6L_6E_DIE_A: 'ce2d3d6e',
  CH6L_6E_DIE_B: '0f4d4ff9',
  CH6L_6E_DIE_C: '0a0b65c9',
  CH6L_6E_TIMEOUT: 'ca25d21a',
  CH6L_6E_EXIT_SUPPLY: 'e927f7ff',
  CH6L_6E_EXIT_PILOT: '3baae63f',
  CH6L_6E_LAUNCH_OK: '93c83110',
  CH6L_6E_PIER: '4293e49a',
  CH6L_EP_REPLY: '0b3e4945',
}
const RETIRED = 'CH6L_6A_OPEN CH6_003 CH6_004 CH6L_6A_ADA_IRONED CH6_009_REF CH6L_6B_I1_EARLY CH6_023_RIGHT CH6_027_R1_HIT CH6L_EP_REPLY'.split(' ')
const ADDED = 'CH6_001B CH6_001C CH6_001D CH6_001E CH6_001F CH6_002A CH6_002B CH6_006A CH6_008_BDAY CH6_008_ASK CH6_008_O CH6_008_K CH6_008_D CH6_008_P CH6_008_V CH6_008_R CH6_008_W CH6L_6A_SOMM_V CH6_007A CH6_007B CH6_008_SIGN CH6_008_SIGN2 CH6_009_OK CH6_009B CH6_009C CH6_009D_OK CH6_009D_SHORT CH6_009E CH6_009F CH6_009G CH6_009H CH6_010A CH6L_6B_DASK_NOT CH6L_6B_VDB_NOT CH6L_6B_ROCHE_SELF CH6L_6B_ANDRE CH6_017A CH6_018A CH6_018B CH6_018C CH6_019A CH6_018D CH6L_6C_STALL1_MILO CH6L_6C_STALL2_MILO CH6L_6C_SIT_KROLL0 CH6L_6C_SIT_ROCHE0 CH6L_6C_SIT_ROCHE2 CH6_020_DISC_VDB CH6_021P1 CH6_021P2 CH6_021P3 CH6_021A CH6_021B CH6_021C CH6_021D CH6_022A CH6_022D CH6_022B CH6_022C CH6_023_GO CH6_023_WRONG2 CH6_024A CH6_024B CH6_025A CH6_025B CH6_025C CH6_025D CH6_025E CH6_026A CH6_026B CH6_030A CH6_032A CH6_033_LAUNCH_P CH6_033_LAUNCH_A CH6_035A CH6_035B CH6_036A CH6_037C CH6_037D CH6_037A CH6_037E CH6_037F CH6_037B CH6_038A CH6_038C CH6_038D CH6_038B CH6_039A CH6_039B CH6_043A CH6_044A CH6_044B CH6_044C'.split(' ')

/* ---------------------------------------------------------------- 二、三：哪些台詞播得到、先後與條件 */
const SAY_FILES = ['Opening.tsx', 'Act6A.tsx', 'Act6B.tsx', 'Act6C.tsx', 'Act6D.tsx', 'Act6E.tsx', 'Epilogue.tsx'].map((f) => `src/chapters/ch6/${f}`)
function reachable(ctx: Ctx): { ids: Set<string>; code: Record<string, string> } {
  const ids = new Set<string>()
  const code: Record<string, string> = {}
  for (const f of SAY_FILES) {
    const src = stripComments(ctx.file(f))
    code[f.split('/').pop()!] = src
    for (const m of src.matchAll(/['`"](CH6L?_[A-Z0-9_]+)['`"]/g)) ids.add(m[1])
    must(!/`CH6L?_[A-Z0-9_]*\$\{/.test(src), `${f} 有帶變數的台詞 id，檢查讀不到它會展開成哪幾句`)
  }
  return { ids, code }
}
/** 工作單第 4–10 步每一場的播放順序（原始碼裡第一次出現的位置要照這個先後） */
const ORDER: Record<string, string> = {
  'Opening.tsx': 'CH6_001 CH6_002 CH6_001B CH6_001C CH6_001D CH6_001E CH6_001F',
  'Act6A.tsx': 'CH6_002A CH6_002B CH6_005 CH6_006 CH6_006A CH6_008_BDAY CH6_008_ASK CH6_007 CH6_007A CH6_007B CH6_008_SIGN CH6_008_SIGN2 CH6L_6A_SENT CH6_009_OK CH6_009_ALT CH6L_6A_SYNC_FAIL',
  'Act6B.tsx': 'CH6_009B CH6_009C CH6_009D_OK CH6_009D_SHORT CH6_009E CH6_009F CH6_009G CH6_009H CH6_010 CH6_010A CH6_011 CH6L_6B_REMEDY_NEED CH6L_6B_I2 CH6L_6B_I2_ROCHE CH6L_6B_I3 CH6L_6B_I3_DASK CH6L_6B_I3_NONE CH6L_6B_SAFETY CH6L_6B_SAFETY_SELWYN CH6_016_SELWYN CH6_017_ROCHE CH6L_6B_DESSERT',
  'Act6C.tsx': 'CH6_017A CH6_018 CH6L_6C_NONE CH6_018A CH6_018B CH6_018C CH6_019 CH6_019A CH6_018D CH6L_6C_START CH6_020_DISC CH6_020_DISC_VDB CH6_020_CLEAN',
  'Act6D.tsx': 'CH6_021P1 CH6_021P2 CH6_021P3 CH6_021 CH6_021A CH6_021B CH6_021C CH6_021D CH6_022 CH6_022A CH6_022D CH6_022B CH6_022C CH6_023_GO CH6L_6D_PULL_C CH6_023_WRONG CH6_023_WRONG2',
  'Act6E.tsx': 'CH6_024 CH6_024A CH6_024B CH6_025 CH6_025A CH6_025B CH6_025C CH6_025D CH6_025E CH6_026 CH6_026A CH6_026B CH6L_6E_R1_LUCK CH6L_6E_R1_C CH6_027_R1_OK CH6_028 CH6_029_R2_KROLL CH6L_6E_R2_PLAIN CH6_029_R2_OK CH6L_6E_R2_ADA CH6_030 CH6_030A CH6_031 CH6_032 CH6_032A CH6L_6E_DIE_A CH6L_6E_DIE_B CH6L_6E_DIE_C CH6L_6E_TIMEOUT CH6_033_FRONT CH6L_6E_EXIT_SUPPLY CH6L_6E_PIER CH6L_6E_EXIT_PILOT CH6_033_LAUNCH_P CH6_033_LAUNCH CH6_033_LAUNCH_A CH6L_6E_LAUNCH_OK CH6_033_SWIM CH6_034 CH6_035 CH6_035A CH6_035B',
  'Epilogue.tsx': 'CH6_036 CH6_036A CH6_037 CH6_037C CH6_037D CH6_037A CH6_037E CH6_037F CH6_037B CH6_038 CH6_038A CH6_038C CH6_038D CH6_038B CH6_039 CH6_039A CH6_040_NAVY CH6_040_CRIMSON CH6_040_SELF CH6_039B CH6_041 CH6_042 CH6_043 CH6_043A CH6_044 CH6_044A CH6_044B CH6_044C',
}
/** 分支的判斷式（原始碼裡要找得到這一段） */
const CONDS: [string, RegExp, string][] = [
  ['Act6B.tsx', /demoCrash\(init\) \? 'CH6_009D_OK' : 'CH6_009D_SHORT'/, '009D 照回條算出來夠不夠'],
  ['Act6B.tsx', /shown\.m === 0 \|\| i1Asked \|\| demo\.i1/, 'F2：有人被認錯以前「替被認錯的人說一句」鎖住'],
  ['Act6B.tsx', /^(?!.*pendingI1)[\s\S]*$/, 'F2：已拿掉 pendingI1'],
  ['Act6B.tsx', /d\.fl\.includes\('K'\)\) await shotOf\(s, IMG\.radio, 'CH6_017_ROCHE'\)/, '克羅爾被認錯才播 017_ROCHE'],
  ['Act6C.tsx', /if \(fin\.discovered\) await s\.say\('CH6_020_DISC', 'CH6_020_DISC_VDB'\)\s*else await s\.say\('CH6_020_CLEAN'\)/, '被翻到播 020_DISC，否則 020_CLEAN'],
  ['Act6C.tsx', /if \(krollOut\) sayAuto\(\['CH6L_6C_SIT_KROLL0', 'CH6L_6C_SIT_KROLL'\]\)/, '第 100 秒克羅爾被收了對講機才播 SIT_KROLL'],
  ['Act6E.tsx', /if \(p1 === b1\) await s\.say\('CH6L_6E_R1_LUCK'\)\s*else if \(p1 === '1C'\) await s\.say\('CH6L_6E_R1_C'\)\s*else await s\.say\('CH6_027_R1_OK'\)/, '第一回合：她守的那條 LUCK、往上的大樓梯 R1_C、其他 R1_OK'],
  ['Act6E.tsx', /if \(contact2\) await s\.say\(run\.demo\?\.fl\.includes\('K'\) && run\.tier !== 'SAFETY_NET' \? 'CH6_029_R2_KROLL' : 'CH6L_6E_R2_PLAIN'\)\s*else await s\.say\('CH6_029_R2_OK'\)/, 'F3：第二回合被攔且克羅爾被停職才播 R2_KROLL，其餘被攔播 R2_PLAIN、沒被攔 R2_OK'],
  ['Act6E.tsx', /await s\.say\('CH6_030', 'CH6_030A', 'CH6_031'\)\s*await R\.run\(s, taskR6\(r4\)\)/, '030、030A、031 在 R 實作 6 之前'],
  ['Act6E.tsx', /exit = '3B'\s*await s\.say\('CH6L_6E_TIMEOUT'\)/, '60 秒沒擲：補給門＋TIMEOUT'],
  ['Act6E.tsx', /act === 'roll' \? \['CH6L_6E_EXIT_SUPPLY', 'CH6L_6E_PIER'\] : \['CH6L_6E_PIER'\]/, '補給門：擲到的才播 EXIT_SUPPLY'],
  ['Act6E.tsx', /const rt: ExitRoute = exitRouteOf\(exit, fail3\)/, '走哪條路用 exitRouteOf'],
  ['Act6E.tsx', /die = pickDie\(ov, rer\)/, '骰子用 pickDie（真的擲，或照 ?ch6r3=）'],
  ['Epilogue.tsx', /f\.tie === 'NAVY' \? 'CH6_040_NAVY' : f\.tie === 'CRIMSON' \? 'CH6_040_CRIMSON' : 'CH6_040_SELF'/, '040 照第二章的領帶只播一句'],
  ['Epilogue.tsx', /await s\.until\(new Promise<void>\(\(ok\) => \(pickup\.current = ok\)\)\)[\s\S]{0,80}await s\.say\('CH6_044C'\)/, '044C 等玩家按接聽才播'],
]

/* ---------------------------------------------------------------- 七：停用的字 */
const BANNED = ['薩賓娜', '外勤', '間諜', '代幣', '傷害', '荒謬', '崩盤', '潰散', '回滾', '索引鎖', '九樓', '舷梯', '機架', 'Ochiai', 'tau', '加權', '層級思考', '區碼', '時窗風險', '保證上限']
const VISIBLE_FILES = ['Opening.tsx', 'Act6A.tsx', 'Act6B.tsx', 'Act6C.tsx', 'Act6D.tsx', 'Act6E.tsx', 'Die3D.tsx', 'Epilogue.tsx', 'Ch6BustStage.tsx', 'Summary.tsx', 'Stage6.tsx', 'Ch6Shell.tsx', 'Ch6Chapter.tsx', 'Plates.tsx', 'tasks.ts', 'core.ts', 'flags.ts', 'dice.ts'].map((f) => `src/chapters/ch6/${f}`)
/** 畫面上看得到的字：字串常值的內容，加上 JSX 標籤之間的文字（程式名稱、註解都不算） */
function visibleText(src: string): string[] {
  const code = stripComments(src)
  const out: string[] = []
  for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) out.push((m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, ' '))
  for (const m of code.matchAll(/>([^<>{}]+)</g)) if (!/[;=()]/.test(m[1]) && m[1].trim()) out.push(m[1])
  return out
}
const hasWord = (s: string, w: string) => (/^[A-Za-z]+$/.test(w) ? new RegExp(`(^|[^A-Za-z0-9_])${w}([^A-Za-z0-9_]|$)`).test(s) : s.includes(w))

const SAVE_KEYS = 'complete plan krollFlagged vdbFlagged collapseTier discovered6C driveFirstTry exitRoute rolledDie dieValue sabineReply subGrades'.split(' ')

export const CH6_ALL_CHECKS: Check[] = [
  {
    name: 'ch6 全章 1：兩份劇本一字不差、146 筆；lines.ts 44 筆；id 不重複；每一句等於補丁定稿（指紋）',
    run: (ctx) => {
      const a = ctx.file('public/data/ch6_script.json')
      const b = ctx.file('../contracts/ch6_script.json')
      same(JSON.parse(a), JSON.parse(b), 'public 與 contracts 的 ch6_script.json')
      const base = JSON.parse(a) as ScriptFile
      same(base.lines.length, 146, '劇本筆數')
      same(CH6_LOCAL_LINES.length, 44, 'lines.ts 筆數')
      const all: ScriptLine[] = [...base.lines, ...CH6_LOCAL_LINES]
      const seen = new Set<string>()
      for (const l of all) {
        must(!seen.has(l.id), `台詞 id 重複：${l.id}`)
        seen.add(l.id)
        const d = LINE_DIGEST[l.id]
        must(d, `${l.id} 不在補丁定稿裡`)
        must(fnv(`${l.speaker}|${l.zh}`) === d, `${l.id} 的說話者或字跟補丁定稿不一樣`)
      }
      same(seen.size, Object.keys(LINE_DIGEST).length, '台詞總數')
      return `${all.length} 句逐句相符`
    },
  },
  {
    name: 'ch6 全章 2：停播的 9 句沒有任何 say 播得到；新增的 93 筆都播得到；每一句在用的台詞都有人播',
    run: (ctx) => {
      const base = JSON.parse(ctx.file('public/data/ch6_script.json')) as ScriptFile
      const all = [...base.lines, ...CH6_LOCAL_LINES]
      const byId = new Map(all.map((l) => [l.id, l]))
      const { ids } = reachable(ctx)
      same(RETIRED.length, 9, '停播句數')
      same(ADDED.length, 93, '新增筆數')
      for (const id of RETIRED) {
        must(byId.has(id), `停播的 ${id} 要留在檔案裡`)
        if (id.startsWith('CH6_')) same(byId.get(id)?.branch, 'retired_round2', `${id} 的 branch`)
        must(!ids.has(id), `${id} 已停播，原始碼裡還播得到`)
      }
      for (const id of ADDED) must(ids.has(id), `${id} 沒有任何路線播得到`)
      for (const id of ids) must(byId.has(id), `原始碼播的 ${id} 不在劇本裡`)
      const silent = all.filter((l) => l.branch !== 'retired_round2' && !RETIRED.includes(l.id) && !ids.has(l.id)).map((l) => l.id)
      must(silent.length === 0, `這些在用的台詞沒有任何路線播：${silent.join('、')}`)
      return `播得到 ${ids.size} 句；停播 9 句一句都播不到`
    },
  },
  {
    name: 'ch6 全章 3：每一場的台詞順序照工作單第 4–10 步，分支條件照工作單（退路：靜態比對，不跑 React 序列）',
    run: (ctx) => {
      const { code } = reachable(ctx)
      let n = 0
      for (const [f, seq] of Object.entries(ORDER)) {
        const src = code[f]
        let at = -1
        for (const id of seq.split(' ')) {
          const i = src.search(new RegExp(`['\`"]${id}['\`"]`))
          must(i >= 0, `${f} 找不到 ${id}`)
          must(i > at, `${f}：${id} 出現在前一句之前`)
          at = i
          n++
        }
      }
      for (const [f, re, what] of CONDS) must(re.test(code[f]), `${f}：${what}`)
      return `${n} 句的先後、${CONDS.length} 個條件都對`
    },
  },
  {
    name: 'ch6 全章 4：R1–R6 的正解照舊通過，23 組輸入的答案跟 main 9c9c624 一樣（指紋 b9b2b0e2）',
    run: (ctx) => {
      const r = rFingerprint(CORE, TASKS, truth(ctx))
      must(r.fails.length === 0, `正解沒過：${r.fails.join('；')}`)
      same(r.fp, BASE_R_FP, 'R 答案指紋')
      return `${r.n} 題`
    },
  },
  {
    name: 'ch6 全章 5：grade6A–E 在 2,848 組固定輸入上跟 main 9c9c624 一樣（指紋 d6b08bfb）',
    run: (ctx) => {
      const g = gradeFingerprint(CORE, truth(ctx))
      must(g.n >= 100, '輸入不到 100 組')
      same(g.fp, BASE_GRADE_FP, '評價指紋')
      return `${g.n} 組`
    },
  },
  {
    name: 'ch6 全章 6：場六骰子真的隨機，200 局三個門與五種下船方式都出現；?ch6r3= 照用；前門、補給門被攔就是夫人的小艇',
    run: (ctx) => {
      const t = truth(ctx)
      let x = 20261220
      const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 4294967296)
      const qHer = CORE.minimax(CORE.R_WIN).q_star
      const doors = new Set<string>()
      const routes = new Set<string>()
      for (let i = 0; i < 200; i++) {
        const r4 = i % 2 === 1
        const reroll = i % 5 === 0
        const w = t.best_die[r4 ? 'R4' : 'noR4'].w
        const die = rollDie(reroll, rnd)
        must(die >= 1 && die <= (reroll ? 18 : 20), `第 ${i} 局擲出 ${die}`)
        const exit = CORE.dieExit(die, w)
        doors.add(exit)
        const { fail3 } = r3Outcome(exit, rnd(), rnd(), qHer, r4 ? CORE.R_WIN_R4 : CORE.R_WIN)
        routes.add(exitRouteOf(exit, fail3))
      }
      same([...doors].sort(), ['3A', '3B', '3C'], '200 局走到的門')
      same([...routes].sort(), ['FRONT_DOOR', 'PILOT_LADDER', 'SUPPLY_DOOR', 'SWIM', 'VDB_LAUNCH'], '200 局的下船方式')
      /* 指定 */
      same(parseR3Override('?qa=1&ch6r3=4,0.5,0.9'), { die: 4, v3: 0.5, u3: 0.9 }, '?ch6r3=4,0.5,0.9')
      same(parseR3Override('?ch6r3=25,1.5,x'), { die: undefined, v3: undefined, u3: undefined }, '不合法的指定')
      same(parseR3Override(''), {}, '沒有指定')
      same(pickDie({ die: 19 }, false, () => 0), 19, '沒勾重擲時指定 19')
      must(pickDie({ die: 19 }, true, () => 0) === 1, '勾了重擲，指定的 19 不用，照真的擲')
      /* 她守的門用 v3、攔不攔得到用 u3；前門或補給門被攔都是夫人的小艇（不再看夫人有沒有被認錯） */
      same(r3Outcome('3A', 0.01, 0.5, qHer, CORE.R_WIN), { b3: '3A', fail3: true }, '她守前門、u3 0.5')
      same(r3Outcome('3A', 0.99, 0.5, qHer, CORE.R_WIN), { b3: '3C', fail3: false }, '她守引水梯、前門 u3 0.5')
      same(exitRouteOf('3A', true), 'VDB_LAUNCH', '前門被攔')
      same(exitRouteOf('3B', true), 'VDB_LAUNCH', '補給門被攔')
      same(exitRouteOf('3C', true), 'SWIM', '引水梯被攔')
      same(exitRouteOf('3B', false), 'SUPPLY_DOOR', '補給門沒被攔')
      /* 判定、R、評價用的固定值不動 */
      must(t.fixed_6e && typeof t.fixed_6e.u1 === 'number' && typeof t.fixed_6e.v3 === 'number', 'sp6_truth 的 fixed_6e 還在')
      return '三個門、五種下船方式都走得到'
    },
  },
  {
    name: 'ch6 全章 7：畫面上的字和台詞不再出現停用的字（CH6_021D 的「薩賓娜・海爾」是台詞，例外）；本章字不小於 12px',
    run: (ctx) => {
      const hits: string[] = []
      for (const f of VISIBLE_FILES) {
        const baseName = f.split('/').pop()!
        for (const s of visibleText(ctx.file(f))) {
          for (const w of BANNED) {
            // F11 規格指定半身名牌沿用 DialogueStage 現成稱呼（奧斯卡「外勤」）
            if (baseName === 'Ch6BustStage.tsx' && w === '外勤') continue
            if (hasWord(s, w)) hits.push(`${baseName}：${w}（${s.trim().slice(0, 24)}）`)
          }
        }
      }
      const base = JSON.parse(ctx.file('public/data/ch6_script.json')) as ScriptFile
      for (const l of [...base.lines, ...CH6_LOCAL_LINES]) {
        if (l.branch === 'retired_round2' || RETIRED.includes(l.id)) continue
        for (const w of BANNED) if (hasWord(l.zh ?? '', w) && !(l.id === 'CH6_021D' && w === '薩賓娜')) hits.push(`${l.id}：${w}`)
      }
      must(hits.length === 0, `還有停用的字：${hits.join('；')}`)
      const small: string[] = []
      for (const f of VISIBLE_FILES) for (const m of ctx.file(f).matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) if (Number(m[1]) < 12) small.push(`${f.split('/').pop()} ${m[0]}`)
      must(small.length === 0, `小於 12px 的字：${small.join('、')}`)
      return `${VISIBLE_FILES.length} 個檔、${base.lines.length + CH6_LOCAL_LINES.length} 句台詞`
    },
  },
  {
    name: 'ch6 全章 8：ci_ch6_flags 欄位不變；沒有前面章節的存檔、或只有舊存檔，都能直接開始',
    run: (ctx) => {
      const flags = stripComments(ctx.file('src/chapters/ch6/flags.ts'))
      const iface = flags.match(/export interface Ch6Flags \{([\s\S]*?)\n\}/)
      must(iface, '找不到 Ch6Flags')
      same([...iface[1].matchAll(/^\s*(\w+):/gm)].map((m) => m[1]), SAVE_KEYS, 'Ch6Flags 的欄位')
      const sum = stripComments(ctx.file('src/chapters/ch6/Summary.tsx'))
      const call = sum.match(/saveCh6Flags\(\{([\s\S]*?)\}\)/)
      must(call, 'Summary 沒有寫 ci_ch6_flags')
      same([...call[1].matchAll(/^\s*(\w+):/gm)].map((m) => m[1]), SAVE_KEYS, '結算寫進 ci_ch6_flags 的欄位')
      /* 直接開始：localStorage 是空的 */
      const store = new Map<string, string>()
      const g = globalThis as unknown as { localStorage?: unknown }
      const prev = g.localStorage
      g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }
      try {
        const f0 = loadCh6Flags()
        same([f0.tie, f0.note, f0.hasFrontDoorCode, f0.habitKnown, f0.codes], ['CRIMSON', '水。每一次。', false, false, ['七', '我的七']], '沒有存檔時的預設')
        same(f0.habit, CORE.REF_HABIT, '沒有第四章存檔時用參考的習慣')
        /* 舊存檔：第二章深藍、第四章只有部分欄位、第五章約好前門 */
        store.set('ci_ch2_flags', JSON.stringify({ sp2Tie: 'NAVY' }))
        store.set('ci_ch4_flags', JSON.stringify({ habit: { W: 2, S: 9 } }))
        store.set('ci_ch5_flags', JSON.stringify({ note: '她也看得到', hasFrontDoorCode: true }))
        const f1 = loadCh6Flags()
        same([f1.tie, f1.note, f1.hasFrontDoorCode, f1.habitKnown, f1.codes], ['NAVY', '她也看得到', true, true, ['七', '我的七', '前門']], '舊存檔讀進來')
        same([f1.habit.W, f1.habit.S], [2, CORE.REF_HABIT.S], '超出範圍的次數改用參考值')
      } finally {
        g.localStorage = prev
      }
      return `${SAVE_KEYS.length} 個欄位不變`
    },
  },
  {
    name: 'ch6 修正 1-9：portraits/ 不得有 bust_{oscar,teodor,fink}_calm（png、webp 都算）；第 5 節八張新圖都在且登錄於 media_manifest.json',
    run: (ctx) => {
      const media = ctx.file('public/media_manifest.json')
      const forbidden = ['oscar', 'teodor', 'fink'].flatMap((id) => ['png', 'webp'].map((ext) => `assets/portraits/bust_${id}_calm.${ext}`))
      for (const rel of forbidden) {
        must(!pngExists(`public/${rel}`), `不可存在 ${rel}（會覆蓋 CH2–CH5 共用 DialogueStage）`)
        must(!media.includes(`"${rel}"`), `media_manifest.json 不可有 ${rel}`)
      }
      const required = [
        'assets/portraits/portrait_andre.webp',
        'assets/portraits/bust_teodor_ep.webp',
        'assets/portraits/bust_oscar_ep_crimson.webp',
        'assets/portraits/bust_oscar_ep_navy.webp',
        'assets/portraits/bust_ada_smile.webp',
        'assets/portraits/bust_fink_ep.webp',
        'assets/ch6/ch6_ada_hand_open_A159.webp',
        'assets/ch6/ch6_die_texture_A160.webp',
      ]
      for (const rel of required) {
        must(pngExists(`public/${rel}`), `缺少新圖檔案：public/${rel}`)
        must(media.includes(`"${rel}"`), `media_manifest.json 缺少 ${rel}`)
      }
      return `8 張新圖到位，3 個禁用檔名均不存在`
    },
  },
  {
    name: 'ch6 修正 1-10：Act6E.tsx 沒有程式畫的六邊形骰子，改用立體二十面骰與 A159 空手',
    run: (ctx) => {
      const src = stripComments(ctx.file('src/chapters/ch6/Act6E.tsx'))
      must(!/\bfunction\s+D20\b/.test(src), 'Act6E.tsx 還有程式畫的 D20 函式')
      must(!/<polygon\b/.test(src), 'Act6E.tsx 還有 SVG polygon（六邊形骰子）')
      must(!src.includes('ch6_ada_die_grip_A143.webp'), 'Act6E.tsx 不應再使用 A143')
      must(src.includes('ch6_ada_hand_open_A159.webp'), 'Act6E.tsx 應使用 A159 空手圖')
      must(src.includes('Die3D'), 'Act6E.tsx 應使用立體二十面骰元件 Die3D')
      must(src.includes('die-interactive'), 'Act6E.tsx 應支援直接點擊或拖曳骰子')
      return '無六邊形骰子，已接 Die3D＋A159＋直接互動'
    },
  },
  {
    name: 'ch6 精修 2-11：A162–A168 七張晨光與片尾新圖到位、正式 Logo 與製作名單接線、晨光無雨夜濾鏡、總結算橫幅與重看片尾',
    run: (ctx) => {
      const media = ctx.file('public/media_manifest.json')
      const req = [
        'assets/ch6/ep_room_morning_A162.webp',
        'assets/ch6/ep_two_chairs_A163.webp',
        'assets/ch6/ep_window_A164.webp',
        'assets/ch6/ep_platform_A165.webp',
        'assets/ch6/ep_newsstand_A166.webp',
        'assets/ch6/ep_berth_A167.webp',
        'assets/ch6/ep_hoven_A168.webp',
      ]
      for (const rel of req) {
        must(pngExists(`public/${rel}`), `缺少新圖檔案：public/${rel}`)
        must(media.includes(`"${rel}"`), `media_manifest.json 缺少 ${rel}`)
      }
      const ep = stripComments(ctx.file('src/chapters/ch6/Epilogue.tsx'))
      for (const rel of req) must(ep.includes(rel), `Epilogue.tsx 未使用 ${rel}`)
      must(!ep.includes('rain="light"'), 'Epilogue.tsx 晨光場景不應保留雨絲特效')
      must(ep.includes('NoirTitleLogo'), 'Epilogue.tsx 應使用首頁正式 NoirTitleLogo 元件')
      must(ep.includes('蕭意臻'), 'Epilogue.tsx 應包含製作名單（蕭意臻）')
      must(ep.includes('audio.phoneRing()'), 'Epilogue.tsx 晨光電話應使用真實 phoneRing 鈴聲')
      const sum = stripComments(ctx.file('src/chapters/ch6/Summary.tsx'))
      must(sum.includes('ep_hoven_A168.webp'), 'Summary.tsx 應包含 A168 晴朗霍芬局部橫幅')
      must(sum.includes('搭檔與行動檔案'), 'Summary.tsx 右欄應標示「搭檔與行動檔案」')
      must(!sum.includes('closingLines'), 'Summary.tsx 不應重複渲染片尾三句 closingLines')
      must(sum.includes('ch6-replay-credits'), 'Summary.tsx 應提供重看片尾按鈕')
      return '7 張新圖、晨光尾聲、電影式片尾、正式 Logo、製作名單與總結算全數到位'
    },
  },
  {
    name: 'ch6 精修 3-12：第三輪 11 項回饋與全六章音效核心驗證（失控值、簽名頁、傾斜幕、R3 參考卡、海爾正臉、02:14 船景、七天後、筆記本、首頁）',
    run: (ctx) => {
      const a6 = stripComments(ctx.file('src/chapters/ch6/Act6A.tsx'))
      const b6 = stripComments(ctx.file('src/chapters/ch6/Act6B.tsx'))
      const c6 = stripComments(ctx.file('src/chapters/ch6/Act6C.tsx'))
      const e6 = stripComments(ctx.file('src/chapters/ch6/Act6E.tsx'))
      const ep = stripComments(ctx.file('src/chapters/ch6/Epilogue.tsx'))
      const cards = stripComments(ctx.file('src/phases/Cards.tsx'))
      const top = stripComments(ctx.file('src/components/TopBar.tsx'))
      const aud = stripComments(ctx.file('src/audio/AudioManager.ts'))
      must(!a6.includes('難看') && !b6.includes('難看'), 'Act6A/Act6B 介面文案不應殘留「難看」')
      must(a6.includes('fink-approval-sheet') && a6.includes('行動核准簽署單'), '6A 應具備《行動核准簽署單》簽名頁')
      must(b6.includes('perspective(') && b6.includes('現場失控值'), '6B 投影幕應套用 3D 透視且計數卡改為現場失控值')
      must(c6.includes('r3-audit-ref') && c6.includes('查帳對象參考卡'), '6C 開 R3 左欄應顯示查帳對象參考卡')
      must(e6.includes('portrait_sabine.webp'), '6E 海爾通訊框應改用 portrait_sabine.webp')
      must(ep.includes('il_sp2_01_meridian_ship.webp') && ep.includes('11 月 29 日') && ep.includes('week-card'), '02:14 應鋪船全身照，七天後應含日期地點標題卡')
      must(!cards.includes('建議佩戴耳機') && cards.includes('whisper="接上耳機"'), '首頁應移除建議佩戴耳機且開始值班副標改為接上耳機')
      must(top.includes('notebook-btn') && top.includes('ambient-toggle') && top.includes('showTheoNote'), '頂欄應依章顯示提奧多便條、常駐艾達的筆記本與環境底音開關')
      for (const fn of ['terminalKey', 'terminalPass', 'terminalErr', 'paperFlip', 'folderOpen', 'stampThud', 'headsetClick', 'sceneSwell', 'pinPush', 'cardFlip', 'slideClick', 'funicularClose', 'penScratch', 'alertPulse']) {
        must(aud.includes(`${fn}(`), `AudioManager 缺少音效方法 ${fn}`)
      }
      return '第三輪 11 項回饋＋14 項沉浸音效核心檢查全數通過'
    },
  },
]
