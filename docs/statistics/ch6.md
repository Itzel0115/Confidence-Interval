[信賴區間](../../README.md)　/　[統計分析](README.md)　/　06

# 子午線　｜　二項分布、資訊量、極小化極大混合策略

## 晚宴與撤離的兩種風險

晚宴開始前，先用二項分布計算訂位存根能否及時送達。每張獨立且準時率為 90% 時，放三張、四張或五張，至少三張趕上的機率可用 `1 - pbinom(2, 3:5, 0.9)` 計算。接著把各人的誤認機率和失控值放在一起，評估存根怎麼分配。

查帳階段依資訊量 −log₂(p) 排出哪些紀錄最反常。到了隔海對局，玩家先根據米洛的回報更新對手守住各出口的機率，最後要安排一套即使被對手看穿比例，風險也盡量低的策略。

## 把混合策略放進二十面骰

假設對手守對出口時攔截率為 80%，守錯時三條路線各有 10%、5%、15% 的失敗風險。對每種守法算出總風險，再取最大值。極小化極大策略要把這個最大值壓到最低。

```r
r <- c(0.10, 0.05, 0.15)
a <- 0.80 - r
p_star <- (1 / a) / sum(1 / a)
risk <- function(p) sum(p * r) + p * a
faces <- c(7, 6, 7)
p_die <- faces / sum(faces)
round(c(continuous = max(risk(p_star)), die = max(risk(p_die))), 5)
```

在這組條件下，分成 **7、6、7 面**時，對手三種守法下的風險依序為 34.75%、32.75%、33%。最壞情況為 **34.75%**，比允許任意機率時的 **33.49%** 高約 1.26 個百分點。遊戲另有不同路線條件，這組分配只適用於本例。

若選擇 19、20 重擲，分母改成 18 個有效面。[抽樣程式](../../BUILD/game/src/chapters/ch6/dice.ts)決定點數，拖曳只影響演出。單次脫身不足以判斷策略的長期表現。

## 從任務追到驗算

1. 讀取[任務程式](../../BUILD/game/src/chapters/ch6/tasks.ts)與[章節資料](../../BUILD/game/public/data/sp6_truth.json)，確認輸入範圍與選擇條件。
2. 對讀 [Python 模型](../../BUILD/stats_py/sp6_model.py)與 [R 驗算](../../BUILD/stats_r/verify_sp6.R)，核對相同情境下的計算。
3. 在專案根目錄執行以下程式，檢查[交叉表](../../BUILD/stats_r/sp6_cross_check.csv)中的 3,776 列結果。

```r
tab <- read.csv("BUILD/stats_r/sp6_cross_check.csv", fileEncoding = "UTF-8")
stopifnot(nrow(tab) == 3776, all(tab$abs_diff < 1e-12))
head(tab[order(-tab$abs_diff), ], 3)
```

[重新產生資料並驗算六章](../verification/README.md)
