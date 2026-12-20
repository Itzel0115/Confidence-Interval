[信賴區間](../../README.md)　/　[統計分析](README.md)　/　06

# 子午線　｜　期望損失、平滑估計、混合策略

二十面骰把策略轉成可操作的整數分配。每一面對應一條路線，拖曳只改變演出，抽樣由遊戲邏輯處理。

## 安排座次、分配各路線機率

**P(路線 i) = 該路線的有效面數 / 全部有效面數**

啟用 19、20 重擲時，有效面數降到 18。單次脫身無法衡量長期策略品質。

### Base R 範例

```r
faces <- c(8, 6, 4)
stopifnot(sum(faces) == 18)
faces / sum(faces)
```

以 18 個等機率結果示範三條路線的配置。實際分配由玩家選擇。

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
