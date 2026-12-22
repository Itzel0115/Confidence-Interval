/* CH5 第二輪全章檢查（CH5_ALL_Claude.md 第 8 節）。
   一、台詞：兩份劇本一字不差、lines.ts 的筆數、id 不重複、每一句都等於補丁定稿。
   二、停播的 21 句沒有任何 say() 播得到；新增的 50 筆在至少一條路線上播得到。
   三、順序與條件：用建好的狀態跑主流程（照抓到的列數、第三章紀錄、通訊鍵、三疊紙、證據卡、label_src、芬克的結論、四種強弱）。
   四、R1、R2 照列數算的答案等於定稿表；R3 = 0.345；R4、R5、R6 的答案不變。
   五、gradeCh5 在固定的輸入上跟 da0b7df 一樣。
   六、本章畫面上不再出現停用的字。七、生日顯示 19XX、編號仍是 cd9d78c4。八、ci_ch5_flags 欄位不變、舊存檔讀得進來。 */
import { Interp } from '../rlab/rmini'
import { solution } from '../rlab/tasks'
import type { RTask } from '../rlab/tasks'
import { DEMO_SEQS, demoReplay } from '../chapters/ch3/replay'
import type { Card } from '../chapters/ch3/core'
import { crc32Hex } from '../chapters/ch5/crc32'
import { capFacts, setSp5Data, valR } from '../chapters/ch5/data'
import type { Sp5Truth } from '../chapters/ch5/data'
import { loadCh5Inputs } from '../chapters/ch5/flags'
import { emptyRun, gradeCh5 } from '../chapters/ch5/grade'
import type { Ch5Run } from '../chapters/ch5/grade'
import { blueFacts, evidenceCards, tableOutcome } from '../chapters/ch5/investigation'
import type { Ch5Replay, Claim, Strength } from '../chapters/ch5/investigation'
import { CH5_EXTRA_LINES, mergeCh5Script } from '../chapters/ch5/lines'
import { taskR1, taskR2, taskR3, taskR4, taskR5, taskR5b, taskR6 } from '../chapters/ch5/tasks'
import type { ScriptFile, ScriptLine } from '../data/types'
import { must, near, same } from './harness'
import type { Check, Ctx } from './harness'

let LOADED = false
function load(ctx: Ctx): Sp5Truth {
  const t = JSON.parse(ctx.file('public/data/sp5_truth.json')) as Sp5Truth
  if (!LOADED) {
    setSp5Data(t, JSON.parse(ctx.file('public/data/ch5_script.json')) as ScriptFile)
    LOADED = true
  }
  return t
}
/** 跑一題 R：先 setup，再跑正解，回傳檢查結果 */
function runTask(t: RTask, code = solution(t)): { it: Interp; ok: true | string } {
  const it = new Interp()
  if (t.setup) must(it.run(t.setup), `${t.id} 的 setup 跑不動：${it.out?.join?.('\n') ?? ''}`)
  must(it.run(code), `${t.id} 的正解跑不動`)
  return { it, ok: t.check(it, code) }
}

/** 定稿表（N：r2_gv7／r2_trip／一般旅客／一般旅客用過 GV-7） */
const CAP_REF: [number, number, number, number, number][] = [
  [600, 0.948, 0.033, 300, 0],
  [450, 0.947, 0.002, 157, 0],
  [300, 0.849, 0.018, 17, 0],
  [280, 0.734, 0.055, 1, 0],
  [266, 0.671, 0.039, 0, 0],
  [230, 0.488, 0.042, 0, 0],
  [200, 0.325, 0.088, 0, 0],
]

const BASE_CHECKS: Check[] = [
  {
    name: 'ch5 全章 4a：R1、R2 照抓到的列數算，等於定稿表與 sp5_truth 的 capture',
    run: (ctx) => {
      const t = load(ctx)
      for (const [n, g, tr, neg, negGv] of CAP_REF) {
        const f = capFacts(n)
        near(Math.round(f.r2_gv7 * 1000) / 1000, g, `${n} 列 r2_gv7`)
        near(Math.round(f.r2_trip * 1000) / 1000, tr, `${n} 列 r2_trip`)
        near(f.neg, neg, `${n} 列一般旅客`)
        near(f.neg_gv, negGv, `${n} 列一般旅客用過 GV-7`)
        const py = t.capture?.[String(n)]
        must(py, `sp5_truth.json 沒有 capture.${n}`)
        near(f.r2_gv7, py.r2_gv7, `${n} 列 r2_gv7 與 Python`, 1e-9)
        near(f.r2_trip, py.r2_trip, `${n} 列 r2_trip 與 Python`, 1e-9)
        near(f.n_mid, py.n_mid, `${n} 列 n_mid 與 Python`)
        for (const task of [taskR1(n), taskR2(n)]) {
          const { ok } = runTask(task)
          must(ok === true, `${n} 列 ${task.id} 的正解沒過：${ok}`)
        }
      }
      /* 不到 200 列照退路用前 200 列 */
      const f150 = capFacts(150)
      must(f150.used === 200 && Math.abs(f150.r2_gv7 - capFacts(200).r2_gv7) < 1e-12, '150 列要用前 200 列')
      return `7 種列數 × R1、R2 正解都過`
    },
  },
  {
    name: 'ch5 全章 4b：R3 用名字從表上取分母，答案 0.345；三個錯的分母各有自己的提示',
    run: (ctx) => {
      load(ctx)
      const task = taskR3()
      const { it, ok } = runTask(task)
      must(ok === true, `R3 正解沒過：${ok}`)
      const p = it.env.get('ppv_reg')
      must(p && p.t === 'num' && Math.abs(p.v[0] - 0.345) < 0.0005, 'R3 ≈ 0.345')
      const wrong = [
        ['"civil"', 'tab_reg[, "TRUE"]'],
        ['"ours"', 'tab_reg["ours", ]'],
        ['"ours"', 'tab_reg'],
      ]
      for (const [who, den] of wrong) {
        const code = task.template.replace('⟦who⟧', who).replace('⟦den⟧', den)
        const r = runTask(task, code)
        must(typeof r.ok === 'string' && !/對不上/.test(r.ok), `R3 錯的分母 ${who}／${den} 要有自己的提示：${r.ok}`)
      }
    },
  },
]

/* ----------------------------------------------------------------- 第 8 節其餘各項 */
/** 每一句台詞（說話者｜中文）的 FNV-1a 指紋：2026-12-19 先確認兩份劇本與 lines.ts 跟 CH5_dialogue_patch.json 的 change／add／speaker_change／mute 逐句一致，再從那個狀態算出來 */
const LINE_DIGEST: Record<string, string> = {
  CH5_001: '76dc0a99',
  CH5_002: '61d40cdf',
  CH5_003: '169bc616',
  CH5_004: 'a5aa0d12',
  CH5_005_FULL: 'dcdd074a',
  CH5_005_MID: 'fa785523',
  CH5_005_PARTIAL: '2ac0ae79',
  CH5_005A: 'fedc93d2',
  CH5_005B: 'ab367069',
  CH5_005C: '79f76765',
  CH5_006: '5d07e061',
  CH5_007: '1cf29670',
  CH5_008: '209e70ab',
  CH5_008A: '82ad57e8',
  CH5_009: '495fe82b',
  CH5_010: '78db518f',
  CH5_010A: '7adcfe0a',
  CH5_010B: '3a746e77',
  CH5_010C: '7f9dc93d',
  CH5_010D: '03f24c7e',
  CH5_011: '499c05f7',
  CH5_012: 'c4bb6f43',
  CH5_012_FEW: '76e5e369',
  CH5_012A: '73e1a3e3',
  CH5_012B_CHECK: 'df18cf39',
  CH5_012B_ONLY: 'dcb4eeca',
  CH5_013: '7a3f403b',
  CH5_X02B: 'f7b3a147',
  CH5_013A: 'b5257db2',
  CH5_014: '5cabac02',
  CH5_014A: '21219fc1',
  CH5_014B: 'f02954b0',
  CH5_015: 'ec8b2f28',
  CH5_015A: '950db500',
  CH5_016: 'cae84ecb',
  CH5_016A: 'b660c84f',
  CH5_017: '75f2b21d',
  CH5_018: 'a4e2e07d',
  CH5_019: '73ba6a1e',
  CH5_019A: 'bcfef336',
  CH5_019B: '2e99084d',
  CH5_019C: '1108a6ba',
  CH5_019D: '0706c382',
  CH5_020: 'ea5ce028',
  CH5_020A: '67e66bf9',
  CH5_020B: 'af22f7bd',
  CH5_021: 'edea89cb',
  CH5_022: '8aedad9c',
  CH5_023_119: '4c3fcb67',
  CH5_023_GOOD: 'c74db3e2',
  CH5_023_GOOD2: '91383fc3',
  CH5_023_GOOD3: '9ab5e4b2',
  CH5_023A: 'eb9a7329',
  CH5_023_WRONG: 'ac483cc3',
  CH5_024: 'd48d5850',
  CH5_025: '8122e00e',
  CH5_025A: '25584479',
  CH5_025C: '8290384d',
  CH5_025D: '04a0b12d',
  CH5_026: 'a6dbf705',
  CH5_027: '782e728d',
  CH5_X27_ADA: '9ef118f6',
  CH5_028: '530d549b',
  CH5_028_TOLD: 'aa684d8c',
  CH5_029: '288b9e73',
  CH5_030_CAM: '1c074cd7',
  CH5_031_LOG: 'e00e4572',
  CH5_032_ASK: '61f3e664',
  CH5_033_DOOR: 'bcab0120',
  CH5_034_TIMEOUT: 'baae2fd6',
  CH5_034_STAY: '640ba665',
  CH5_034_DARK: '8791b440',
  CH5_034_WATER: '7436d5d9',
  CH5_035_PICK: '8bc1853e',
  CH5_035_LEAVE: '7b8f3249',
  CH5_036: 'ec6c80ee',
  CH5_036A: '7db007f8',
  CH5_036C: '80cdf051',
  CH5_036E: '6206fad0',
  CH5_036D_ASKED: 'f92ae174',
  CH5_036D_NEW: 'da41e90c',
  CH5_037: '2f073b74',
  CH5_038: '6487bd27',
  CH5_039: 'c97d1ad7',
  CH5_040: '0d8b13f3',
  CH5_040A: '24c24625',
  CH5_041: 'e4b29dda',
  CH5_042: '46f52f90',
  CH5_043: '2f53d9ed',
  CH5_X09_POINT: '1722c951',
  CH5_X09_POINT_C: '522b7b35',
  CH5_044_LATE: 'd4522d41',
  CH5_044_EARLY: '03f5f292',
  CH5_045: '188e626d',
  CH5_046: 'b861d81e',
  CH5_047: '864b0eec',
  CH5_048: '343c121f',
  CH5_049_PICKED: '2a945cfd',
  CH5_049_SELF: 'a6487a4d',
  CH5_050: '672eac33',
  CH5_051: '72c3eb30',
  CH5_052: '16c08ae4',
  CH5_053: 'db747956',
  CH5_054: '80b246b0',
  CH5_055: 'd0c8da68',
  CH5_056: '327da319',
  CH5_056A: '1bca9b01',
  CH5_057: '9edda0e2',
  CH5_058: '3516df78',
  CH5_059: '68040823',
  CH5_060: 'fae3e665',
  CH5_061: 'fcf6b024',
  CH5_062: 'cb03eaca',
  CH5_063: '24dbb2a9',
  CH5_064: 'aa5f4339',
  CH5_064A: '5bc04d69',
  CH5_065: '0dc028b4',
  CH5_066: 'b8f2ef39',
  CH5_066A: '41ca41f1',
  CH5_067B: '4ec0a74e',
  CH5_067C: '07c57801',
  CH5_067D: '375bd7ed',
  CH5_067: 'c8c571ec',
  CH5_068_A: 'e6e26938',
  CH5_068_B: '139d0a69',
  CH5_068_C: '99b336f0',
  CH5_069_A: 'c50fe2b5',
  CH5_069_B: '55c3afa5',
  CH5_069_C: '50f1a6d6',
  CH5_070: 'fbaaed3e',
  CH5_070A: 'd63d906b',
  CH5_071: 'c77bf51a',
  CH5_X02_GV7OFF: '48fae313',
  CH5_X06_AUTO: '003ad311',
  CH5_X27_KEY: '4aa5b65e',
  CH5_T01: '950d6ac2',
  CH5_T02: '3011f82d',
  CH5_T03: 'a0f49e1b',
  CH5_T04_EARLY: '8ca747cd',
  CH5_T04_MID: 'f26b4a62',
  CH5_T05_FREE: '710151c8',
  CH5_034_STAY_TOLD: '1f350d81',
  CH5_064_TOLD: '8ef0b3c4',
  CH5_X01_DEMO: '403b6226',
  CH5_036B: '958b8223',
  CH5_X07_KEPT_MILO: '8949d072',
  CH5_X07_KEPT_VERA: 'cf19ee5c',
  CH5_X07_NOKEPT_MILO: '39cfb2fe',
  CH5_X07_NOKEPT_VERA: '3da659bb',
  CH5_X07_DEMO: '689e1058',
  CH5_X07_DEMO_VERA: '697d1a4a',
  CH5_X07_DEMO_FINK: 'a1b0c1b5',
  CH5_X08_DEMO_VERA: 'abc5ec2e',
  CH5_X08_DEMO_FINK: '17cd73de',
  CH5_X08_STRONG_RIGGED: 'b7787e34',
  CH5_X08_STRONG_UNSURE: '4a9edb3f',
  CH5_X08_STRONG_FAIR: 'f02db3a6',
  CH5_X08_STRONG_ASK: 'd0f22921',
  CH5_X08_WEAK_UNSURE: '5c93494e',
  CH5_X08_WEAK_RIGGED: 'f1801d65',
  CH5_X08_WEAK_FAIR: '2090e92e',
  CH5_X08_NONE_FAIR: 'd2a9a5f1',
  CH5_X08_NONE_UNSURE: 'db1f946e',
  CH5_X08_NONE_RIGGED: '9abcd8be',
  CH5_X08_REVERSE_FAIR: 'd29e8243',
  CH5_X08_REVERSE_UNSURE: '021e8951',
  CH5_X08_REVERSE_RIGGED: '16f123d0',
  CH5_X08_OSCAR_STRONG: '49c092da',
  CH5_X08_OSCAR_WEAK: 'e507a824',
  CH5_X08_OSCAR_NONE: '2539057e',
  CH5_X08_OSCAR_REVERSE: '2f7db980',
  CH5_X09_EV4_MILO: '1e8c2553',
  CH5_X09_SLOTS: '913afdc4',
  CH5_X09_BLUE_STRONG: '8a8267ca',
  CH5_X09_BLUE_WEAK: '1bed9cdc',
  CH5_X09_BLUE_NONE: 'a30f7cbf',
  CH5_041B: 'ed5888fd',
  CH5_X09_INDEP: '20dd170c',
  CH5_X09_SWAP_FINK: '4935a139',
  CH5_X09_SWAP_OK: '6cb12d45',
  CH5_X09_SWAP_SAME: '07a58808',
  CH5_X09_REFUSE_FINK: 'ef387b5b',
  CH5_X09_REFUSE_RAINER: '12fab158',
  CH5_043_LOW: 'df667458',
  CH5_043_MID: 'c7236c6b',
  CH5_043_HIGH: '8658201f',
  CH5_X51_STRONG: '53ea82b8',
  CH5_X51_WEAK: '7dd7f92f',
  CH5_X51_NONE: '53b7f500',
  CH5_X51_REVERSE: 'fc787c34',
  CH5_X64_STRONG: '32b02705',
  CH5_X64_WEAK: '027270c4',
  CH5_X64_NONE: '6817ed14',
  CH5_X64_REVERSE: '4586d75f',
  CH5_X66_LOW: 'f1cb3918',
  CH5_X66_MID: 'cf99ee1d',
  CH5_X66_HIGH: 'f47cab61',
  CH5_X15_HUNT: '31f0d530',
  CH5_X15_ONE: 'd3355f83',
}
const fnv = (s: string) => {
  let h = 0x811c9dc5
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}
const RETIRED = ['CH5_001', 'CH5_002', 'CH5_003', 'CH5_004', 'CH5_036', 'CH5_037', 'CH5_038', 'CH5_042', 'CH5_064_TOLD', 'CH5_X07_KEPT_MILO', 'CH5_X07_NOKEPT_MILO', 'CH5_X07_DEMO', 'CH5_X08_DEMO_VERA', 'CH5_X09_BLUE_STRONG', 'CH5_X09_BLUE_WEAK', 'CH5_X09_BLUE_NONE', 'CH5_X09_REFUSE_RAINER', 'CH5_X51_STRONG', 'CH5_X51_WEAK', 'CH5_X51_NONE', 'CH5_X51_REVERSE']
const ADDED = 'CH5_005_MID CH5_005A CH5_005B CH5_005C CH5_008A CH5_010A CH5_010B CH5_010C CH5_010D CH5_015A CH5_012_FEW CH5_012A CH5_012B_CHECK CH5_012B_ONLY CH5_X02B CH5_013A CH5_014A CH5_014B CH5_016A CH5_019A CH5_019B CH5_019C CH5_019D CH5_020A CH5_020B CH5_023_119 CH5_023_GOOD2 CH5_023_GOOD3 CH5_023A CH5_025A CH5_025C CH5_025D CH5_X27_ADA CH5_028_TOLD CH5_034_TIMEOUT CH5_036A CH5_036C CH5_036E CH5_036D_ASKED CH5_036D_NEW CH5_040A CH5_X09_POINT CH5_X09_POINT_C CH5_056A CH5_064A CH5_066A CH5_067B CH5_067C CH5_067D CH5_070A'.split(' ')
/** 本章播台詞的原始碼（工作站、辦公室、序幕） */
const SAY_FILES = ['src/chapters/ch5/Ch5Workstation.tsx', 'src/chapters/ch5/Ch5Office.tsx', 'src/chapters/ch5/Ch5Opening.tsx']
const S4 = ['STRONG', 'WEAK', 'NONE', 'REVERSE']
/** 帶變數的台詞 id：前綴 → 可能展開成的全部 id（新增帶變數的 say 而沒列在這裡，檢查就會失敗） */
const TEMPLATES: Record<string, string[]> = {
  CH5_005_: ['FULL', 'MID', 'PARTIAL'].map((x) => `CH5_005_${x}`),
  CH5_X08_: S4.flatMap((a) => ['RIGGED', 'UNSURE', 'FAIR'].map((b) => `CH5_X08_${a}_${b}`)),
  CH5_043_: ['LOW', 'MID', 'HIGH'].map((x) => `CH5_043_${x}`),
  CH5_X66_: ['LOW', 'MID', 'HIGH'].map((x) => `CH5_X66_${x}`),
  CH5_X64_: S4.map((x) => `CH5_X64_${x}`),
  CH5_X08_OSCAR_: S4.map((x) => `CH5_X08_OSCAR_${x}`),
  CH5_068_: ['A', 'B', 'C'].map((x) => `CH5_068_${x}`),
  CH5_069_: ['A', 'B', 'C'].map((x) => `CH5_069_${x}`),
}
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
function reachable(ctx: Ctx): { ids: Set<string>; code: Record<string, string> } {
  const ids = new Set<string>()
  const code: Record<string, string> = {}
  for (const f of SAY_FILES) {
    const src = stripComments(ctx.file(f))
    code[f] = src
    for (const m of src.matchAll(/['`](CH5_[A-Z0-9_]+)['`]/g)) ids.add(m[1])
    for (const m of src.matchAll(/`(CH5_[A-Z0-9_]*)\$\{/g)) {
      const ex = TEMPLATES[m[1]]
      must(ex, `${f} 有帶變數的台詞 ${m[1]}…，沒有列在 TEMPLATES`)
      ex.forEach((x) => ids.add(x))
    }
  }
  return { ids, code }
}
/** 第 7 節的台詞順序：每一串在工作站原始碼裡第一次出現的位置要照順序（T01 到 T05_FREE 在通訊鍵的函式裡先定義，不列） */
const ORDER_WS = 'CH5_005C CH5_006 CH5_007 CH5_008 CH5_008A CH5_009 CH5_010 CH5_010A CH5_010B CH5_010C CH5_010D CH5_015 CH5_015A CH5_011 CH5_012 CH5_012_FEW CH5_012A CH5_012B_CHECK CH5_012B_ONLY CH5_013 CH5_X02_GV7OFF CH5_X02B CH5_013A CH5_014 CH5_014A CH5_014B CH5_016 CH5_016A CH5_017 CH5_018 CH5_019 CH5_019A CH5_019B CH5_019C CH5_019D CH5_020 CH5_020A CH5_020B CH5_021 CH5_022 CH5_023_WRONG CH5_023_119 CH5_023_GOOD CH5_023_GOOD2 CH5_023_GOOD3 CH5_023A CH5_024 CH5_025 CH5_025A CH5_025C CH5_025D CH5_X06_AUTO CH5_026 CH5_027 CH5_X27_KEY CH5_X27_ADA CH5_028_TOLD CH5_028 CH5_029 CH5_030_CAM CH5_031_LOG CH5_032_ASK CH5_X15_ONE CH5_X15_HUNT CH5_033_DOOR CH5_034_TIMEOUT CH5_034_STAY_TOLD CH5_034_STAY CH5_034_DARK CH5_034_WATER CH5_035_PICK CH5_035_LEAVE CH5_036A CH5_036C CH5_036E CH5_X01_DEMO CH5_X07_DEMO_VERA CH5_X07_DEMO_FINK CH5_X08_DEMO_FINK CH5_X07_KEPT_VERA CH5_X07_NOKEPT_VERA CH5_036D_ASKED CH5_036D_NEW CH5_036B CH5_X08_STRONG_ASK CH5_039 CH5_040 CH5_040A CH5_X09_EV4_MILO CH5_X09_SLOTS CH5_041 CH5_041B CH5_X09_SWAP_FINK CH5_X09_SWAP_OK CH5_X09_SWAP_SAME CH5_X09_REFUSE_FINK CH5_X09_INDEP CH5_043 CH5_X09_POINT CH5_X09_POINT_C CH5_044_LATE CH5_044_EARLY CH5_045 CH5_046 CH5_047 CH5_048 CH5_049_SELF CH5_049_PICKED CH5_050 CH5_051 CH5_052 CH5_053 CH5_054 CH5_055 CH5_056 CH5_056A CH5_057 CH5_058 CH5_059 CH5_060 CH5_061 CH5_062 CH5_063 CH5_064 CH5_064A CH5_065 CH5_067 CH5_066 CH5_066A CH5_067B CH5_067C CH5_067D CH5_070 CH5_070A'.split(' ')
const ORDER_OFFICE = 'CH5_005A CH5_005B CH5_071'.split(' ')
const BANNED = ['薩賓娜', '外勤', '荷官', '參考值', '喊注路徑', '仿製', '假說', '正例', '負例', '明天']
const VISIBLE_FILES = ['Ch5Workstation.tsx', 'Ch5Office.tsx', 'Ch5Opening.tsx', 'Ch5Chapter.tsx', 'Ch5Summary.tsx', 'Desk.tsx', 'Panels.tsx', 'Plates.tsx', 'Comms.tsx', 'tasks.ts', 'data.ts', 'investigation.ts', 'grade.ts'].map((f) => `src/chapters/ch5/${f}`)

/* 評價的輸入：固定亂數種子產生 240 局 */
function gradeInputs(): Ch5Run[] {
  let x = 20261219
  const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 4294967296)
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
  const out: Ch5Run[] = []
  for (let i = 0; i < 240; i++) {
    const r = emptyRun()
    const intel = (['cam', 'log', 'ask'] as const).filter(() => rnd() < 0.55)
    r.intel = [...intel]
    r.classify = pick(['GUARD', 'HUNT', 'GUARD'] as const)
    r.carOutcome = pick(['STAY', 'DARK', 'WATER'] as const)
    r.micro1Timeout = rnd() < 0.25
    r.micro2 = pick(['PICK', 'LEAVE'] as const)
    r.b05 = pick(['good', '093', '119'] as const)
    r.b09 = pick(['indep', 'worst', 'swap', 'refuse'] as const)
    const strength = pick(['strong', 'weak', 'none', 'reverse'] as Strength[])
    const origin = pick(['player', 'player', 'demo-fallback', 'demo-qa'] as const)
    r.blue = { exp: 5 + rnd() * 2, wins: Math.floor(4 + rnd() * 6), sd: 1.4, strength, claim: origin === 'demo-fallback' ? null : pick(['rigged', 'unsure', 'fair'] as Claim[]), origin }
    const same = r.b09 !== 'indep' && rnd() < 0.6
    r.table = { slots: ['EV-2', 'EV-3'], flipped: 'EV-3', same, postTwo: rnd() * 0.3, postOne: rnd() * 0.5 }
    r.tell = pick(['early', 'mid', 'late'] as const)
    r.hashMisses = Math.floor(rnd() * 7)
    r.hashAuto = rnd() < 0.15
    r.circularEarly = rnd() < 0.3
    r.rFails = Object.fromEntries(['ch5_r1', 'ch5_r2', 'ch5_r3', 'ch5_r4', 'ch5_r5', 'ch5_r6'].map((id) => [id, rnd() < 0.2 ? 1 : 0]))
    r.note = pick(['水', '水。每一次。', '她也看得到'] as const)
    r.b14 = pick(['A', 'B', 'C'] as const)
    r.ev4 = rnd() < 0.5
    out.push(r)
  }
  return out
}
export const gradePrint = (grade: (r: Ch5Run) => { action: string; judgment: string; analysis: string; partner: string; oscar: string }) =>
  fnv(gradeInputs().map((r) => { const g = grade(r); return g.action + g.judgment + g.analysis + g.partner + g.oscar }).join(','))
/** da0b7df 的 gradeCh5 跑上面 240 局的指紋（2026-12-19 用 git show da0b7df 的 grade.ts 算出） */
const GRADE_PRINT_DA0B7DF = 'f68cf9db'

function demoReplays(ctx: Ctx): Ch5Replay[] {
  const t3 = JSON.parse(ctx.file('public/data/sp3_truth.json')) as { decks: { main: [number, string][]; blue: [number, string][] } }
  const conv = (d: [number, string][]): Card[] => d.map(([r, s]) => ({ r, s }) as Card)
  const decks = { main: conv(t3.decks.main), blue: conv(t3.decks.blue) }
  return [
    { data: demoReplay(DEMO_SEQS[0], decks, [3, 7]), origin: 'player' },
    { data: demoReplay(DEMO_SEQS[1], decks), origin: 'player' },
    { data: demoReplay(DEMO_SEQS[2], decks), origin: 'demo-fallback' },
  ]
}

const MORE_CHECKS: Check[] = [
  {
    name: 'ch5 全章 1：兩份劇本一字不差、132 句；lines.ts 67 句；id 不重複；每一句等於補丁定稿（指紋）',
    run: (ctx) => {
      const a = ctx.file('public/data/ch5_script.json')
      const b = ctx.file('../contracts/ch5_script.json')
      same(JSON.parse(a), JSON.parse(b), 'public 與 contracts 的 ch5_script.json')
      const base = JSON.parse(a) as ScriptFile
      same(base.lines.length, 132, '劇本句數')
      same(CH5_EXTRA_LINES.length, 67, 'lines.ts 句數')
      const all: ScriptLine[] = [...base.lines, ...CH5_EXTRA_LINES]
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
    name: 'ch5 全章 2：停播的 21 句是 retired_round2、沒有任何 say 播得到；新增的 50 句都有路線播得到',
    run: (ctx) => {
      const merged = mergeCh5Script(JSON.parse(ctx.file('public/data/ch5_script.json')) as ScriptFile)
      const byId = new Map(merged.lines.map((l) => [l.id, l]))
      const { ids } = reachable(ctx)
      for (const id of RETIRED) {
        same(byId.get(id)?.branch, 'retired_round2', `${id} 的 branch`)
        must(!ids.has(id), `${id} 已停播，原始碼裡還播得到`)
      }
      for (const id of ADDED) must(ids.has(id), `${id} 沒有任何路線播得到`)
      for (const id of ids) {
        const l = byId.get(id)
        must(l, `原始碼播的 ${id} 不在劇本裡`)
        must(l.branch !== 'retired_round2', `原始碼播的 ${id} 已停播`)
      }
      const active = merged.lines.filter((l) => l.id.startsWith('CH5_') && l.branch !== 'retired_round2').map((l) => l.id)
      const silent = active.filter((id) => !ids.has(id))
      must(silent.length === 0, `這些在用的台詞沒有任何路線播：${silent.join('、')}`)
      return `播得到 ${ids.size} 句；停播 ${RETIRED.length} 句一句都播不到`
    },
  },
  {
    name: 'ch5 全章 3：台詞順序照第 7 節（原始碼裡第一次出現的位置；退路：靜態比對，不跑 React 序列）',
    run: (ctx) => {
      const { code } = reachable(ctx)
      const check = (src: string, seq: string[], where: string) => {
        let at = -1
        for (const id of seq) {
          const i = src.search(new RegExp(`['\`]${id}['\`]`))
          must(i >= 0, `${where} 找不到 ${id}`)
          must(i > at, `${where}：${id} 出現在前一句之前`)
          at = i
        }
      }
      check(code['src/chapters/ch5/Ch5Workstation.tsx'], ORDER_WS, '工作站')
      check(code['src/chapters/ch5/Ch5Office.tsx'], ORDER_OFFICE, '辦公室')
      must(!/s\.say\(/.test(code['src/chapters/ch5/Ch5Opening.tsx']), '序幕不說話')
      /* 幾個條件 */
      const ws = code['src/chapters/ch5/Ch5Workstation.tsx']
      must(/rows >= 280 \? 'CH5_012' : 'CH5_012_FEW'/.test(ws), '012／012_FEW 照 280 列分')
      must(/rows >= 280 \? 'CH5_012B_CHECK' : 'CH5_012B_ONLY'/.test(ws), '012B 照 280 列分')
      must(/told \? \[\] : \['CH5_064', 'CH5_064A'\]/.test(ws), '講過就跳過 064、064A')
      must(/inputs\.askedNoor \? 'CH5_036D_ASKED' : 'CH5_036D_NEW'/.test(ws), '036D 照第三章有沒有問努兒')
      return `${ORDER_WS.length + ORDER_OFFICE.length} 句的先後都對`
    },
  },
  {
    name: 'ch5 全章 4c：R4（三組牌局）、R5（每一種桌面）、R5 續、R6 的正解照舊通過，答案等於 sp5_truth',
    run: (ctx) => {
      const t = load(ctx)
      let n = 0
      for (const rp of demoReplays(ctx)) {
        const task = taskR4(rp)
        const { it, ok } = runTask(task)
        must(ok === true, `R4 正解沒過：${ok}`)
        const f = blueFacts(rp.data.blue)
        const e = it.env.get('exp_wins')
        must(e && e.t === 'num' && Math.abs(e.v[0] - f.exp) < 1e-9, 'R4 exp_wins')
        n++
      }
      for (const strength of ['strong', 'weak', 'none', 'reverse'] as Strength[])
        for (const ev4 of [false, true]) {
          const cards = evidenceCards(t, strength, ev4).filter((c) => !c.off)
          for (let i = 0; i < cards.length; i++)
            for (let j = 0; j < cards.length; j++) {
              if (i === j) continue
              const out = tableOutcome(cards[i], cards[j])
              const { ok } = runTask(taskR5(out))
              must(ok === true, `R5 ${cards[i].id}+${cards[j].id} 正解沒過：${ok}`)
              n++
            }
        }
      must(runTask({ ...taskR5b(), setup: valR(t) }).ok === true, 'R5 續')
      const { it, ok } = runTask(taskR6())
      must(ok === true, `R6 正解沒過：${ok}`)
      const ks = it.env.get('kroll_scores')
      must(ks && ks.t === 'num' && ks.v.every((v: number, i: number) => Math.abs(v - t.kroll.mimic[i]) < 1e-9), 'R6 分數等於 sp5_truth')
      return `${n + 2} 題正解都過`
    },
  },
  {
    name: 'ch5 全章 5：gradeCh5 的四欄評等與奧斯卡評價句，在 240 局固定輸入上跟 da0b7df 一樣',
    run: () => {
      const got = gradePrint(gradeCh5)
      same(got, GRADE_PRINT_DA0B7DF, '評等指紋')
      return '240 局一樣'
    },
  },
  {
    name: 'ch5 全章 6：本章畫面上的字（字串與 JSX 文字，不含註解）不再出現停用的字',
    run: (ctx) => {
      const hits: string[] = []
      for (const f of VISIBLE_FILES) {
        let src: string
        try {
          src = ctx.file(f)
        } catch {
          continue
        }
        const code = stripComments(src)
        for (const w of BANNED) if (code.includes(w)) hits.push(`${f.split('/').pop()}：${w}`)
      }
      const merged = mergeCh5Script(JSON.parse(ctx.file('public/data/ch5_script.json')) as ScriptFile)
      for (const l of merged.lines) if (l.branch !== 'retired_round2') for (const w of BANNED) if ((l.zh ?? '').includes(w)) hits.push(`${l.id}：${w}`)
      must(hits.length === 0, `還有停用的字：${hits.join('；')}`)
      return `${VISIBLE_FILES.length} 個檔、${merged.lines.length} 句台詞`
    },
  },
  {
    name: 'ch5 全章 7：生日畫面上是 19XX，程式內部照 1972 算，編號仍是 cd9d78c4',
    run: (ctx) => {
      const t = load(ctx)
      same(crc32Hex('LIND|OSCAR|1972-06-02'), 'cd9d78c4', '奧斯卡的編號')
      same(t.oscar.demo_ref, 'cd9d78c4', 'sp5_truth 的編號')
      const p = stripComments(ctx.file('src/chapters/ch5/Panels.tsx'))
      for (const s of ['19XX-06-02', '02-06-19XX', '19XX/06/02', '出生：19XX 年 6 月 2 日']) must(p.includes(s), `示範名單少了 ${s}`)
      const shown = p.replace(/v: '[^']*'/g, '').replace(/'1972-06-02'/g, '')
      must(!/1972/.test(shown), '畫面上還有 1972')
      return '三種寫法都是 19XX'
    },
  },
  {
    name: 'ch5 全章 8：ci_ch5_flags 的欄位不變；舊存檔（沒有 capturedRows、askedNoor）讀得進來',
    run: (ctx) => {
      const src = ctx.file('src/chapters/ch5/flags.ts')
      const body = src.slice(src.indexOf('export interface Ch5Flags {'), src.indexOf('export const CH5_FLAGS_KEY'))
      const keys = [...body.matchAll(/^ {2}(\w+)[?]?:/gm)].map((m) => m[1])
      same(keys, ['circularEarly', 'note', 'rapport', 'hasFrontDoorCode', 'carOutcome', 'kestrelMimic', 'kroll3Score'], 'Ch5Flags 的欄位')
      const store = new Map<string, string>()
      const g = globalThis as unknown as { localStorage?: unknown }
      const prev = g.localStorage
      g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }
      try {
        let i = loadCh5Inputs()
        same([i.capturedRows, i.capture, i.askedNoor], [600, 'FULL', false], '沒有任何旗標')
        store.set('ci_ch4_flags', JSON.stringify({ rocheGuardsNoticed: false, rapport: 4 }))
        store.set('ci_ch3_flags', JSON.stringify({ reached20k: false, flaggedLuck: true, vdbSuspicion: 2, rapport: 2, blueNet: 0 }))
        i = loadCh5Inputs()
        same([i.capturedRows, i.askedNoor, i.reached20k, i.rocheGuardsNoticed], [600, false, false, false], '第一輪的舊存檔')
        for (const [rows, tier] of [[266, 'PARTIAL'], [280, 'MID'], [450, 'MID'], [600, 'FULL'], [-5, 'PARTIAL'], [999, 'FULL']] as const) {
          store.set('ci_ch4_flags', JSON.stringify({ capturedRows: rows }))
          same(loadCh5Inputs().capture, tier, `${rows} 列`)
        }
        store.set('ci_ch3_flags', JSON.stringify({ reached20k: true, askedNoor: true }))
        same(loadCh5Inputs().askedNoor, true, '問過努兒')
      } finally {
        g.localStorage = prev
      }
      return '7 個欄位；舊存檔與三段列數都讀得進來'
    },
  },
]

export const CH5_ALL_CHECKS: Check[] = [...BASE_CHECKS, ...MORE_CHECKS]
