# 《信賴區間》（行動代號：子午線）

**Confidence Interval: Operation Meridian**

一部結合 **Base R 實作分析**、**Python／R 雙重數理驗證** 與 **Angular Painterly Espionage Noir** 手繪厚塗美學的諜報統計互動冒險網頁遊戲。  
玩家扮演情報分析官 **艾達・柯倫（Ada Coren）**，坐鎮 2304 室三螢幕分析工作站，透過真實 Base R 語法替前線搭檔 **奧斯卡・林德（Oscar Lind）** 拆穿數據陷阱、計算信賴區間與風險分佈，並逐步揭開豪華賭場郵輪「子午線號」與《紅隼》系統的秘密。

---

## 專案目錄結構

| 路徑 | 說明 |
|---|---|
| [`BUILD/`](BUILD/) | **正式實作根目錄**：Web 遊戲前端（`BUILD/game/`）、Python 真理驗證（`BUILD/stats_py/`）、Base R 4.3.1 獨立重算（`BUILD/stats_r/`）、實作合約與劇本（`BUILD/contracts/`）、製作總看板（[`BUILD/PROJECT_BOARD.md`](BUILD/PROJECT_BOARD.md)） |
| [`references/`](references/) | 美術畫風唯一基準圖（角色設計、海報、2304 室格局）與課程作業規範 |
| [`V2/`](V2/) | 二代完整設計文件與劇本封存參考庫（唯讀） |
| [`archive/V1/`](archive/V1/) | 初代五夜反情報調查版設計文件封存歸檔 |

---

## 章節進度與 Base R 課程題綱

| 章節 | 名稱 | Base R 核心語法與統計主題 | 狀態 |
|---|---|---|---|
| **CH1** | 《換座》 | 向量篩選（`sum` / `mean` / `summary`）、相依 vs 獨立貝氏向量更新、出站風險折線與千次網格 | ✅ 已定稿 |
| **CH2** | 《紅隼名單》 | 資料框探索（`dim` / `range` / `str` / `tapply`）、`sd` / `qt` / `t.test` 95% 信賴區間、對數勝算區間森林圖 | ✅ 已定稿 |
| **CH3** | 《潮線》 | 條件機率與凱利風險控管、`binom.test` / `chisq.test` 檢定、`lm()` 線性迴歸與殘差異常偵測、`cumprod` 累積概似比 | ✅ 已定稿 |
| **CH4** | 《兩位阿爾托博士》 | 零誤報三的法則與樣本數、常態後驗預測區間、基率 PPV 與期望成本、斷訊貝氏診斷、對數常態（`plnorm`）開橋機率、驗證表斷崖檢視 | 🚧 開發中 |
| **CH5** | 《捷徑》 | 循環標籤與置換重要度、消融分析、反情報假說檢定 | ⏳ 規劃中 |
| **CH6** | 《子午線》 | 混合策略與最終全案證據鏈綜合稽核 | ⏳ 規劃中 |

---

## 本機執行與獨立重現驗算

### 1. 啟動 Web 遊戲（Vite + React + TypeScript）
```bash
npm --prefix BUILD/game install
npm --prefix BUILD/game run dev
```

### 2. 執行 Python 數理單元測試
```bash
pytest BUILD/stats_py
```

### 3. 執行 Base R 4.3.1 獨立重算與交叉比對（誤差 `< 1e-12`）
```bash
Rscript BUILD/stats_r/verify_sp1.R
Rscript BUILD/stats_r/verify_sp2.R
Rscript BUILD/stats_r/verify_sp3.R
```

---

## 開發文件入口
- 製作總看板與多 AI 協作邊界：[`BUILD/PROJECT_BOARD.md`](BUILD/PROJECT_BOARD.md)
- 定案憲法與交件前 12 條預檢紅線：[`BUILD/contracts/DESIGN_LOCK.md`](BUILD/contracts/DESIGN_LOCK.md)
- 美術資產清冊：[`BUILD/contracts/ASSET_MANIFEST.json`](BUILD/contracts/ASSET_MANIFEST.json)
