# stats_r — SP1 R 獨立重算與交叉比對

## 執行順序
```powershell
# 1) 先由 Python 產生精確解與 sp1_py_check.csv
BUILD\stats_py\.venv\Scripts\python.exe BUILD\stats_py\generate_truth.py
# 2) R 獨立重算並交叉比對（Rscript 未在 PATH 時用完整路徑）
& "C:\Program Files\R\R-4.3.1\bin\Rscript.exe" BUILD\stats_r\verify_sp1.R
```

## 輸出
| 檔案 | 內容 |
|---|---|
| `sp1_r_check.csv` | R 以 Base R（雙精度浮點）重算的全部 129 列數值（v2.1：新增 `tram_log` 摘要 7 列與 `r_lab_vector` 15 列） |
| `tram_log.csv` | 由 Python 以種子 20261119 產生的 90 天 7 號車延誤紀錄（`day,delay_min`）；R 端**獨立讀檔**重算 n / late_count / ontime_rate / max_delay / mean_delay / 兩個晚點日 |
| `sp1_cross_check.csv` | 與 `stats_py/sp1_py_check.csv` 逐列合併：`py_value / r_value / exact_fraction / abs_diff / pass` |

## 通過條件
1. Python 與 R 的列集合完全一致（無缺列）。
2. 每列 `abs_diff < 1e-12`（實測最大 `5.551e-16`，即雙精度捨入誤差）。
3. `tram_log`：`nrow(subset(tram_log, delay_min >= 2)) == 2`、`ontime_rate == 88/90`（97.8%），`day` 為 1..90 且 `delay_min >= 0`。
4. R 實驗室向量形式（`post <- prior * lr_gate` …、`joint_employ`）與 `posterior()` 完全一致（`stopifnot`）。
5. 合約 `BUILD_SPEC.md §2.2` 鎖定值（四位小數）全中，含 6B `E1+E2+E3` 排除 C = `0.0420 / 0.9580`、四卡全買 `0.0012 / 0.9134 / 0.0853`、獨立模型 E2+E3 事前命中率 `0.859`。

通過時印出 `ALL CHECKS PASSED (max_abs_diff < 1e-12)`，失敗時列出差異並以 exit code 1 結束。腳本結尾一律印出 `sessionInfo()` 作為環境紀錄。

## 獨立性說明
- 僅用 Base R，不讀 Python 程式碼、不讀 `sp1_truth.json`；參數直接依合約 §2.1 重新輸入。
- 事前期望命中率以 `expand.grid` 獨立枚舉所有觀測組合（Python 版為 `itertools.product` + `Fraction`）。

## sp1_session.R（遊戲匯出腳本）
遊戲結算卡可「複製本局 R 腳本」或「下載 sp1_session.R」。腳本內嵌 `tram_log` 資料向量，不依賴本目錄任何檔案：
```powershell
& "C:\Program Files\R\R-4.3.1\bin\Rscript.exe" sp1_session.R   # 圖存為 sp1_session_01.png …
```

## 已驗證環境（2026-12-10）
- R 4.3.1 (2023-06-16 ucrt), x86_64-w64-mingw32, Windows 11 x64
- 只載入 base packages（stats / graphics / grDevices / utils / datasets / methods / base）
