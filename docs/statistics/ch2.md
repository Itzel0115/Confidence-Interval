[信賴區間](../../README.md)　/　[統計分析](README.md)　/　02

# 紅隼名單　｜　基率、t 信賴區間、分組比較

## 十二週能說明下一週嗎？

紅隼每週從入境旅客中列出可疑名單。先用 [十二週紀錄](../../BUILD/stats_r/travel_weeks.csv) 分清兩個欄位。`travelers` 是商務旅客總數，`list_size` 是系統列出的人數。估計每週平均名單長度，要用後者。

```r
x <- read.csv("BUILD/stats_r/travel_weeks.csv")$list_size
se <- sd(x) / sqrt(length(x))
ci <- mean(x) + c(-1, 1) * qt(0.975, df = length(x) - 1) * se
stopifnot(max(abs(ci - t.test(x)$conf.int)) < 1e-12)
round(c(mean = mean(x), lower = ci[1], upper = ci[2]), 2)
```

平均每週 **13.5 人**，長期平均的 95% t 信賴區間約為 **12.19 至 14.81 人**。這個區間估計的是平均值。單週波動更大，資料裡已有一週列了 17 人。使用小樣本 t 區間還須考慮各週獨立性與分布形狀。

## 名單的長度和可信度

名單中真正符合條件的比例稱為陽性預測值（PPV）。計算時要把大量一般旅客中被誤報的人也算進分母。即使系統的靈敏度和誤報率固定，換了母群，PPV 仍會改變。

接著玩家分組核對奧斯卡的三類判讀。例如他說「在說謊」的歷史命中率是 5/6，正概似比是 4。若新案件的事前機率為 30%，更新後的機率是 0.3 × 4 ÷ (0.3 × 4 + 0.7) ≈ **63.16%**。直接套用歷史命中率會忽略兩次判斷的起點不同。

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
