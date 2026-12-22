[信賴區間](../../README.md)　/　[統計分析](README.md)　/　02

# 紅隼名單　｜　基率、分組比較、概似比的信賴區間

## 名單的長度和可信度

玩家先用 `mean()` 算出平常一週約有 3,500 名商務旅客，再從亂序名冊盲抽十四份檔案。接著照賣方的兩個比率，用 `ifelse()` 標記同一批人，按名單順序取最多十四份，比較兩種做法各查到幾個自己人。

名單中真正符合條件的比例稱為陽性預測值（PPV）。計算時要把大量一般旅客中被誤報的人也算進分母。即使系統的靈敏度和誤報率固定，換了母群，PPV 仍會改變。

接著玩家分組核對奧斯卡的三類判讀。例如他說「在說謊」的歷史命中率是 5/6，正概似比是 4。若新案件的事前機率為 30%，更新後的機率是 0.3 × 4 ÷ (0.3 × 4 + 0.7) ≈ **63.16%**。直接套用歷史命中率會忽略兩次判斷的起點不同。

倍率本身也有誤差。最後一題用對數法算三類倍率的 95% 信賴區間，再把「在說謊」的下限、點估計和上限換回機率。

## 延伸：十二週能說明下一週嗎？

這一段是遊戲以外的分析。早期版本有這一題，現行第二章的主線已經拿掉，模型與交叉表仍保留計算結果。

紅隼每週從入境旅客中列出可疑名單。先用 [十二週紀錄](../../BUILD/stats_r/travel_weeks.csv) 分清兩個欄位。`travelers` 是商務旅客總數，`list_size` 是系統列出的人數。遊戲裡只用前者算平常一週的人數。估計每週平均名單長度，要用後者。

```r
x <- read.csv("BUILD/stats_r/travel_weeks.csv")$list_size
se <- sd(x) / sqrt(length(x))
ci <- mean(x) + c(-1, 1) * qt(0.975, df = length(x) - 1) * se
stopifnot(max(abs(ci - t.test(x)$conf.int)) < 1e-12)
round(c(mean = mean(x), lower = ci[1], upper = ci[2]), 2)
```

平均每週 **13.5 人**，長期平均的 95% t 信賴區間約為 **12.19 至 14.81 人**。這個區間估計的是平均值。單週波動更大，資料裡已有一週列了 17 人。使用小樣本 t 區間還須考慮各週獨立性與分布形狀。

## 從任務追到驗算

1. 讀取任務程式（[十四份檔案](../../BUILD/game/src/chapters/ch2/k31.ts)、[判讀倍率](../../BUILD/game/src/chapters/ch2/tasks.ts)）與[章節資料](../../BUILD/game/public/data/sp2_truth.json)，確認輸入範圍與選擇條件。
2. 對讀 [Python 模型](../../BUILD/stats_py/sp2_model.py)與 [R 驗算](../../BUILD/stats_r/verify_sp2.R)，核對相同情境下的計算。
3. 在專案根目錄執行以下程式，檢查[交叉表](../../BUILD/stats_r/sp2_cross_check.csv)中的 120 列結果。

```r
tab <- read.csv("BUILD/stats_r/sp2_cross_check.csv", fileEncoding = "UTF-8")
stopifnot(nrow(tab) == 120, all(tab$abs_diff < 1e-12))
head(tab[order(-tab$abs_diff), ], 3)
```

[重新產生資料並驗算六章](../verification/README.md)
