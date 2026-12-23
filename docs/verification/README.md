# 六章統計與遊戲驗證

[遊戲首頁](../../README.md)　·　[逐章公式與程式](../statistics/README.md)　·　[遊戲檢查](game-checks.txt)　·　[模擬驗證](simulations.md)　·　[驗算摘要](statistics.txt)　·　[資料指紋](data.sha256)

目前版本是 v1.1.0，遊戲建置自 `{{FINAL_COMMIT}}`。遊戲檢查 {{CHECK_COUNT}} 項、Python 單元測試 255 項、R 與 Python 比對 5,454 列全部通過。

## 建立環境

驗證機使用 Windows 11 x64、Node.js 24.13.1、Python 3.11.5、R 4.3.1。以下由解壓後的專案根目錄執行，Windows PowerShell 範例：

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r BUILD/stats_py/requirements.txt
.\.venv\Scripts\python.exe verify.py
.\.venv\Scripts\python.exe verify.py --regenerate
```

第一個指令模式以既有 CSV 和單元測試檢查。第二個模式在暫存副本依序執行 generate_truth.py、generate_sp2_truth.py、sp3_model.py 至 sp6_model.py，接著跑 pytest 和六支 R 驗算程式。完整重算本機約 48 秒，機器速度會影響耗時。各章內建檢查若失敗，程序會以非零狀態結束。

Linux 的指令如下。先設 UTF-8 語系。終端若是 `LC_ALL=C`，R 讀不了中文 CSV，`verify.py` 會停在第二章。

```sh
export LC_ALL=C.UTF-8
python3.11 -m venv .venv
.venv/bin/python -m pip install -r BUILD/stats_py/requirements.txt
.venv/bin/python verify.py
.venv/bin/python verify.py --regenerate
```

2026-12-22 由 AI 代理（Claude Code）在 Ubuntu 24.04 的全新資料夾重跑 v1.1.0 之前的 `d63bd55`，環境是 Python 3.11.18、R 4.3.3、Node.js 22.24.0。255 項單元測試、5,454 列比對、遊戲檢查、型別檢查和建置全部通過，`verify.py --regenerate` 約 59 秒。Python、R、Node.js 是事先裝好的。這次由 AI 執行，不算非作者的真人重跑。macOS 沒有測過。

Rscript 請加入 PATH，或指定環境變數 RSCRIPT 為完整路徑。Windows 子程序使用 UTF-8 語系。如果中文 CSV 讀取失敗，優先檢查 R 版本和語系。

R 使用隨附的標準套件，無需安裝第三方套件。根目錄 renv.lock 記錄 R 版本與空的額外套件集合。已安裝 renv 者可在根目錄以 `renv::restore(project = ".", prompt = FALSE)` 還原，無需自動載入。環境資訊見 [sessionInfo](sessionInfo.txt)。

## 六章怎麼驗

| 章節 | 比對列數 | 最大絕對誤差 | 需留意的判讀 |
|---|---:|---:|---|
| 01 | 129 | 5.551e−16 | 同來源的證據不能任意相乘 |
| 02 | 120 | 4.547e−13 | 分組樣本數和自由度會影響區間 |
| 03 | 437 | 2.274e−13 | 固定牌盒的參考值與玩家實際路線分開判讀 |
| 04 | 578 | 2.487e−14 | 零誤報的單側上限與雙側區間不同 |
| 05 | 414 | 1.412e−13 | 參考表含歷史分析，現役藍廳題讀玩家十二手 |
| 06 | 3,776 | 1.776e−15 | 混合策略控制整體機率，單次擲骰仍有隨機性 |

共 5,454 列，逐列絕對誤差須小於 1e−12。R 使用合成輸入表獨立計算，對照 Python 輸出。這項檢查能發現兩端數值不一致，無法排除兩端共用的建模假設有誤。

## 資料、亂數與成本

發行資料由作者設計情境和規則，程式合成，不使用外部旅客個資。原始遊戲快照見 [public/data](../../BUILD/game/public/data)。[資料清單](data.sha256) 記錄 JSON 和驗算 CSV，從根目錄可用 `sha256sum -c docs/verification/data.sha256` 比對未改動的發行版，Windows 可在 Git Bash 執行。用 `--regenerate` 的方式重建出來的檔案，換行字元和浮點數末位會隨系統不同，不能拿來比對指紋。

第一章電車以 Python Random 固定種子 20261119 產生 90 天。第三章兩個牌盒種子 22773 和 116281。第四章港區兩條參考策略各模擬 200,000 次，NumPy default_rng 種子 20261121。第五章主種子 20261121、輔助 20261123，第六章 20261122。R 端讀取固定輸入，避免依賴跨語言同種子產生同序列。不同玩家的選擇和骰子結果不要求一致。

初次下載、npm ci、pip 安裝及公開部署需要網路。安裝完成後本機遊玩、統計重算、遊戲檢查均不呼叫付費模型。離線展示可保留已建置的 dist，切換至該目錄執行 `python -m http.server 8080 --bind 127.0.0.1`，再開啟 http://127.0.0.1:8080/ 。

## 驗證邊界

在隔離副本執行遊戲檢查、型別檢查與 Vite 建置，使用現有鎖檔相同的依賴。Python、R 以本機已安裝環境重跑。這份紀錄未涵蓋全新電腦從零安裝、所有分支的人工通關或學習成效。非作者的真人重跑尚未完成。

## 已知限制

- 第四章與第六章沒有中途存檔。玩到一半重新整理頁面，要從該章開頭再來。
- 內建 R 終端的數值與 Base R 一致，少數顯示不同。很大或很小的數不印成科學記號，雙向 `table()` 少一行維度名。
- 第三章「最佳注」選凱利比例最大的一邊，不保證期望淨利最高，說明見[第三章](../statistics/ch3.md)。
