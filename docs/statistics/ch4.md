[信賴區間](../../README.md)　/　[統計分析](README.md)　/　04

# 兩位阿爾托博士　｜　二項上限、ROC、時間預測

簡報中的陰性樣本有 300 人。假設每人獨立且誤報機率相同，零次誤報的機率是 (1 − p) 的 300 次方。

## 評估辨識系統與撤離路線

**零次事件的單側 95% 精確上限 = 1 − 0.05^(1/n)**

換了母群或樣本彼此相關時，這個上限不能直接外推。

### Base R 範例

```r
1 - 0.05^(1/300)
ceiling(log(.05) / log(1-.002))
```

上限約 0.994%。同樣零誤報時，至少需要 1,497 人才能將上限壓到 0.2%。

## 從任務追到驗算

1. 讀取[任務程式](../../BUILD/game/src/chapters/ch4/tasks.ts)與[章節資料](../../BUILD/game/public/data/sp4_truth.json)，確認輸入範圍與選擇條件。
2. 對讀 [Python 模型](../../BUILD/stats_py/sp4_model.py)與 [R 驗算](../../BUILD/stats_r/verify_sp4.R)，核對相同情境下的計算。
3. 在專案根目錄執行以下程式，檢查[交叉表](../../BUILD/stats_r/sp4_cross_check.csv)中的 578 列結果。

```r
tab <- read.csv("BUILD/stats_r/sp4_cross_check.csv", fileEncoding = "UTF-8")
stopifnot(nrow(tab) == 578, all(tab$abs_diff < 1e-12))
head(tab[order(-tab$abs_diff), ], 3)
```

[重新產生資料並驗算六章](../verification/README.md)
