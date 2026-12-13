# SP5 BUILD SPEC v1.0 — 《信賴區間》CH5《捷徑》實作合約

> **適用對象**：Claude Code Max（唯一遊戲程式碼與 Python／R 驗證腳本擁有者）
> **製作總管 & 獨立 QA**：Google Antigravity
> **最高憲法**：凡實作 CH5 必須 100% 遵守 [DESIGN_LOCK.md](DESIGN_LOCK.md) 的 **7 大鎖定鐵律**與 **12 條預檢紅線**（零 `border-l`、零 `//` UI 標籤、零彩色 Emoji、主角一律顯示「艾達」、奧斯卡 **54 歲**、處長賴納 **62 歲**、米洛 **27 歲**、內部審查官芬克 **58 歲**；**全劇嚴禁「櫃檯／行李員／霍芬／奧斯塔文／七樓／薇拉」與任何破折號**；正宗 RStudio 上寫下看＋靜默 setup＋三拍暫停節奏；74px 獨立字幕帶；1280×720 零捲動零裁切；無 R 任務時中欄收起 `76fr 24fr` 電影寬屏、寫 R 時自動展開 `30fr 48fr 22fr` 三欄 RStudio）。
> **平行零衝突邊界（Overnight Parallel Isolation）**：
> 本章由獨立 Claude Code 視窗與 CH6、Wave 10、Wave 11 **平行實作**。為確保 0% 檔案衝突，實作 CH5 時**嚴禁修改任何共用殼層或跨章共用檔**（不得改動 `App.tsx`、`engine.tsx`、`Cards.tsx`、`types.ts`、`Comms.tsx`、`Media.tsx`、`AudioManager.ts`、`rmini.ts`、`entries.ts`、`vite.config.ts`、`Ch4Summary.tsx`、`V2/`、`BUILD/contracts/`）。
> CH5 僅可新建／維護以下專屬路徑，並匯出獨立可掛載根元件 `<Ch5Chapter />` 與接線手冊 `BUILD/game/src/chapters/ch5/INTEGRATION.md`：
> 1. `BUILD/stats_py/sp5_model.py`、`BUILD/stats_py/test_sp5_model.py`（及產出 `sp5_py_check.csv`）
> 2. `BUILD/stats_r/verify_sp5.R`（及產出 `sp5_r_check.csv`、`sp5_cross_check.csv`、`sp5_val600.csv`、`sp5_region_gv7.csv`）
> 3. `BUILD/game/public/data/sp5_truth.json`（由 `sp5_model.py` 產出）
> 4. `BUILD/game/public/data/ch5_script.json`（由 `BUILD/contracts/ch5_script.json` 原封不動同步）
> 5. `BUILD/game/src/chapters/ch5/*`（自包含完整章節，直接重用既有的 `WorkstationShell`、`useRLab`、`useEngine`、`audio`、`MediaImage`、`OscarPortrait`、`ComicCell`，並使用 `rmini.ts` 既已內建之 Base R 函式，無需擴充 `rmini.ts`！）

---

## 1. 定位、劇情承接與跨章旗標（Continuity Lock）

CH5《捷徑》（實玩約 **18–22 分鐘**）承接 CH4《兩位阿爾托博士》結尾（`ci_ch4_flags`），時間落在 **11 月 22 日（週日）01:30–04:40**，距離子午線號 20:00 資料同步與 21:00 船長晚宴不到十七小時。
本章採「**深夜拆解模型 → 洗衣店對街暗哨實戰 → 藍廳放水與芬克審查會 → 醫院來電 → 決定反下毒 → 04:25 最安靜的一通電話**」七段式電影節奏，將 V2 Phase H 全部高張力戲碼凝練為零冗餘、一眼看懂的互動體驗。

### 1.1 讀取跨章旗標（由 `localStorage` 讀入，皆備完整預設值供獨立測試）
1. **讀取 `ci_ch4_flags`（CH4 產出）**：
   - `capture: 'FULL' | 'PARTIAL'`（預設 `'FULL'`）與 `capturedRows: number`（預設 `600`，PARTIAL 參考 `266`）：
     - `FULL`：直接讀取 600 列完整驗證表（AUC `0.973`、消融 `0.666`）。
     - `PARTIAL`（`capturedRows < 280`）：開場播 PARTIAL 變體台詞，並在分析板提供「投影片 ROC 重建＋斷崖下限推論」檢視（份量條 `6.57` 對 `1.41`，不顯示有偏截斷消融 AUC；保全主管 3 筆補登仍為 `0.839`）。
   - `rocheGuardsNoticed: boolean`（預設 `true`）：在「樓下的車」B15 追逐紀錄證據卡中標註「羅許保全全程 0% 移動」。
   - `rapport: number`（預設 `3`）。
   - **絕對保密鐵律**：**CH5 嚴禁讀取、顯示或提及 `ci_ch4_flags.habit`！** 習慣紀錄僅屬薩賓娜，要到 CH6 才會揭露。
2. **讀取 `ci_ch3_flags`（CH3 產出）**：
   - `reached20k: boolean`（預設 `true`）：若為 `false`，在芬克假說天平（B09）自動加掛第 4 張證據卡 `EV-4`（`LR = 1.19`，`P(H1)` 由 `0.0172` 降至 `0.0146`）。
   - `flaggedLuck: boolean`（預設 `true`）：影響藍廳回溯（B07）米洛與艾達兩句台詞。
3. **讀取 `ci_ch2_flags`（CH2 產出）**：
   - `sp2Tie: 'CRIMSON' | 'NAVY' | 'SELF'`（預設 `'CRIMSON'`）：決定 B10 提奧多電話尾聲「領帶」一句專屬變體台詞。

### 1.2 產出 `ci_ch5_flags`（寫入 `localStorage`，供 CH6《子午線》承接）
```ts
export interface Ch5Flags {
  circularEarly: boolean           // 玩家是否在芬克提問前就查出 label_src 循環標籤
  note: '水' | '水。每一次。' | '她也看得到' // B10 提奧多通話後寫進抽屜的便條原字串
  rapport: number                  // 若 B14 選 C「這次你從前門進去」，取得 R4「前門」（+1）
  hasFrontDoorCode: boolean        // R4「前門」暗語是否取得（影響 CH6 6E 前門時窗風險 0.10 -> 0.05）
  carOutcome: 'STAY' | 'DARK' | 'WATER' // B15 樓下的車處置結果
  kestrelMimic: {
    intercept: number              // -4.600
    gv7_1: number                  // 4.400
    gv7_2: number                  // 5.600
    gv7_3p: number                 // 6.800
    trips_12m: number              // 0.100
    oneway_ratio: number           // 1.501
    pay_corp: number               // 0.799
    lead_days: number              // -0.050
    refund_rate: number            // 0.005
    loyalty: number                // 0.000
    mae: number                    // 0.0003
  }
  kroll3Score: number              // 0.839
}
```

---

## 2. 自包含元件介面（Zero-Conflict Contract）

`BUILD/game/src/chapters/ch5/index.ts`（或 `Ch5Chapter.tsx`）對外只匯出單一根元件與輔助 hook，方便隔日一鍵掛入主程式：
```tsx
export interface Ch5ChapterProps {
  onExitArchive: () => void          // 返回首頁檔案室
  onContinueCh6?: (flags: Ch5Flags) => void // 結算卡點「繼續下一章：陸・子午線」
}
export function Ch5Chapter(props: Ch5ChapterProps): JSX.Element
```
- **內部狀態機**由 `Ch5Chapter` 自行以 React `useState` 管理：`OPENING | HUB_OPEN | WS_MAIN | HUB_EPILOGUE | SUMMARY`，並於 `CH5` 掛載時把 `ch5_script.json` 與 `sp5_truth.json` 載入記憶體；對話字幕可透過既有 `useEngine()` 的 `pushLine`／`SubtitleBar`（或重用 `WorkstationShell` 右欄對話與 74px 字幕帶）統一呈現，且所有既有 `Speaker`（`OSCAR`, `VERA`, `MILO`, `RAINER`, `FINK`, `TEODOR`）皆已存在於 `types.ts` 與 `Comms.tsx`，完全不必改動共用檔！
- **圖片路徑規範**：CH5 的 6 張 Wave 10 插畫存於 `BUILD/game/public/assets/illustrations/il_sp5_01_laundry_quiet.png` 至 `il_sp5_06_laundry_window.png`（由 Window 3 平行生圖）。在 `ch5/Plates.tsx` 中直接使用相對於 `import.meta.env.BASE_URL` 的路徑載入，並提供優雅深色紙感／漸層 SVG 備援（`onError` 靜默降級、**絕不在 console 拋未捕捉錯誤**），確保圖檔未到位前 100% 可玩、圖檔到位後自動秒亮！
- **既有肖像全部現成可直接沿用**：`portrait_oscar_calm/listening/weary.png`、`portrait_milo.png`、`portrait_rainer.png`、`portrait_fink.png`（A23 已在庫！）、`portrait_teodor_phone.png`（A17 已在庫！）、`portrait_ada_calm/tense/alert.png`。

---

## 3. 完整 7 階段「極簡高質感、一眼看懂」演出與互動規格

所有介面嚴守 **無 R 時 `COLS_WIDE`（`76fr 24fr`）寬屏展開、寫 R 時自動展開 `COLS_WRITE`（`30fr 48fr 22fr`）三欄 RStudio**。

### 階段 0｜`OPENING`（4 格非對稱動態漫畫序幕＋章節卡）
1. 格 1：白鴿洗衣店深夜街景（`il_sp5_01_laundry_quiet.png`，對街路邊是空的）＋ `CH5_001`
2. 格 2：2304 室半燈夜班與桌上 600 列驗證表（沿用 `bg_office_room_clean.png`）＋ `CH5_002`
3. 格 3：藍廳牌桌與暖燈下壓牌拇指剪影（`il_sp5_02_blue_thumb.png`）＋ `CH5_003`
4. 格 4：安全屋樓下對街深色怠速轎車（`il_sp5_03_car_outside.png`）＋ `CH5_004`
5. 章節卡：`第五章 / 捷徑 / SHORTCUT / 11月22日 星期日 01:30 第四處 2304 室`

### 階段 1｜`HUB_OPEN`（2304 室半燈開場｜01:30–01:36）
精簡高質感 2304 室夜班舞台（重用 `bg_office_room_clean.png` 夜景＋半身立繪對話，技術台擺兩碗外送麵、情報牆貼著「週日 21:00 晚宴」）：
- 米洛端來外送麵，報告 600 列驗證表已就位（`FULL` vs `PARTIAL` 雙變體），艾達唸出簡報總結頁最後一行「現場示範：以真實個案展示」→ 進工作站入座。

### 階段 2｜`WS_MAIN` — 幕壹：拆解紅隼、預算室公文與真實基率（B02 / B04 / B05｜01:36–02:45）
頂欄進度 4 格：`壹 捷徑拆解`／`貳 樓下的車`／`參 藍廳與天平`／`肆 反下毒決議`；右側常駐柔和時限標記 `距晚宴 19:24`（隨節拍推進，不構成失敗倒數）。
- **互動 1（B02 拆解模型＋R1＋R2）**：
  - 左欄 `ModelLabPanel`：精簡資料表預覽（15 列關鍵摘錄＋600 列分組摘要）＋ 7 個特徵開關（`gv7_n`、`trips_12m`、`oneway_ratio`、`pay_corp`、`lead_days`、`refund_rate`、`loyalty`）＋即時消融 AUC 條（`0.973` → 關掉 `gv7_n` 瞬間跌到 **`0.666`**！）。
  - 寫 **R1**（`table` / `tapply` 發現 300 個負例中 **0 人有 GV-7**，均分 `0.036` 對 `0.956`）→ 寫 **R2**（`lm(logit_s ~ gv7_cap, data = val_mid)` ＋ `barplot` 排列重要性，證實 `gv7_n` 獨占 `0.458` 重要度）。
  - 保留「更多欄位」可選按鈕：若玩家在 B09 之前就點開 `label_src`，立即標記 `circularEarly = true`！
- **互動 2（B04 查帳戶與預算室公文 DOC-20）**：
  - 米洛查出 `GV-7`＝中央政府框架合約帳戶（14 個部會共用，第四處子帳 `BUD-04X` 赫然在列）。
  - 跳出實體牛皮紙／公文檢視卡 **DOC-20 預算室公文**（副預算官漢娜・薩斯決行，服務費由 `9.0%` 降至 `8.0%` 省 `11.1%`，九月二十二日蓋章「擬：存查」；附件二第九條寫明「舊紀錄匯入工具」伏筆！）。
  - 艾達在情報牆釘上黃色便條 `GV-7`。
- **互動 3（B05 港區真實基率與賴納談話＋R3）**：
  - 賴納現身問：「這套東西拿到港區到底準不準？」
  - 寫 **R3**（對 119 名港區 GV-7 持有者算混淆表與 PPV：`39 / 113 = 0.345`，抓出 39 名我方外勤同時誤傷 **74 名無辜公務員**）。
  - 選句決定先講分母（「對誰」＝`39/113`）還是誤報總結（防錯路教學：若答 `0.93` 或 `0.482`，賴納追問後展開結果卡修正）。

### 階段 3｜`WS_MAIN` — 幕貳：示範名單 CRC32 雜湊與「樓下的車」（B06 / B15｜02:45–02:58）
- **互動 4（B06 示範名單雜湊比對）**：
  - 左欄顯示 **DOC-24 簡報附錄 A1（20 筆雜湊名單，最後修改 11/19 23:40，月台事件後 95 分鐘）** 與 **DOC-25 奧斯卡人事卡影本（`LIND`, `OSKAR`, `1972-06-02`，54 歲，與 DESIGN_LOCK 嚴格一致；注意英文拼寫為 `OSCAR`：`LIND|OSCAR|1972-06-02` → `cd9d78c4`）** 及 **DOC-22 灰鷗建檔規則**（`姓|名|YYYY-MM-DD`，英文大寫）。
  - 提供俐落互動拼字條（點擊選擇姓／名／日期順序與大小寫，按下 `[計算 CRC32]` 即時在純 JS 算出真實 IEEE CRC32）：
    - 拼對 `LIND|OSCAR|1972-06-02` → **`cd9d78c4`**，第 94 列（名次 121、分數 **`0.978`**）瞬間亮紅！
    - 拼錯順序／小寫／日期格式會真實算出錯誤雜湊並回傳 `0 筆命中`，由米洛給出溫和偵探式提示。
- **互動 5（B15 前線實戰《樓下的車》——本章唯一行動節拍＋兩次微即時！）**：
  - 全屏寬屏展開 `CarWatchPanel`（左：插畫 `il_sp5_03_car_outside.png`＋3 張情報卡；右：奧斯卡通訊）。
  - 奧斯卡回報樓下街對面停著一台深色轎車、雨刷沒開。玩家可點選收集最多 3 條情報（無障礙時間模式支援 `standard` / `relaxed` / `untimed`）：
    1. **`[街口攝影機]`**：02:10 就停在那裡，四十分鐘紋絲不動（跟蹤組不會停四十分鐘不動）。
    2. **`[追逐紀錄比對]`**：米洛核對昨晚 CH4 紀錄——昨晚追兵 100% 移動，羅許保全 0% 移動；車型與昨夜追車不符。
    3. **`[問奧斯卡細節]`**：車主抽的是港區老牌火柴，沒換位置，正對著前門，沒看後門。
  - 判定分類按鈕：**`[守：羅許的人在保他，叫他照常留著]`** vs **`[獵：追兵找來了，叫他走後門撤離]`**。
  - **微即時 #1（5 秒，無障礙自動放寬／關閉）**：司機突然開門走進一樓投幣洗衣店！三選一：`[照常：別動、讓他看你烘衣服]` ／ `[關燈：假裝沒人]` ／ `[後門：沿運河撤離]`。
    - 選 `[照常]`（`carOutcome = 'STAY'`）：兩人在烘乾機前各坐一台、隔著一台（插畫 `il_sp5_05_night_shift.png`）。
    - 選 `[關燈]`（`carOutcome = 'DARK'`）：觸發簡短補救（司機抬頭叫來第二台車）。
    - 選 `[後門]` 或逾時（`carOutcome = 'WATER'`）：觸發運河傘下補救（插畫 `il_sp5_04_canal_umbrella.png`，他自動往水邊走、最後還是繞回前門——不說破習慣，留給玩家心領神會！）。
  - **微即時 #2（3 秒）**：對方起身上樓前地上掉了一盒火柴：`[撿起來還他]`（符合禮賓本能，禮貌試探） vs `[別動]`。

### 階段 4｜`WS_MAIN` — 幕參：藍廳回溯、芬克假說天平與循環標籤（B07 / B09｜02:58–03:45）
- **互動 6（B07 藍廳記憶回溯＋R4）**：
  - 奧斯卡在烘乾機旁回想藍廳細節：努兒每次發牌前拇指都輕壓牌頂（插畫 `il_sp5_02_blue_thumb.png`）。
  - 寫 **R4**：比較天真 0.5 二項檢定（`0.0730` 不顯著）與 12 手想輸局的實際期望勝場（`4.04`）、精確 Poisson-binomial 尾機率 **`0.003718`**（約千分之四）與努兒模型概似比 **`24.80`**，並畫出 12 手累積概似比折線圖（對照主賭廳 21 注 `p = 0.484` 完全正常）。
- **互動 7（B09 芬克審查會：假說天平 X10＋R5＋循環標籤揭露）**：
  - 內部審查官芬克坐上簡報桌，提出 `H1（奧斯卡是對面的人）` vs `H2（羅許想讓他當晚宴活招牌）`，事前機率 `P(H1) = 0.30`。
  - 左欄 `FinkScalePanel` 視覺化 3 張證據卡（若 `reached20k === false` 加第 4 張 `EV-4`）：
    - `EV-1` 藍廳放水（`LR = 6.00`，傾向 H2）
    - `EV-2` 樓下守衛與昨晚不動保全（`LR = 1.286`，傾向 H2）
    - `EV-3` 名單 23:40 修改、月台事件後 95 分鐘（`LR = 3.167`，傾向 H2）
  - 芬克質疑 `EV-1` 與 `EV-2` 可能不獨立（同屬羅許安排）！玩家可逐一暫時抽離任一張卡測試敏感度。
  - 寫 **R5**：用 Base R 算出完整後驗 **`P(H1) = 0.0172`**（不到五十分之一），且抽掉最強的 `EV-1` 後最壞情境 **`0.0952 < 0.10`** 依然站得住腳！接著點開 `label_src` 欄位執行 `table(val$label_src, val$gv7_n > 0)`，證實 **254/254 筆 P 類標籤 100% 都有 GV-7（循環標籤！）**，而公開確認的 C 類只有 `25/46 = 54.3%`（AUC 僅 `0.823`）。

### 階段 5｜`WS_MAIN` — 幕肆：提奧多來電與 04:00 反下毒決議（B10 / B11｜03:45–04:20）
- **互動 8（B10 病房來電與抽屜便條）**：
  - 提奧多自醫院來電（`portrait_teodor_phone.png`），隔著麻藥與點滴嗶聲提醒艾達：「他跑的時候總是往水邊走。每一次。他說好房間都面海。」並依 `sp2Tie` 問起領帶。
  - 掛斷後玩家於抽屜便條三選一寫下（原字串存入 `ci_ch5_flags.note`）：**`水`** ／ **`水。每一次。`** ／ **`她也看得到`**，摺好收進二十面骰旁邊。
- **互動 9（B11 賴納說「撤」→ 艾達提出反下毒＋R6）**：
  - 賴納下令撤離 39 人、停用 GV-7。艾達反駁：「撤了拍賣照開，買家拿著 113 個名字盯三個月，我們輪調也要三個月。不如用紅隼自己的捷徑，把灰鷗舊紀錄補登給不可能是我們的人！」
  - 賴納看錶：「給我十分鐘，給我一個數字。」
  - 米洛推來船上保全主管 **克羅爾** 的檔案卡（`trips_12m = 3, oneway_ratio = 0.10, pay_corp = 0, lead_days = 20`，原本 `gv7_n = 0`）。
  - 玩家在左欄 `MimicTabletPanel` 拉動克羅爾補登滑桿 `0 → 3`（即時跳出 **`0.006 → 0.321 → 0.611 → 0.839`**），再點開 `[驗證散布圖]` 確認仿製品與原版誤差 `MAE = 0.0003`（「不是仿製品，是影印」）。
  - 寫 **R6**：用 `mimic_coef` 向量算完 `0, 1, 2, 3` 筆分數並畫出跨線柱狀圖（`abline(h = 0.80, lty = 2)`）。
  - 賴納排好桌上四支筆：「去打電話。」艾達叫米洛去找一件燙過的白襯衫。

### 階段 6｜`WS_MAIN` — 幕伍：04:25 最安靜的一通電話（B14）＋`HUB_EPILOGUE`（04:40）＋`SUMMARY`
- **B14 情感高點（刻意收起所有數字介面！）**：
  - 雙欄寬屏僅展示 `il_sp5_06_laundry_window.png`（白鴿洗衣店二樓窗內剪影望向港口三煙囪，對街那台車還在）＋右欄奧斯卡頭像。
  - 艾達首次叫出他的名字「奧斯卡。」樓下烘乾機低鳴停止。
  - 艾達據實以告：`0.978`、藍廳放水、樓下是羅許保他、芬克問了但不到五十分之一、週日要他回去當示範品，再讓紅隼當場認出他們的保全主管。
  - 關鍵三選一：
    - `A`「計畫的機率，明天我給你一個數。」
    - `B`「你可以說不。我等。」
    - `C`「這次你從前門進去。」→ 取得暗語 **R4「前門」**（`hasFrontDoorCode = true`, `rapport + 1`）！
  - 奧斯卡提醒米洛燙襯衫「請不要用蒸氣」，並輕聲說「妳在憋氣。四點四十，去睡，這是服務建議。」
- **章末短畫面**：米洛掛好燙過的白襯衫（也給艾達留了一件）→ 黑幕單音鋼琴標題卡 `捷徑` → 進入 `SUMMARY` 任務摘要卡（奧斯卡評價句大字＋可展開四欄評價＋`[匯出 sp5_session.R]`＋`[繼續下一章：陸・子午線 ▸]`＋`[返回檔案室]`）。

---

## 4. 漸進式 Base R 課程題綱（R1–R6，100% 相容既有 `rmini.ts` 與 Base R 4.3.1）

所有任務皆嚴格使用 `rmini.ts` **現有內建函式**（絕不呼叫 `rmini.ts` 未支援之語法如多變數 `lm(y ~ a + b)`、`for`、`function`、`glm`），且匯出的 `sp5_session.R` 須在 `C:\Program Files\R\R-4.3.1\bin\Rscript.exe` 下以 `options(warn = 2)` 跑完 exit 0、零警告！

| 題號 | 節拍 | 統計主題 | 預載資料物件 | 參考解法核心（Base R） | 預期核心數值 |
|---|---|---|---|---|---|
| **R1** | B02 | 捷徑發現：2×2 交叉表與分組均分 | `val`（600 列 data.frame） | `tab_gv7 <- table(val$label, val$gv7_n > 0); mean_gv7 <- tapply(val$kestrel_score, val$gv7_n > 0, mean)` | 負例 `gv7>0` 為 `0 / 300`；正例 `279 / 300`；均分 `0.0363` vs `0.9557` |
| **R2** | B02 | 消融與排列重要性＋單因子 logit 迴歸 | `val_mid`（584 列 `0.01..0.99`，含 `logit_s`, `gv7_cap`）、`imp`（7 列重要度表） | `fit_gv7 <- lm(logit_s ~ gv7_cap, data = val_mid); summary(fit_gv7); barplot(imp$perm_drop, names.arg = imp$feature, ...)` | `gv7_n` 排列重要度 `0.458`（其餘 `<= 0.009`）；消融 AUC `0.973 -> 0.666`；`lm` 單變數 `R^2 > 0.90` |
| **R3** | B05 | 真實港區人口基率與 PPV | `region_gv7`（119 列：`group` `"ours"`/`"civil"`, `kestrel_score`, `flagged`） | `tab_reg <- table(region_gv7$group, region_gv7$flagged); ppv_reg <- sum(region_gv7$group == "ours" & region_gv7$flagged) / sum(region_gv7$flagged)` | 命中 `113`（我方 `39`＋公務員 `74`）；`PPV = 0.3451`（vs 宣稱誤報 `0%`） |
| **R4** | B07 | 藍廳放水檢定與努兒模型概似比 | `blue_hands`（12 列：`hand`, `p_fair`, `q_noor`, `won`）、`main_hands`（21 列） | `p_naive <- 1 - pbinom(8, 12, 0.5); exp_wins <- sum(blue_hands$p_fair); lr_vec <- ifelse(blue_hands$won == 1, blue_hands$q_noor / blue_hands$p_fair, (1 - blue_hands$q_noor) / (1 - blue_hands$p_fair)); lr_noor <- prod(lr_vec); plot(blue_hands$hand, cumprod(lr_vec), type = "b"); abline(h = 1, lty = 2)` | 天真 `p = 0.0730`；期望勝場 `4.038`；精確尾機率 `0.003718`；`lr_noor = 24.80` |
| **R5** | B09 | 芬克貝氏天平、留一敏感度與循環標籤 | `ev_fink`（3 列：`id`, `p_h1`, `p_h2`）、`val`（含 `label_src`） | `lr_f <- ev_fink$p_h2 / ev_fink$p_h1; odds0 <- 0.30 / 0.70; post_all <- (odds0 / prod(lr_f)) / (1 + odds0 / prod(lr_f)); post_no1 <- (odds0 / prod(lr_f[-1])) / (1 + odds0 / prod(lr_f[-1])); tab_src <- table(val$label_src, val$gv7_n > 0)` | `post_all = 0.0172`；拿掉 EV-1 最壞 `0.0952 < 0.10`；P 類 `254/254` 全有 GV-7、C 類 `25/46` |
| **R6** | B11 | 仿製模型反下毒模擬（克羅爾 0–3 筆） | `mimic_coef`（具名係數向量）、`kroll`（特徵向量） | `base_l <- mimic_coef["intercept"] + mimic_coef["trips_12m"]*3 + mimic_coef["oneway_ratio"]*0.10 + mimic_coef["lead_days"]*20; kroll_scores <- 1 / (1 + exp(-(base_l + c(0, mimic_coef["gv7_1"], mimic_coef["gv7_2"], mimic_coef["gv7_3p"])))); barplot(kroll_scores, names.arg = c("0","1","2","3"), ylim = c(0, 1)); abline(h = 0.80, lty = 2)` | `0.006, 0.321, 0.611, 0.839`（第 3 筆跨過 `0.80` 門檻！） |

---

## 5. Python／R 雙重驗證規格（容差 `< 1e-12`）

1. **`BUILD/stats_py/sp5_model.py`**：
   - 逐字沿用 `sp4_model.py`（V2 GT §4.4）之 `np.random.default_rng(20261121)` 生成 600 列驗證表 `val` 與緊接同亂數流之 3,500 人港區人口 `reg`（40 officer, 80 civil, 3380 traveler），確保與 CH4 驗證表逐列位元組一致！
   - 以輔助種子 `np.random.default_rng(20261123)` 產生 `label_src`（全部 21 筆 `gv7_n==0` 正例 → `C`，另抽 25 筆非第 94 列正例 → `C`，其餘 254 筆 → `P`）及 20 名示範對象（第 94 列固定配 `LIND|OSCAR|1972-06-02` → `cd9d78c4`，其餘 19 名配 V2 誘餌鍵）。
   - 計算並輸出全部驗算指標至 `sp5_py_check.csv`（至少 100 列，涵蓋 V01–V21 全部項目：AUC `0.973`、消融 `0.666`、0.5/0.8 混淆矩陣、C/P 類個別 AUC `0.823` / `1.000`、區域 PPV `0.345`、CRC32 正誤案例、Poisson-binomial DP 精確尾機率 `0.003718`、努兒概似比 `24.80`、主賭廳 `0.484`、貝氏天平 `0.0172` 及留一敏感度 `0.0952/0.0221/0.0526`、EV-4 `0.0146`、仿製 OLS 10 係數與 MAE `0.0003`、線性錯誤仿製 `0.433`、克羅爾 0–3 筆 `0.006/0.321/0.611/0.839`、PARTIAL `n=266` 截斷驗證）並產出 `BUILD/game/public/data/sp5_truth.json` 與供 R 獨立讀取之 `BUILD/stats_r/sp5_val600.csv`、`sp5_region_gv7.csv`。
2. **`BUILD/stats_py/test_sp5_model.py`**：至少 25 項 pytest 單元測試涵蓋所有正常、邊界與失敗案例（含 CRC32 格式錯誤、線性模型錯誤、貝氏翻反錯誤、`PARTIAL n=266` 與 `n=400`）。
3. **`BUILD/stats_r/verify_sp5.R`**：
   - 純 Base R 4.3.1（零外部套件！不用 `digest`），以 `options(warn = 2)` 執行，獨立從 `sp5_val600.csv` 與 `sp5_region_gv7.csv` 重算所有指標（含純 Base R Mann-Whitney AUC、純 Base R OLS `lm()` 10 參數仿製迴歸、純 Base R Poisson-binomial 動態規劃、純 Base R 貝氏敏感度與克羅爾補登分數），產出 `sp5_r_check.csv` 與 `sp5_cross_check.csv`，斷言 `max_abs_diff < 1e-12`！

---

## 6. 美術資產規格（Wave 10，詳見 `ASSET_MANIFEST.json` v1.9）

本章 **0 張新肖像**（艾達、奧斯卡、米洛、賴納、芬克 A23、提奧多病房 A17 全數已在庫），僅需 **6 張 16:9 敘事插畫**（A54–A59）：
1. `A54` `il_sp5_01_laundry_quiet.png`：白鴿洗衣店深夜街景（二樓暖窗剪影、**對街路邊完全空無一車**）
2. `A55` `il_sp5_02_blue_thumb.png`：藍廳牌桌回憶特寫（暖燈下剪影拇指輕壓牌頂，不畫臉）
3. `A56` `il_sp5_03_car_outside.png`：從二樓窗內俯瞰雨中對街深色怠速轎車（雨刷沒開、駕駛座不動剪影）
4. `A57` `il_sp5_04_canal_umbrella.png`：雨夜運河步道遠景（快步大衣剪影與二十公尺後一把打開的深色雨傘）
5. `A58` `il_sp5_05_night_shift.png`：投幣洗衣店樓下側面中景（兩道剪影各坐一台烘乾機前、中間隔一台、地上小火柴盒）
6. `A59` `il_sp5_06_laundry_window.png`：安全屋二樓窗內望向港口三支煙囪與樓下仍在的深色轎車（04:25 最安靜的一通電話）

---

## 7. 交件自檢清單（Window 1 完成後必須逐項確認）
1. `C:\Users\ACER\AppData\Local\Programs\Python\Python311\python.exe -m pytest BUILD/stats_py/test_sp5_model.py` 全過。
2. `C:\Program Files\R\R-4.3.1\bin\Rscript.exe BUILD/stats_r/verify_sp5.R` exit 0、`warn = 2` 零警告、`max_abs_diff < 1e-12`。
3. 獨立跑 `sp5_session.R` 樣本腳本（模擬 R1–R6 匯出結果）於 Base R 4.3.1 `options(warn = 2)` exit 0、零警告。
4. `npx --prefix BUILD\game tsc --noEmit` 0 錯誤（未動任何共用檔！）。
5. 禁用詞掃描 `BUILD/game/src/chapters/ch5/`：`border-l`、`//` UI 標籤、`——`、`—`、`櫃檯`、`行李員`、`霍芬`、`奧斯塔文`、`七樓`、`薇拉`、彩色 Emoji、以及 `habit` 畫面顯示皆為 **0**。
6. 撰寫 `BUILD/game/src/chapters/ch5/INTEGRATION.md`，清楚列出隔日接線所需的 5 行 import 與路由對照。
