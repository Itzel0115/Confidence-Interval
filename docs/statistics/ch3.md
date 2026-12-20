[信賴區間](../../README.md)　/　[統計分析](README.md)　/　03

# 潮線　｜　條件機率、期望值、精確檢定

不放回抽樣會改變牌盒的組成。每次更新都應使用已翻開的牌，未翻牌不能提前進入判斷。

## 根據剩餘牌組調整下注

**E(淨利) = Σ 各結果機率 × 該結果淨利**

若每手勝率會變，固定機率的二項模型只適合指定的基準情境。

### Base R 範例

```r
left <- c(win=7, loss=5, tie=2)
sum(left / sum(left) * c(1,-1,0))
```

示例將贏、輸、和分別記為 1、−1、0，得到每單位下注的期望淨利 1/7。實際賠付依牌局規則決定。

## 從任務追到驗算

1. 讀取[任務程式](../../BUILD/game/src/chapters/ch3/tasks.ts)與[章節資料](../../BUILD/game/public/data/sp3_truth.json)，確認輸入範圍與選擇條件。
2. 對讀 [Python 模型](../../BUILD/stats_py/sp3_model.py)與 [R 驗算](../../BUILD/stats_r/verify_sp3.R)，核對相同情境下的計算。
3. 在專案根目錄執行以下程式，檢查[交叉表](../../BUILD/stats_r/sp3_cross_check.csv)中的 437 列結果。

```r
tab <- read.csv("BUILD/stats_r/sp3_cross_check.csv", fileEncoding = "UTF-8")
stopifnot(nrow(tab) == 437, all(tab$abs_diff < 1e-12))
head(tab[order(-tab$abs_diff), ], 3)
```

[重新產生資料並驗算六章](../verification/README.md)
