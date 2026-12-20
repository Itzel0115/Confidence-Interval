[信賴區間](../../README.md)　/　[統計分析](README.md)　/　02

# 紅隼名單　｜　基率、t 信賴區間、分組比較

入境商務客的週流量會影響名單規模。先以十二週資料估計平均流量，再區分檢出率與名單中真正符合條件的比例。

## 估算名單規模，核對判讀紀錄

**PPV = 靈敏度 × 盛行率 / [靈敏度 × 盛行率 + 誤報率 × (1 − 盛行率)]**

平均流量的 t 區間需要考慮各週獨立性，不能當成單一未來星期的預測區間。

### Base R 範例

```r
ppv <- function(p, se, fpr) se*p / (se*p + fpr*(1-p))
ppv(c(.001, .01), .9, .002)
```

假設檢出能力固定，母群比例從千分之一變成百分之一，名單的組成也會改變。

## 從任務追到驗算

1. 讀取[任務程式](../../BUILD/game/src/chapters/ch2/tasks.ts)與[章節資料](../../BUILD/game/public/data/sp2_truth.json)，確認輸入範圍與選擇條件。
2. 對讀 [Python 模型](../../BUILD/stats_py/sp2_model.py)與 [R 驗算](../../BUILD/stats_r/verify_sp2.R)，核對相同情境下的計算。
3. 在專案根目錄執行以下程式，檢查[交叉表](../../BUILD/stats_r/sp2_cross_check.csv)中的 120 列結果。

```r
tab <- read.csv("BUILD/stats_r/sp2_cross_check.csv", fileEncoding = "UTF-8")
stopifnot(nrow(tab) == 120, all(tab$abs_diff < 1e-12))
head(tab[order(-tab$abs_diff), ], 3)
```

[重新產生資料並驗算六章](../verification/README.md)
