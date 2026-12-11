# 《信賴區間》（行動代號：子午線）— 製作總看板（PROJECT BOARD）

> **專案代號**：`CONFIDENCE_INTERVAL_MERIDIAN`  
> **實作根目錄**：`D:\Projects\Statsoft_final\BUILD\`  
> **唯讀參考庫**：`D:\Projects\Statsoft_final\V2\`（封存參考，**嚴禁修改**）、`D:\Projects\Statsoft_final\references\`（畫風與課程規範基準）  
> **目標定稿日**：**2026-12-18**（以高完成度可玩作品＋可重現統計驗證為核心，彈性推進各里程碑）  
> **團隊結構**：一人製作人＋三 AI 角色嚴格分工

---

## 1. 多 AI 協作權責與檔案邊界（Strict Ownership）

為避免多人／多 AI 同時改寫造成衝突，所有檔案權責採**單一擁有者制**：

| 角色 | 工具 | 唯一職責 | 擁有路徑 | 禁止事項 |
|---|---|---|---|---|
| **製作人（人類）** | — | 拍板方向、串接派工、試聽配音、最終交件與口頭簡報 | 全案決策 | — |
| **製作總管 & 獨立 QA 守門員** | **Google Antigravity** | 檢視美術實圖、制定與維護合約、獨立覆核 Python／R 驗算、瀏覽器實測遊戲畫面／動畫／音訊／全分支驗收 | `BUILD/PROJECT_BOARD.md`<br>`BUILD/contracts/*`<br>`BUILD/qa/*` | **不直接搶改** `BUILD/game/`、`BUILD/stats_py/`、`BUILD/stats_r/` 主程式碼 |
| **主程式架構師** | **Claude Code Max** | 唯一程式碼擁有者：Python/R 雙重驗證、`sp1_truth.json`、React/TS/Vite Web 遊戲、單元測試、TTS 批次產音腳本 | `BUILD/game/*`<br>`BUILD/stats_py/*`<br>`BUILD/stats_r/*`<br>`BUILD/tools/*` | 不修改 `V2/` 與 `BUILD/contracts/`；不自行更動已鎖定統計模型 |
| **美術與英文潤飾** | **ChatGPT Plus** | 嚴格依 `ASSET_MANIFEST.json` 與 `references/` 基準圖生成美術資產；潤飾 `ch1_script.json` 電影感英文台詞 | 產出交由製作人放入 `BUILD/game/public/assets/` 與回填 `en_final` | 不更動畫風、不畫武器／霓虹／科幻 HUD、不在圖上加文字 |

---

## 2. 第一階段鎖定範圍（M1–M3 精品保底版）

**範圍鎖定**：**CH1／SP1《月台上的三個人》完整可玩版**
- 完整流程：`冷開場（黑畫面雨聲＋月台廣播）` → `章節卡` → `2304 室 2.5D 辦公室（4 層厚塗視差＋薇拉走路＋點椅子 0.6s 透視縮放）` → `三欄工作站開機` → `首度接通（7 號車準點建立權威）` → `月台貝氏買情報（E1–E4、相依細線、千次圖示網格、U5 現場時鐘）` → `下手 6A 正確線／6B 40 秒真即時補救線` → `簡化出站反跟監（Beat 7 判讀與選路＋地圖溶接＋Beat 8A 拱廊／8B 海關路跳電車）` → `咖啡館撬籌碼牌揭露` → `標題卡（信賴區間）` → `辦公室收尾（賴納來電＋外套彩蛋）` → `Phase H 單張任務摘要卡（U9）`。
- **擴充門檻（M4）**：必須等 **M3 全部 QA 驗收通過**後，再視剩餘時間評估是否擴充 **SP3 迷你藍廳**。

---

## 3. 前期審查必修正清單（已寫入實作合約）

以下 6 項取自 `V2/GAME_FEASIBILITY_AUDIT.md`，已於合約層強制修正（不回改 `V2/` 舊檔）：

| # | 審查問題 | 合約修正方案 | 落實檔案 | 狀態 |
|---|---|---|---|---|
| F1 | SP1 6B 補救表與 V11 殘留舊獨立模型數值 | 全面鎖定 S-01 相依聯合表：`E1+E2+E3` 排除 C 為 **`A 0.042 / B 0.958`**；四卡全買為 **`0.001 / 0.913 / 0.085`**；事前期望命中率 `E2+E3 (0.786) < E4 (0.842)` | `BUILD_SPEC.md` §2 | ✅ 合約已鎖定 |
| F2 | E2/E3 隱藏相依造成盲測扣分陷阱 | 在可請求情報卡預設說明直接提示 E2（閘口）與 E3（鞋子）皆在篩選「是否為賭場員工」，免開 Tab 即可理性判斷 | `BUILD_SPEC.md` §3.2 | ✅ 合約已鎖定 |
| F3 | Beat 8 四選一強制彈回機械拖曳 | Beat 7 改為俐落分類判讀鈕（重複目擊 vs 單次可疑）；Beat 8 改為事件更新卡點擊套用＋選路／緊急指令 | `BUILD_SPEC.md` §3.4 | ✅ 合約已鎖定 |
| F4 | 6B 40 秒補救最後 10 秒塞入 20 秒動作 | 重算時間帳：車門口丟籌碼 `6s`（剩 `<12s` 停用）、下手 `6s`；倒數剩 `10s` 自動收尾＝快速補探 `4s`＋下手 `6s`＝精準 `10s` | `BUILD_SPEC.md` §3.3 | ✅ 合約已鎖定 |
| F5 | 行動報告過於像評分表 | 採用 Phase H 單張任務摘要卡：大字奧斯卡一句話＋事前期望命中率對照條（＋條件式運氣條），四欄字母收進 `[展開完整評價]` | `BUILD_SPEC.md` §3.5 | ✅ 合約已鎖定 |
| F6 | UCI Bike Sharing 單車換算未查證且牽強 | 放棄單車換算；改以誠實合成規則資料＋公開可重現之 **Python／R 雙重驗證腳本＋交叉比對 CSV** 作為統計與課程重現核心 | `BUILD_SPEC.md` §2 | ✅ 合約已鎖定 |

---

## 4. 里程碑規劃與 QA 驗收關卡（M0–M3）

### M0｜合約與製作骨架定錨（Owner: Antigravity）
- [x] 實地檢視 `references/` 全部圖檔（`角色設計.png`、`海報.png`、`場景.png`）、`ART_PROJECT_INSTRUCTIONS.md.txt` 與課程指引 PDF
- [x] 獨立數值驗算 SP1 全部後驗、6B 排除表、事前期望命中率與出站概似比序列
- [x] 建立 `BUILD/PROJECT_BOARD.md`
- [x] 建立 `BUILD/contracts/BUILD_SPEC.md`
- [x] 建立 `BUILD/contracts/ASSET_MANIFEST.json`（10 張核心資產規格＋Prompt 模板）
- [x] 建立 `BUILD/contracts/ch1_script.json`（精煉全分支約 100 句，含雙語草稿與演出欄位）

### M1｜數理真理層＋可玩佔位原型＋TTS 試聽（Owner: Claude Code Max / 製作人）
- [ ] **環境確認**：確認本機 Python 3.x 與 R (`Rscript`) 安裝路徑（註：沙盒探測顯示系統目前僅有 `node.exe`，尚未偵測到本機 Python／R，需在開工前確認或安裝）
- [ ] **`BUILD/stats_py/`**：以 `fractions.Fraction` 實作 SP1 完整求解器、事前命中率枚舉器、出站更新器與 `V1–V16` 單元測試，產出 `sp1_truth.json` 與 `sp1_py_check.csv`
- [ ] **`BUILD/stats_r/`**：以 R 獨立重算相同表格，產出 `sp1_r_check.csv` 與 `sp1_cross_check.csv`（最大誤差 `< 1e-12`），附 `sessionInfo()` 與環境重現說明
- [ ] **`BUILD/game/`（佔位可玩版）**：Vite + React + TS + Tailwind + Framer Motion 骨架，完整串通 CH1 全部狀態機與分支（圖片先以帶標註之色塊／SVG 佔位，音訊無檔時自動走計時字幕）
- [ ] **`BUILD/tools/tts_batch.py`**：串接 Google AI Studio Gemini TTS（`edge-tts` 備援），先產出 3 句試聽檔供製作人定音色
- [ ] **【QA Gate M1 — Antigravity 獨立驗收】**
  - 覆核 `sp1_truth.json`、`sp1_cross_check.csv` 與單元測試全綠
  - 啟動本機 dev server，透過瀏覽器實測 4 條必測路徑：① 參考局 `E4→E2→B→拱廊` ② 陷阱補救局 `E2→E3→C→6B 40s 補救→海關路` ③ 逾時自動接管局 ④ 逆證據運氣局 `E1→B`

### M2｜高美術整合＋2.5D 辦公室＋英文配音＆無線電音效（Owner: ChatGPT Plus + Claude Code Max）
- [ ] **美術產出（ChatGPT Plus）**：依 `ASSET_MANIFEST.json` 產出 10 張圖檔（3 張辦公室與精靈＋3 張奧斯卡表情頭像＋4 張前線插畫格），由 Antigravity 逐張檢核畫風一致性
- [ ] **2.5D 辦公室實裝（Claude Code Max）**：4 層視差（雨夜城市＋Canvas 雨絲 → 乾淨 2304 室 → 透視地板＋薇拉 6 格走路精靈 → 前景暖燈遮罩），點椅子 `0.6s` 透視縮放切入三欄工作站
- [ ] **英文台詞潤飾與全量配音**：ChatGPT Plus 潤飾 `ch1_script.json` 全部 `en_final` → 執行 `tts_batch.py` 產出全部 VO 音檔 → 前端啟用 Web Audio API 無線電濾鏡（Bandpass `300–3200Hz`＋底噪）＋CC0 雨聲與籌碼落地等核心音效
- [ ] **動態漫畫演出**：Framer Motion 斜切分格、緩推鏡頭、Beat 7 地圖溶接成街道過場、籌碼落地留白節拍
- [ ] **【QA Gate M2 — Antigravity 獨立驗收】**
  - 瀏覽器逐幕截圖檢查 1280×720 與 1920×1080 排版零跑版、中文字幕可讀性、無障礙時間模式、音訊濾鏡與靜音控制

### M3｜精品打磨與課程交付封包（Owner: 全員協作）
- [ ] 純靜態建置驗證（`npm run build` 輸出至靜態目錄，相對路徑載入零 404）
- [ ] 課程必交文件對齊（對應 `115-1_StatSoft_FinalProject_Guidelines_v1.1.pdf`）：
  - `README.md`（含 Python/R/Web 獨立重跑指令與容差說明）
  - 可重用 `SKILL.md`＋2 組輸入實測紀錄（含 1 個邊界／異常案例，例如「SP1 數值與腳本一致性自動稽核技能」）
  - AI 協作揭露表、除錯紀錄（含本次審查抓出的 6B `0.004→0.042` 真實除錯案例！）、資料字典與素材授權清單（含 CC0 音效與 AI 生成揭露）
  - 成果展示 `index.htm` 整合入口、報告／PPT／5–7 分鐘展示影片錄製素材
- [ ] **【QA Gate M3 — Antigravity 最終放行】**
  - 乾淨環境獨立重跑 Python／R／Web build 與全分支回歸測試，簽核交付或開啟 **M4（SP3 迷你藍廳）**

---

## 5. 即時看板（Current Sprint Status）

| 任務 ID | 項目 | 負責人 | 狀態 | 備註 |
|---|---|---|---|---|
| `T-00` | 視覺基準檢核與 4 份合約定錨 | Antigravity | ✅ Done | 2026-12-10 完成 |
| `T-01` | Python/R 雙重驗證＋`sp1_truth.json` | Claude Code Max | ✅ Done (M1) | 71 pytest 全過、107 列 R 比對 `5.55e-16`；M1.5 新增 `tram_log` 迴歸驗證 |
| `T-02` | Web 遊戲 M1 佔位版全流程骨架 | Claude Code Max | ✅ Done (M1) | 四路徑通過；M1.5 升級為 R 語言分析終端＋去代號化＋手動推進 |
| `T-03` | Gemini TTS 試聽腳本＋3 句英文試聽 | Claude Code Max + 製作人 | ⏳ Ready | `ch1_script v3.0` 107 句英文已全數鎖定，M1.6 後即可開跑 |
| `T-04` | 第一波美術生圖（A01–A05） | ChatGPT Plus | ✅ Done | 5/5 全數通過（A05 v2 已覆蓋入庫） |
| `T-05` | `ch1_script.json` 英文電影感台詞潤飾（v1–v3.0） | ChatGPT Plus | ✅ Done | **v3.0 全部 107/107 句 `en_final` 驗收通過並已寫入合約** |
| `T-05b` | 第二波美術生圖（A05v2＋A06–A10） | ChatGPT Plus | ✅ Done | **CH1 全部 10/10 美術資產 QA 全數高分通過並已入庫！** |
| `T-06` | M1 獨立瀏覽器 QA 驗收 | Antigravity | ✅ Done | 已抓出代號裸露、自動跳句與 720p 右欄重疊，收斂為 M1.5 升級 |
| `T-07` | **M1.5 升級：Base R 三連擊終端＋初步 UX 改造** | Claude Code Max | ✅ Done | 83 pytest、129 列 R 比對、匯出腳本皆過；三職能 QA 轉入 M1.6 電影感與深度拋光 |
| `T-08` | **M1.6 精品拋光：電影感劇本 v3.0＋去 Claude 橘＋全螢幕 2.5D＋R1–R3 深化＋5 Bug 修復** | Claude Code Max | ✅ Done | 83 pytest、129 列 R 比對、實機 0 console errors；三職能實機審查收斂為 M1.7 |
| `T-09` | 海報螢幕局部改 R 語法（`key_art_poster.png`）＋2 張動態漫畫高槓桿圖層（`A11` / `A12`） | ChatGPT Plus | ✅ Done | **Wave 3 全部 3/3 滿分通過並已入庫！**（海報已改純 Base R、空椅序幕＋透明奧斯卡大衣皆 10/10） |
| `T-10` | **M1.7 電影動態漫畫＋零捲動親民 R＋解放左欄＋出站方案 1** | Claude Code Max | ✅ Done | 已完成本機 Git 還原點 commit `311587d` |
| `T-11` | **M1.8 UI/UX 視覺精修（Antigravity 直接操刀）** | Antigravity | ✅ Built (待瀏覽器實機最終試玩) | 移海報遮罩、辦公室雨絲置於透明窗後不淋螢幕、全螢幕正中平衡字幕、右欄戰術通訊台、R 換段自動清空、6B 零負高度錯誤、海關路石板街溶接、「交貨人／三折報紙暗號」自然語境；`tsc + vite build` 零錯誤通過 |
| `T-12` | **M2 英文配音（Gemini TTS 107 句）＋無線電濾鏡驗收** | Claude Code Max + 製作人 | ⏳ Ready | M1.8 試玩滿意後即刻開跑 3 句試聽與批次產音 |
