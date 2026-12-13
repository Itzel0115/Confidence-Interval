# 《信賴區間》（行動代號：子午線）

**Confidence Interval: Operation Meridian**

一部結合 **Base R 實作分析**、**Python／R 雙重數理驗證** 與 **Angular Painterly Espionage Noir** 手繪厚塗美學的六章長篇諜報統計互動網頁遊戲。  
玩家扮演情報分析官 **艾達・柯倫（Ada Coren）**，坐鎮 2304 室三螢幕分析工作站，透過真實 Base R 語法替前線搭檔 **奧斯卡・林德（Oscar Lind）** 拆穿數據陷阱、計算信賴區間與風險分佈、執行反下毒與極小化極大混合策略，並揭開豪華賭場郵輪「子午線號」與《紅隼》系統的真相。

- **全六章可玩版定稿**（CH1–CH6＋終章尾聲《燙平的報紙》）
- **69 / 69 張原創厚塗美術資產全亮**（Wave 1–11 全部獨立目視 QA 通過）
- **229 / 229 項 Python 單元測試通過** ＋ **SP1–SP6 全六章 Base R 4.3.1 獨立重算誤差 `< 1e-12`**
- **每章皆可匯出獨立 `.R` 腳本**（`sp1_session.R`～`sp6_session.R`），於純 Base R 4.3.1（`options(warn = 2)`）零警告重跑出圖

---

## 專案目錄結構

| 路徑 | 說明 |
|---|---|
| [`BUILD/`](BUILD/) | **正式實作根目錄**：Web 遊戲前端（`BUILD/game/`）、Python 真理驗證（`BUILD/stats_py/`）、Base R 4.3.1 獨立重算（`BUILD/stats_r/`）、實作合約與劇本（`BUILD/contracts/`）、製作總看板（[`BUILD/PROJECT_BOARD.md`](BUILD/PROJECT_BOARD.md)） |
| [`references/`](references/) | 美術畫風唯一基準圖（角色設計、海報、2304 室格局）與課程作業規範 |
| [`V2/`](V2/) | 二代完整設計文件與劇本封存參考庫（唯讀） |
| [`archive/V1/`](archive/V1/) | 初代五夜反情報調查版設計文件封存歸檔 |

---

## 全六章進度與 Base R 課程題綱

| 章節 | 名稱 | Base R 核心語法與統計主題 | 驗證狀態 |
|---|---|---|---|
| **CH1** | 《換座》 | 向量篩選（`sum` / `mean` / `summary`）、相依 vs 獨立貝氏向量更新、出站風險折線與千次網格 | ✅ 已定稿（雙驗 `< 1e-12`） |
| **CH2** | 《紅隼名單》 | 資料框探索（`dim` / `range` / `str` / `tapply`）、`sd` / `qt` / `t.test` 95% 信賴區間、對數勝算區間森林圖 | ✅ 已定稿（雙驗 `< 1e-12`） |
| **CH3** | 《潮線》 | 條件機率與凱利風險控管、`binom.test` / `chisq.test` 檢定、`lm()` 線性迴歸與殘差異常、`cumprod` 累積概似比 | ✅ 已定稿（雙驗 `< 1e-12`） |
| **CH4** | 《兩位阿爾托博士》 | 零誤報三的法則、常態後驗預測區間、基率 PPV 與期望成本、斷訊貝氏診斷、對數常態（`plnorm`）開橋機率、驗證表斷崖檢視 | ✅ 已定稿（565 列雙驗 `2.487e-14`） |
| **CH5** | 《捷徑》 | 交叉表與消融／排列重要度、港區真實基率 PPV、Poisson-binomial 精確尾機率與概似比、芬克貝氏敏感度與循環標籤、仿製模型反下毒 | ✅ 已定稿（414 列雙驗 `1.412e-13`） |
| **CH6** | 《子午線》<br>（含終章《燙平的報紙》） | 二項跨線與期望傷害、資訊意外度（`log(..., base = 2)`）與清除競速常態近似、硬碟時移對齊與 Ochiai 吻合度、拉普拉斯平滑與貝氏更新、極小化極大混合策略與二十面骰 | ✅ 已定稿（3,776 列雙驗 `1.776e-15`） |

後續里程碑：統一批次英文配音與無線電濾鏡（`T-17`）、課程最終交付封包（`T-18`）。

---

## 本機執行與獨立重現驗算

### 1. 啟動或建置 Web 遊戲（Vite + React + TypeScript）
```bash
npm --prefix BUILD/game install
npm --prefix BUILD/game run dev
# 正式純靜態建置（自動掃描 69 項媒體資產、0 TS 錯誤、0 chunk 警告）
npm --prefix BUILD/game run build
```

### 2. 執行全六章 Python 數理單元測試（229 passed）
```bash
pytest BUILD/stats_py
```

### 3. 執行全六章 Base R 4.3.1 獨立重算與交叉比對（`options(warn = 2)`、誤差 `< 1e-12`）
```bash
Rscript BUILD/stats_r/verify_sp1.R
Rscript BUILD/stats_r/verify_sp2.R
Rscript BUILD/stats_r/verify_sp3.R
Rscript BUILD/stats_r/verify_sp4.R
Rscript BUILD/stats_r/verify_sp5.R
Rscript BUILD/stats_r/verify_sp6.R
```

---

## 開發文件入口
- 製作總看板與多 AI 協作邊界：[`BUILD/PROJECT_BOARD.md`](BUILD/PROJECT_BOARD.md)
- 定案憲法與交件前 12 條預檢紅線：[`BUILD/contracts/DESIGN_LOCK.md`](BUILD/contracts/DESIGN_LOCK.md)
- 美術資產清冊（v1.9，69 張）：[`BUILD/contracts/ASSET_MANIFEST.json`](BUILD/contracts/ASSET_MANIFEST.json)
