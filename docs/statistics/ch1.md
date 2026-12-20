[信賴區間](../../README.md)　/　[統計分析](README.md)　/　01

# 換座　｜　概似比、貝氏更新

第一章的閘口與鞋子線索可能來自同一個行為。把兩個邊際概似比直接相乘，會重複計入部分證據。

## 追蹤目標，辨認相依證據

**O(H|E)=O(H) × P(E|H) / P(E|非H)**

若 E 包含兩項相關線索，分子與分母各用聯合機率。

### Base R 範例

```r
c(prior = 0.25, posterior = plogis(qlogis(0.25) + log(2)))
```

以假設的先驗 0.25 和 E1 肯定回答的倍率 2 示範，後驗為 0.4。

## 從任務追到驗算

1. 讀取[任務程式](../../BUILD/game/src/rlab/tasks.ts)與[章節資料](../../BUILD/game/public/data/sp1_truth.json)，確認輸入範圍與選擇條件。
2. 對讀 [Python 模型](../../BUILD/stats_py/sp1_model.py)與 [R 驗算](../../BUILD/stats_r/verify_sp1.R)，核對相同情境下的計算。
3. 在專案根目錄執行以下程式，檢查[交叉表](../../BUILD/stats_r/sp1_cross_check.csv)中的 129 列結果。

```r
tab <- read.csv("BUILD/stats_r/sp1_cross_check.csv", fileEncoding = "UTF-8")
stopifnot(nrow(tab) == 129, all(tab$abs_diff < 1e-12))
head(tab[order(-tab$abs_diff), ], 3)
```

[重新產生資料並驗算六章](../verification/README.md)
