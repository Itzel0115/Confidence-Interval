[信賴區間](../../README.md)　/　[統計分析](README.md)　/　04

# 兩位阿爾托博士　｜　二項上限、預測區間、對數常態分布

## 300 人零誤報，足以支持 0.2% 的宣稱嗎？

紅隼的驗證表裡，門檻 0.5 和 0.8 都沒有誤報一般旅客，命中的情報員卻從 279 人降到 271 人。要比較兩個門檻，先得知道這個「零」有多精確。

![第四章紅隼簡報與 R 驗算](../images/kestrel.jpg)

若 300 位一般旅客的判定相互獨立，誤報率同為 p，觀察到零次誤報的機率就是 (1 − p)³⁰⁰。令這個機率等於 0.05，可得單側 95% 精確上限。常用的「三的法則」以 3/n 近似。

```r
n <- 300
upper <- 1 - 0.05^(1 / n)
needed <- ceiling(log(0.05) / log(1 - 0.002))
c(upper = upper, approx = 3 / n, needed = needed)
```

上限約 **0.994%**。若始終沒有誤報，至少要驗證 **1,497 人**，才能讓上限降至 0.2% 以下。這批資料還不足以支持賣方的保證，也無法據此斷言真實誤報率超過 0.2%。

## 趕上夜車與趕上橋

夜車段落用當晚三段行車紀錄更新到站時間的預測分布。回到港區後，問題換成「剩 4.2 分鐘，車程超時的機率是多少？」。晴天車程中位數 3 分鐘，對數標準差 0.10。雨天的兩個倍率借自鄰港，需檢查它們與前兩段行車紀錄是否相符。

```r
median_time <- c(dry = 3, rain = 3 * 1.30)
sigma <- c(0.10, 0.10 * 1.50)
p_late <- plnorm(4.2, log(median_time), sigma, lower.tail = FALSE)
round(100 * p_late, 2)
```

晴天與雨夜的逾時機率分別約 **0.04%** 與 **31.06%**。這兩個數字只描述街口到橋的車程。整段撤離還牽涉追車位置和繞路成本。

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
