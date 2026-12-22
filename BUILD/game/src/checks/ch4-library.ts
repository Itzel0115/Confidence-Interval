/* CH4 圖書室鏡頭改版（製作人 2026-12-18，CH4_LIBRARY_Claude.md）。
   驗：投影片畫在 A108 的銀幕範圍內，薩賓娜不蓋到銀幕；提詞器出現時是近景、結束後是遠景，小題和選項不拉近；
   按「放大註腳」拉到註腳那一行，068 之後的 B7 詞塊回到近景；近景和寫 R 時最小的字不小於 12 px，遠景的標題和大數字讀得到；
   取表時 RawMirror 佔滿鏡頭的範圍，左上角有遠景子畫面；投影片和鏡像的字沒變，測試標記都在。
   版面數字用 1280×720 與 1920×1080 實測的「實景與投影片」分頁大小：926×554、1413×915；寫 R 時左欄 358×554、550×915。 */
import { SABINE_BOX } from '../chapters/ch4/LibraryCam'
import { IH, IW, LIB_LIGHT, LIB_SCREEN, NARROW_TARGET, TIGHT_W, TYPE, camRect, effectiveZoom, footLine, footView, minTypePx, miniRect, nextZoom, toCam, typePx, viewFor } from '../chapters/ch4/libraryView'
import type { Rect, Zoom, ZoomEvent } from '../chapters/ch4/libraryView'
import { must, near, same } from './harness'
import type { Check } from './harness'

const AREAS = {
  '1280×720': { wide: [926, 554], narrow: [358, 554] },
  '1920×1080': { wide: [1413, 915], narrow: [550, 915] },
} as const

const inside = (a: Rect, b: Rect, tol = 0.01) => a.x >= b.x - tol && a.y >= b.y - tol && a.x + a.w <= b.x + b.w + tol && a.y + a.h <= b.y + b.h + tol
/** 某個版面、某個距離下，銀幕（投影的光）在鏡頭裡的 px */
function screenPx(area: readonly [number, number], narrow: boolean, zoom: Zoom) {
  const cam = camRect(area[0], area[1], narrow)
  const view = viewFor(effectiveZoom(zoom, narrow), cam.w / cam.h, narrow)
  return { cam, view, light: toCam(LIB_LIGHT, view, cam.w, cam.h) }
}

export const CH4_LIBRARY_CHECKS: Check[] = [
  {
    name: 'ch4 圖書室：鏡頭是 16:9 的整張圖書室，投影片畫在 A108 的銀幕範圍內，薩賓娜不蓋到銀幕；三種距離的取景都在原圖裡',
    run: (ctx) => {
      must(inside(LIB_LIGHT, LIB_SCREEN), '投影的光要在銀幕範圍內')
      must(SABINE_BOX.x + SABINE_BOX.w * (888 / 1024) < LIB_SCREEN.x, '薩賓娜（含手）要在銀幕左緣之前')
      const notes: string[] = []
      for (const [size, a] of Object.entries(AREAS)) {
        const cam = camRect(a.wide[0], a.wide[1], false)
        near(cam.w / cam.h, 16 / 9, `${size} 寬版鏡頭 16:9`, 1e-9)
        must(cam.w === a.wide[0] || cam.h === a.wide[1], `${size} 鏡頭要撐滿原本兩欄的寬或高`)
        for (const z of ['far', 'near', 'foot'] as Zoom[]) {
          const { view } = screenPx(a.wide, false, z)
          must(inside(view, { x: 0, y: 0, w: IW, h: IH }), `${size} ${z} 的取景跑出原圖`)
          near(view.w / view.h, 16 / 9, `${size} ${z} 取景比例`, 1e-6)
        }
        const far = screenPx(a.wide, false, 'far')
        near(far.view.w, IW, `${size} 遠景看得到整張寬`, 1e-6)
        must(inside(far.light, { x: 0, y: 0, w: far.cam.w, h: far.cam.h }), `${size} 遠景的銀幕整個在鏡頭裡`)
        const nr = screenPx(a.wide, false, 'near')
        must(inside(nr.light, { x: 0, y: 0, w: nr.cam.w, h: nr.cam.h }), `${size} 近景的銀幕整個在鏡頭裡`)
        must(nr.light.x > 4 && nr.light.y > 4 && nr.light.x + nr.light.w < nr.cam.w - 4, `${size} 近景四周看得到銀幕外框`)
        must(nr.light.w / nr.cam.w > 0.85, `${size} 近景時銀幕填滿鏡頭`)
        const nw = screenPx(a.narrow, true, 'far')
        must(inside(nw.light, { x: 0, y: 0, w: nw.cam.w, h: nw.cam.h }) && nw.light.x > 4, `${size} 寫 R 時窄鏡頭看得到整個銀幕和外框`)
        notes.push(`${size} 鏡頭 ${cam.w.toFixed(0)}×${cam.h.toFixed(0)}、遠景銀幕 ${far.light.w.toFixed(0)}、近景 ${nr.light.w.toFixed(0)}、寫 R ${nw.light.w.toFixed(0)}`)
      }
      same(NARROW_TARGET.h, IH, '窄鏡頭上下整張')
      const cam = ctx.file('src/chapters/ch4/LibraryCam.tsx')
      // 疊的順序：A108 → 光 → 銀幕內容 → 薩賓娜 → A110 前景
      const order = ['alt="七層圖書室"', '<ScreenLight />', 'data-testid="lib-screen"', 'data-testid="lib-sabine-clip"', 'data-testid="lib-fg"'].map((k) => cam.indexOf(k))
      must(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), `圖層順序 ${order.join(',')}`)
      must(!/LIB_CROP|crop=|LivingComicFrame/.test(cam), '不再裁成直幅')
      return notes.join('；')
    },
  },
  {
    name: 'ch4 圖書室：提詞器的三排詞塊出現時拉近、這一窗結束拉遠；點銀幕或角落按鈕切換；小題和選項不拉近；寫 R 時固定近景',
    run: (ctx) => {
      const run = (z: Zoom, evs: ZoomEvent[]) => evs.reduce(nextZoom, z)
      same(run('far', ['prompt-on']), 'near', '詞塊出現')
      same(run('far', ['prompt-on', 'prompt-off']), 'far', '這一窗結束')
      same(run('far', ['toggle']), 'near', '遠 → 點一下')
      same(run('near', ['toggle']), 'far', '近 → 點一下')
      same(run('foot', ['toggle']), 'near', '註腳 → 點一下')
      same(run('foot', ['leave-s6']), 'near', '離開 S6')
      same(run('far', ['leave-s6']), 'far', '遠景離開 S6 不動')
      for (const z of ['far', 'near', 'foot'] as Zoom[]) same(effectiveZoom(z, true), 'near', `寫 R 時 ${z} → 近景`)
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx')
      // 只有拼句窗（compose）會讓鏡頭拉近；runMicro（micro）和 s.ask 不送
      same(ws.split('prompting=').length - 1, 1, 'Ch4Workstation 只傳一次 prompting')
      must(ws.includes('prompting={!!compose}'), 'prompting 只看 compose')
      const stage = ctx.file('src/chapters/ch4/BriefingStage.tsx')
      must(/prompting \? 'prompt-on' : 'prompt-off'/.test(stage), '詞塊開關送 prompt-on／prompt-off')
      must(/onScreenClick=\{narrow \? undefined : onToggle\}/.test(stage), '點銀幕切換（寫 R 時不切）')
      must(/data-testid="lib-zoom"/.test(stage) && /\{ez === 'far' \? '拉近銀幕' : '拉遠'\}/.test(stage), '角落按鈕「拉近銀幕／拉遠」')
      must(/<button[\s\S]{0,200}data-testid="lib-zoom"/.test(stage) || /className=\{CAM_BTN\}[\s\S]{0,300}data-testid="lib-zoom"/.test(stage), '按鈕是 button，鍵盤可以操作')
      return '遠→近→遠；註腳→近；寫 R 固定近景'
    },
  },
  {
    name: 'ch4 圖書室：按「放大註腳」鏡頭拉到銀幕最下面那一行，註腳從模糊變清楚；068 之後的 B7 詞塊回到近景；測試標記保留',
    run: (ctx) => {
      same(nextZoom('far', 'footnote'), 'foot', '遠景按放大註腳')
      same(nextZoom('near', 'footnote'), 'foot', '近景按放大註腳')
      same(nextZoom('foot', 'prompt-on'), 'near', '068 播完、B7 詞塊出現')
      const f = footLine()
      must(f.y + f.h <= LIB_LIGHT.y + LIB_LIGHT.h && f.y > LIB_LIGHT.y + LIB_LIGHT.h * 0.8, '註腳那一行在銀幕最下面')
      const notes: string[] = []
      for (const [size, a] of Object.entries(AREAS)) {
        const cam = camRect(a.wide[0], a.wide[1], false)
        const v = footView(cam.w / cam.h)
        must(inside(f, v), `${size} 註腳那一行整個在取景裡`)
        must(v.w < viewFor('near', cam.w / cam.h).w, `${size} 註腳比近景更近`)
        const fl = toCam(f, v, cam.w, cam.h)
        const lightW = toCam(LIB_LIGHT, v, cam.w, cam.h).w
        const px = typePx('foot', lightW, false)
        must(px >= 20, `${size} 拉到註腳時註腳 ${px.toFixed(1)} px`)
        must(fl.y + fl.h < cam.h * 0.8 && fl.y > cam.h * 0.4, `${size} 註腳在鏡頭的中下方`)
        notes.push(`${size} 註腳 ${px.toFixed(1)} px`)
      }
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx')
      // 068 和 setFootnote 照舊：按下去才 setFootnote，再播 068，再開 B7
      // 第二輪場三：067A 之後才等玩家點（waitFoot 讓按鈕只在等的時候出現）
      must(/await s\.say\('CH4_066', 'CH4_067', 'CH4_067A'\)\s+await waitFoot\(s\)\s+audio\.shutterClick\(\)\s+setFootnote\(true\)\s+setCh4\(\{ footnote: true \}\)\s+await s\.say\('CH4_068'\)\s+const b7 = await chipBeat\(s, 'B7'\)/.test(ws), '067A → 按下 → setFootnote → 068 → B7 的順序')
      must(/onFootnote=\{\s*\/\/[^\n]*\n\s*footWait\s*\?/.test(ws), '放大註腳只在流程等的時候給 onFootnote')
      const stage = ctx.file('src/chapters/ch4/BriefingStage.tsx')
      const slides = ctx.file('src/components/KestrelBriefingSlides.tsx')
      const both = `${stage}\n${slides}`
      must(/if \(!prevFoot\.current && footnote\) setZoom\(\(z\) => nextZoom\(z, 'footnote'\)\)/.test(stage), '註腳變清楚那一刻拉到註腳')
      must(/filter: footnote \? 'blur\(0px\)' : `blur\(/.test(both), '註腳從模糊變清楚')
      for (const k of ['data-slide={code}', 'data-testid="s6-footnote"', 'data-testid="s6-zoom"']) must(both.includes(k), `標記 ${k}`)
      // 第二輪場二：零誤報那一頁（S1）038 之後也要點註腳才進 R1
      must(/showFootBtn = !raw && \(shown === 'S6' \|\| shown === 'S1'\) && !footnote && !!onFootnote/.test(stage), '放大註腳的出現條件：S6 或 S1、還沒放大、有 onFootnote')
      return notes.join('；')
    },
  },
  {
    name: 'ch4 圖書室：近景和寫 R 時投影片最小的字不小於 12 px；遠景的標題和大數字讀得到',
    run: () => {
      const notes: string[] = []
      for (const [size, a] of Object.entries(AREAS)) {
        const far = screenPx(a.wide, false, 'far').light.w
        const nr = screenPx(a.wide, false, 'near').light.w
        const wr = screenPx(a.narrow, true, 'near').light.w
        must(minTypePx(nr, false) >= 12, `${size} 近景最小 ${minTypePx(nr, false).toFixed(1)} px`)
        must(minTypePx(wr, true) >= 12, `${size} 寫 R 最小 ${minTypePx(wr, true).toFixed(1)} px`)
        must(typePx('title', far, false) >= 14, `${size} 遠景標題 ${typePx('title', far, false).toFixed(1)} px`)
        must(typePx('big', far, false) >= 30 && typePx('hero', far, false) >= 50, `${size} 遠景大數字`)
        notes.push(`${size} 遠景最小 ${minTypePx(far, false).toFixed(1)}、標題 ${typePx('title', far, false).toFixed(1)}、大數字 ${typePx('big', far, false).toFixed(0)}／${typePx('hero', far, false).toFixed(0)}；近景最小 ${minTypePx(nr, false).toFixed(1)}；寫 R 最小 ${minTypePx(wr, true).toFixed(1)}（銀幕 ${wr.toFixed(0)} 寬${wr < TIGHT_W ? '，緊排' : ''}）`)
      }
      for (const [k, [, lo]] of Object.entries(TYPE)) must(lo >= 12, `${k} 的下限 ${lo} < 12`)
      return notes.join('；')
    },
  },
  {
    name: 'ch4 圖書室：取表時 RawMirror 佔滿鏡頭的範圍，左上角有遠景子畫面（約四分之一寬）；進度、列數、說明的字不變',
    run: (ctx) => {
      for (const [size, a] of Object.entries(AREAS)) {
        const cam = camRect(a.wide[0], a.wide[1], false)
        const m = miniRect(cam.w)
        near(m.w / cam.w, 0.25, `${size} 子畫面寬`, 0.01)
        near(m.w / m.h, 16 / 9, `${size} 子畫面 16:9`, 0.02)
      }
      const stage = ctx.file('src/chapters/ch4/BriefingStage.tsx')
      must(/const mirror = raw && cam \? \(narrow \? \{ x: 0, y: 0, w: area\.w, h: area\.h \} : cam\) : null/.test(stage), '鏡像佔滿鏡頭的範圍（寫 R 時整欄）')
      must(/data-testid="lib-mini"[\s\S]{0,120}<LibraryCam view=\{viewFor\('far',/.test(stage), '子畫面是遠景')
      for (const k of ['原始驗證表・鏡像', '第 {page + 1} / 20 頁 ・ {got} 列', "'擷取完成。表格關上之後，這些列還在米洛手上。'", "'米洛的第二條連線撐大約九十秒。'", 'data-testid="ch4-raw-mirror"', 'data-testid="ch4-capture-bar"'])
        must(stage.includes(k), `鏡像的「${k}」`)
      return '子畫面 1/4 寬、16:9'
    },
  },
  {
    name: 'ch4 圖書室：投影片的字和數字跟 da0b7df 一樣（共用 KestrelBriefingSlides，CH4/CH5 同步）',
    run: (ctx) => {
      const stage = `${ctx.file('src/chapters/ch4/BriefingStage.tsx')}\n${ctx.file('src/components/KestrelBriefingSlides.tsx')}`
      const words = [
        'title="效能預覽"', '作業門檻 0.80（敏感度 0.903） ・ 誤報 0 / 300', "['敏感度', '0.93']", "['誤報率', '≤ 0.2%']", "['AUC', '0.973']", '驗證樣本 300 正例 / 300 商務旅客',
        'title="ROC 曲線"', 'AUC 0.973 ・ 游標移到點上看讀數', '門檻 ${keys[hi].thr.toFixed(3)} ・ 誤報率 ${keys[hi].fpr.toFixed(3)} ・ 抓到 ${keys[hi].tpr.toFixed(3)}', 'xLabel="誤報率" yLabel="抓到比例"',
        'title="混淆矩陣"', 'foot="兩個門檻，誤報都是 0"', "['門檻 0.5', k.cm05]", "['門檻 0.8', k.cm08]", "two('判為', '情報員')", "two('判為', '一般旅客')", '一般旅客', '情報員', // 第二輪場三「畫面上的字」換了混淆矩陣的列和欄
        'title="校準圖"', '十個等寬區間 ・ Brier ${t.kestrel.brier.toFixed(3)} ・ 分數就是機率', 'xLabel="紅隼分數" yLabel="實際情報員比例"',
        'title="個案研究"', 'foot="紅隼看的是行為的整體輪廓"', '一年趟數 {String(c.trips_12m)}', '單程比例 {String(c.oneway_ratio)}', '公司付款 {String(c.pay_corp)}', '提前天數 {String(c.lead_days)}', '退票率 {String(c.refund_rate)}', '{Number(c.score).toFixed(3)}',
        'title="外部驗證"', '替代模型（梯度提升）；五折交叉驗證；n = 600', '樣本外 AUC', '{k.cv_auc_fixed.toFixed(3)}', '比內部只低千分之五', '紅隼 KESTREL ・ {code}',
      ]
      for (const w of words) must(stage.includes(w), `投影片少了「${w}」`)
      // 「判為」＋「間諜」在一般版面接成一行：a + b
      must(/\) : \(\s*a \+ b\s*\)/.test(stage), '表頭一般版面是一行')
      return `${words.length} 段字`
    },
  },
]
