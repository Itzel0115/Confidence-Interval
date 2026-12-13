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
| **製作總管 & 獨立 QA 守門員** | **Google Antigravity** | 檢視美術實圖、制定與維護合約、獨立覆核 Python／R 驗算、瀏覽器實測驗收；自 M1.8 起經製作人授權直接負責前端 UI/UX 視覺精修與乾淨收口 | `BUILD/PROJECT_BOARD.md`<br>`BUILD/contracts/*`<br>`BUILD/qa/*`<br>（M1.8+ 前端 UI 精修） | 不修改 `V2/` 封存庫；不自行更動已鎖定統計模型 |
| **主程式架構師** | **Claude Code Max** | 唯一程式碼擁有者：Python/R 雙重驗證、`sp1_truth.json`、React/TS/Vite Web 遊戲、單元測試、TTS 批次產音腳本 | `BUILD/game/*`<br>`BUILD/stats_py/*`<br>`BUILD/stats_r/*`<br>`BUILD/tools/*` | 不修改 `V2/` 與 `BUILD/contracts/`；不自行更動已鎖定統計模型 |
| **美術與英文潤飾** | **ChatGPT Plus** | 嚴格依 `ASSET_MANIFEST.json` 與 `references/` 基準圖生成美術資產；潤飾 `ch1_script.json` 電影感英文台詞 | 產出交由製作人放入 `BUILD/game/public/assets/` 與回填 `en_final` | 不更動畫風、不畫武器／霓虹／科幻 HUD、不在圖上加文字 |

---

## 2. 調整後開發路線（2026-12-12 拍板：CH1–CH6 六章全作完，最後統一配音）

為避免劇本與玩法微調導致配音重複返工，並完成完整六章諜報統計長篇體驗，開發順序正式鎖定為：
1. **共用外殼重構（架構準備）**（✅ 已完成）：將 CH1 已定案之 C2 類比諜報工作站抽離為共用 `WorkstationShell`（CH3 起新增無 R 時收起中欄 `76fr 24fr` 雙欄電影寬屏）。
2. **CH1《換座》／SP1**（✅ 已定稿收口）：向量篩選 `sum/mean/summary`＋相依貝氏向量更新＋出站風險折線＋千次網格＋收尾辦公室深化。
3. **CH2《紅隼名單》／SP2《樣本與校準》**（✅ 已定稿收口）：`dim/range/str` 探索、偽陽性率與 3,500 點即時試算、`sd/qt/t.test` 95% 信賴區間（扣題片名）、奧斯卡 40 筆校準紀錄與 2×2 對數勝算信賴區間森林圖。
4. **CH3《潮線》／SP3《潮線賭桌》**（✅ 已定稿收口）：主賭廳 24 手條件機率＋凱利資金管理、藍廳 12 回合 `binom.test`／`chisq.test`＋精確尾機率、`lm()` 迴歸殘差異常與努兒模型概似比 `24.80`；Wave 8 全 10 張＋A24 銀鬚羅許連戲升級（43/43 實圖全亮）；極簡高質感雙欄電影寬屏＋懸停點亮牌格。
5. **CH4《兩位阿爾托博士》→ CH5《捷徑》→ CH6《子午線》（含終章《燙平的報紙》）**（✅ 全六章可玩版已完成並通過獨立 QA）：全六章對齊 `V2/` 原始設計與跨章旗標，**69/69 張實圖全亮**、**229 項 Python pytest 全過**、**CH1–CH6 Base R 4.3.1 雙驗 `< 1e-12`**、全部章節匯出 `.R` 腳本實跑 Base R 4.3.1 `options(warn = 2)` 零警告。
6. **統一批次英文配音（移至最後，全六章定稿後）**：待 CH1–CH6 全部劇本與演出定稿後，一次執行 `tts_batch.py`（Gemini TTS）產齊全六章英文 VO＋驗收 Web Audio 無線電濾鏡與 CC0 雨聲，徹底零返工。
7. **課程最終交付封包**：Python／R 全章節重現驗算、`Gxx/` 交付包（`index.htm`、`SKILL.md`、AI 揭露與除錯紀錄、報告／PPT／影片）與 `final-v1.0` Release。

> **唯一不可退讓原則**：所有後續開發強制遵守 [DESIGN_LOCK.md](contracts/DESIGN_LOCK.md) 的 7 大定案與 **交件前 12 條 AI 強制自檢紅線**，自檢全過才請製作人試玩。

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

### M1｜數理真理層＋可玩原型＋Base R 互動終端（Owner: Claude Code Max / Antigravity）
- [x] **環境確認**：Python 3.11.5、R 4.3.1（`C:\Program Files\R\R-4.3.1\bin\Rscript.exe`）、Node v24.13.1 皆已驗證就緒
- [x] **`BUILD/stats_py/`**：以 `fractions.Fraction` 實作 SP1 完整求解器、事前命中率枚舉器、出站更新器、`tram_log` 90 天誤點資料與 83 項單元測試，產出 `sp1_truth.json` 與 `sp1_py_check.csv`
- [x] **`BUILD/stats_r/`**：以 R 獨立重算 129 列相同表格，產出 `sp1_r_check.csv` 與 `sp1_cross_check.csv`（最大誤差 `5.551e-16 < 1e-12`），附 `sessionInfo()` 與環境重現說明
- [x] **`BUILD/game/`（CH1 精品可玩版）**：Vite + React + TS + Tailwind + Framer Motion，完整串通 CH1 全部狀態機、Base R 互動終端（積木／挖空／自由三模式＋匯出 `sp1_session.R` 實跑 R 4.3.1 過關）、C2 類比情報桌 UI 與 74px 獨立寬銀幕字幕帶
- [x] **`BUILD/tools/tts_batch.py`**：已建立 Gemini TTS 批次產音工具（`edge-tts` 備援，`--dry-run` 驗證通過）
- [x] **【QA Gate M1–M1.8 — Antigravity 驗收通過】**

### M2｜高美術整合＋2.5D 辦公室＋英文配音＆無線電音效（Owner: ChatGPT Plus + Claude Code Max + Antigravity）
- [x] **美術產出（ChatGPT Plus）**：14 張美術資產全數入庫（A01–A14，含 16:9 艾達標題畫、Base R 海報、空椅序幕與奧斯卡大衣前景層）
- [x] **2.5D 辦公室實裝**：4 層視差（雨夜城市 → 拱窗後方 Canvas 雨絲不淋螢幕 → 乾淨 2304 室 → 透視地板＋艾達 4 格走路精靈＋互動熱點），點椅子 `0.6s` 透視縮放切入工作站；收尾實裝賴納來電互動、米洛三話題閒聊、可讀紙本 `DOC-02`/`DOC-03` 與咖啡機細節
- [x] **動態漫畫演出**：4 格序幕漫畫＋5 個關鍵決定全螢幕動態漫畫展開／縮回＋地圖溶接＋出站雙鏡頭判讀
- [ ] **英文配音批次產製與音訊驗收**：依 `ch1_script.json v3.1`（113 句 `en_final`）以 Gemini TTS 產出 3 句試聽定音色 → 批次產出全部 VO 音檔 → 驗收 Web Audio 無線電濾鏡（Bandpass `300–3200Hz`＋底噪）＋CC0 雨聲／環境音效
- [ ] **【QA Gate M2 — Antigravity 音訊與全分支驗收】**
  - 瀏覽器逐幕驗證 1280×720 與 1920×1080 音訊同步、靜音／音量滑桿、無障礙時間模式與中英字幕切換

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
| `T-11` | **M1.8 UI/UX 視覺精修：C2 類比情報桌＋16:9 艾達首頁＋木刻 LOGO＋全寬奧斯卡頭像** | Antigravity | ✅ Done | 零 AI 直線、74px 獨立電影字幕帶、牛皮紙六章檔案室、主角定名「艾達 Ada Coren」 |
| `T-11b` | **CH1 收口：6 項 V2 人性化劇本＆收尾室深度＋千次網格切換＋死碼清除＋推上 GitHub** | Antigravity | ✅ Done | `ch1_script.json v3.1`（113 句）、收尾來電／米洛閒聊／紙本檔案、Vite 分包、GitHub `main` |
| `T-11c` | **建立 `DESIGN_LOCK.md`（7 大定案＋12 條交件前強制自檢紅線）並重排路線為 CH1–CH3→配音** | Antigravity | ✅ Done | 徹底消除未來重複微調與視覺／口吻回退 |
| `T-12a` | **共用外殼重構（`WorkstationShell`）＋ CH2 合約定錨（`SP2_BUILD_SPEC`、`ch2_script`、`ASSET_MANIFEST v1.3` A15–A22）＋ SP2 Python/R 雙驗** | Antigravity | ✅ Done | 賴納定為 62 歲；`WorkstationShell` 零退化建置過關；SP2 120 列雙驗 `4.547e-13`、7 pytest 全過 |
| `T-12b` | **CH2《行李員》完整正式第一章節前端實作（2.5D 辦公室↔工作站兩進兩出＋6 階漸進式 Base R＋`rmini.ts` 擴充）** | Claude Code Max | ✅ Done | Commit `9280791`；v2.4 劇本同步、8 張實圖全亮、雙線 `sp2_session.R` 實跑 R 4.3.1 exit 0 |
| `T-12c` | **CH2 電影級美術產製（A15–A22 共 8 張）** | ChatGPT Plus | ✅ Done | **Wave 5 全部 8/8 滿分 QA 通過並已入庫！**（`media_manifest.json` 22 檔全數就緒） |
| `T-12d` | **【QA Gate CH2】獨立 12 條預檢紅線全檢** | Antigravity | ✅ Done | 90 pytest 全過、SP1/SP2 Base R 4.3.1 雙驗過關、0 AI 視覺紅線、0 TS/chunk 警告、`ch2_script.json v2.4` 逐位元組一致 |
| `T-12e` | **CH2《行李員》雙 AI 實機交叉審查精修＋Wave 6 視覺補完（A23–A26）** | Antigravity（合約／UI／QA）＋ Claude Code Max（程式）＋ ChatGPT Plus（美術） | ✅ Done | `ch2_script.json v2.5`（107 句）、`ch1_script.json v3.2` 專名統一、`ASSET_MANIFEST v1.4`（26 張實圖全亮）、P0 全部 10 項實機修畢、0 TS/chunk 警告、0 `border-l`、Base R 4.3.1 雙線過關 |
| `T-12f` | **CH1–CH2 全面人話台詞＆稱呼統一精修（`ch1 v4.0`＋`ch2 v3.1`＋第二章更名《紅隼名單》）** | Antigravity（合約／劇本／UI 精修） | ✅ Done | 全 220 句零破折號、去「櫃檯／行李員／霍芬／奧斯塔文／七樓／12-13 頁／算帳」與海倫娜突兀串場、賴納去審問腔、提奧多麻藥未退搞笑升級＋UI 文案全同步、`DESIGN_LOCK` 鎖定台詞鐵律 |
| `T-12g` | **實玩體驗大升級（2304 室 NPC＋逆轉裁判半身大立繪舞台＋機密紙本重做＋核對頁比例條＋R6 單森林圖分頁＋Wave 7 美術 A27–A33）** | Claude Code Max＋ChatGPT Plus＋Antigravity | ✅ Done | 33 張實圖全亮（含賴納坐姿／米洛站姿 NPC 與 5 張去背半身多表情立繪）、解題中欄保持寬敞、R6 去重複圖、兩頁紙本實體印刷工藝 |
| `T-12h` | **正宗 RStudio 終端三拍節奏改造＋實玩精修（CH1/CH2 統一、賴納坐進桌後、米洛同視角重繪、CH2 滑行 Bug 根治）** | Claude Code Max＋ChatGPT Plus＋Antigravity | ✅ Done | CH1/CH2 全面同步（RStudio 上寫下看＋靜默 setup＋三拍暫停、CH1 補米洛＋雙側立繪舞台＋R1 留寬、賴納桌緣遮擋裁切、米洛 20–25° 7.5 頭身重繪、CH2 行走 RAF `acc` 重置滑行 Bug 根治＋落點光暈）；`npm run build` 33 檔 0 錯誤 0 警告、紅線 0 命中 |
| `T-13a` | **CH3《潮線》合約定錨（`SP3_BUILD_SPEC.md`、`ch3_script.json v1.0`、`ASSET_MANIFEST v1.6` Wave 8 A34–A43）＋R 4.3.1 零警告驗證** | Antigravity | ✅ Done | 對齊 V2 SP3 雙固定牌盒（22773／116281）、零破折號零禁用詞劇本、漸進式 6 階 Base R（條件機率／凱利／`binom.test`／`chisq.test`＋精確尾機率／`lm()` 迴歸殘差異常／努兒模型 `LR = 24.80`） |
| `T-13b` | **CH3《潮線》Python/R 雙重驗證（`sp3_model.py`、`verify_sp3.R`、`sp3_truth.json`）＋前端實作（`chapters/ch3/`＋`rmini.ts` `lm/binom.test/chisq.test`）** | Claude Code Max | ✅ Done | 108/109 pytest（1 項 numpy 條件跳過）、`verify_sp3.R` 404 列 `max_abs_diff = 1.066e-14`、6 階 Base R＋雙固定牌盒＋深夜 2304 室收尾全通 |
| `T-13c` | **CH3 Wave 8 美術資產產製（A34–A43 共 10 張＋A24 羅許連戲升級）** | ChatGPT Plus＋Antigravity QA | ✅ Done | **Wave 8 全數 10/10 滿分 QA 通過並入庫（同步升級 A24 檔案照連戲）！** 3 肖像（范德堡／羅許銀鬚貴族船東／努兒，全體統一 30° 朝左 3/4 姿勢與右後側琥珀光）＋7 插畫（五號桌見習生／八上九錨鑰／羅許藍廳門紅藍雙領帶去手杖／藍廳對潮／立轉籌碼／夜甲板）；`media_manifest.json` 全 43 檔全數就緒 |
| `T-13d` | **【QA Gate CH3】獨立 12 條預檢紅線全檢與實機驗收＋電影感寬屏 UX 大改造** | Antigravity | ✅ Done | 雙線實機跑通 0 console error 0 404、兩份實機 `sp3_session.R` 過 R 4.3.1 `warn=2` 零警告；`ch3_script.json v1.2`（去硬編碼數字＋奧斯卡口語講清潮線規則）；**無 R 任務時中欄收起（`76fr 24fr`）展開 16:9 完整實景＋剩餘牌格雙欄電影舞台**、R1–R6 自動滑出三欄 RStudio；補齊主賭廳三秒桌卡、H1–H2 慢速示範牌、左退右漲分區、`贏 X 倍` 零歧義賠付、每押 100 期望值、開牌翻譯帶與藍廳作戰備忘卡；`vite.config.ts` 拆出 `ch3` chunk 零警告建置過關 |
| `T-14a` | **CH4《兩位阿爾托博士》合約定錨（`SP4_BUILD_SPEC.md`、`ch4_script.json v1.0`、`ASSET_MANIFEST v1.7` Wave 9 A44–A53）** | Antigravity | ✅ Done | 對齊 V2 SP4A＋SP4B Phase H 規則與 `ci_ch3_flags`，零破折號零禁用詞全分支劇本、6 階漸進式 Base R（三的法則／夜車後驗預測／基率 PPV 與期望成本／斷訊貝氏／對數常態開橋／600 列斷崖初探）＋寬屏雙欄／RStudio 三欄自動切換規格 |
| `T-14b` | **CH4《兩位阿爾托博士》Python/R 雙重驗證（`sp4_model.py`、`verify_sp4.R`、`sp4_truth.json`）＋前端實作（`chapters/ch4/`＋`rmini.ts` 5 函式）** | Claude Code Max | ✅ Done | 152 pytest 全過、`verify_sp4.R` 565 列 `max_abs_diff = 2.487e-14 < 1e-12`（Base R 4.3.1 零警告）、`entries.ts` 解循環分包、`ch4` chunk 獨立打包零警告 |
| `T-14c` | **CH4 Wave 9 美術資產產製（A44–A53 共 10 張：3 肖像＋7 插畫）** | ChatGPT Plus＋Antigravity QA | ✅ Done | **Wave 9 全數 10/10 滿分 QA 通過並入庫！** 3 肖像（薩賓娜／達斯克／佩爾）與 Wave 8 像素級統一；A47（v2）、A49／A52／A53（新開基準對話框最終版）全數達標「零黑線霧面厚塗＋高張力廣角構圖」黃金中間值，A49 連戲 A18 三煙囪、A53 圓鐘精準 22:40；全站 **53/53 實圖全亮就緒** |
| `T-14d` | **【QA Gate CH4】獨立 12 條預檢紅線全檢與實機驗收＋前端 1280×720 精修** | Antigravity | ✅ Done | 獨立重跑 152 pytest＋Base R 4.3.1 `verify_sp4.R`＋實機匯出 `sp4_session.R`（`options(warn=2)` exit 0 產出 6 張 PNG）；1280×720 實機跑通七階段 0 console error 0 404、`habit` 零洩露、0 AI 視覺紅線／0 禁用詞；順手精修右欄拼句窗緊湊化（雙對手橫排收高）、B4 遙測條改 flex 零遮擋剖面圖、並讓佩爾與范德堡肖像於說明會即時亮起 |
| `T-15a` | **CH5《捷徑》合約定錨（`SP5_BUILD_SPEC.md`、`ch5_script.json v1.0`、`ASSET_MANIFEST v1.9` Wave 10 A54–A59）** | Antigravity | ✅ Done | 對齊 V2 SP5 Phase H 與 `ci_ch4_flags`（奧斯卡 54 歲 `LIND\|OSCAR\|1972-06-02` → `cd9d78c4`，零 `habit` 洩露、零破折號零禁用詞）、6 階漸進 Base R 全數相容既有 `rmini.ts`、自包含 `<Ch5Chapter />` 零衝突架構 |
| `T-15b` | **CH5《捷徑》Python/R 雙重驗證（`sp5_model.py`、`verify_sp5.R`、`sp5_truth.json`）＋自包含前端實作（`chapters/ch5/`）** | Claude Code Max (Window 1) | ✅ Done | 自包含零衝突交付；`verify_sp5.R` 414 列 `max_abs_diff = 1.412e-13 < 1e-12`（Base R 4.3.1 `warn=2` 零警告）、`tsc` 0 錯誤 |
| `T-15c` | **CH5 Wave 10 美術資產產製（A54–A59 共 6 張 16:9 插畫，0 新肖像）** | ChatGPT Plus (Window 3)＋Antigravity QA | ✅ Done | **Wave 10 全數 6/6 滿分 QA 通過並入庫！** A54 零車輛、A59 連戲 A18 三煙囪、零黑線零文字零過霧 |
| `T-15d` | **【QA Gate CH5】接線整合＋獨立 12 條預檢紅線全檢與實機驗收** | Antigravity | ✅ Done | 7 檔精簡外殼接線＋`ch5` 獨立 chunk＋字幕阿拉伯數字統一；1280×720 全幕（B02–B14、R1–R6、Summary、CH5→CH6 銜接）實機跑通 0 404／0 破圖／0 `habit` 洩露／0 紅線；實機匯出 `sp5_session.R`（7 段）跑 Base R 4.3.1 `warn=2` exit 0 產 6 張 PNG |
| `T-16a` | **CH6《子午線》合約定錨（`SP6_BUILD_SPEC.md`、`ch6_script.json v1.0`、`ASSET_MANIFEST v1.9` Wave 11 A60–A69）** | Antigravity | ✅ Done | 涵蓋 6A–6E 五大高潮＋融合 V2 CH7 終章《燙平的報紙》、全六章旗標收束、6 階漸進 Base R 全數相容既有 `rmini.ts`、自包含 `<Ch6Chapter />` 零衝突架構 |
| `T-16b` | **CH6《子午線》Python/R 雙重驗證（`sp6_model.py`、`verify_sp6.R`、`sp6_truth.json`）＋自包含前端實作（`chapters/ch6/`）** | Claude Code Max (Window 2) | ✅ Done | 自包含零衝突交付；`verify_sp6.R` 3,776 列 `max_abs_diff = 1.776e-15 < 1e-12`（Base R 4.3.1 `warn=2` 零警告）、全套 229 pytest 全過 |
| `T-16c` | **CH6 Wave 11 美術資產產製（A60–A69 共 10 張：2 新肖像塞爾溫／克羅爾＋8 插畫）** | ChatGPT Plus (Window 4)＋Antigravity QA | ✅ Done | **Wave 11 全數 10/10 滿分 QA 通過並入庫！** 塞爾溫／克羅爾像素級對齊 30° 朝左基準、A62/A68 三煙囪連戲、A66 低調工業六槽零霓虹、A69 燙平報紙與二十面骰零字碼；全站 **69/69 實圖全亮就緒** |
| `T-16d` | **【QA Gate CH6】接線整合＋全六章回歸驗收與封版** | Antigravity | ✅ Done | `SELWYN/KROLL`＋`ch6` 獨立 chunk＋`CH6_015_VDB` 三方對齊 `0.905` 與阿拉伯數字字幕同步；`npm run build` 0 TS 錯誤／0 chunk 警告／69 media files 全亮；1280×720 全幕（6A–6E、R1–R6、終章、總結算 7 分頁）＋CH1–CH4 冒煙回歸全通；實機匯出 `sp6_session.R`（6 段）跑 Base R 4.3.1 `warn=2` exit 0 產 6 張 PNG |
| `T-17` | **統一批次英文配音（CH1–CH6 全量 Gemini TTS）＋無線電濾鏡＆雨聲驗收** | 製作人 + 主協作 | ⏳ Deferred (after CH6) | 已移至六章全數定稿後一次產齊，零返工 |
| `T-18` | **課程最終交付封包（`Gxx/` 報告／PPT／影片／`SKILL.md`／`repro/`／`final-v1.0`）** | 製作人 + 主協作 | ⏳ Pending | 目標 **2026-12-18 23:59**（忽略中間里程碑） |
