[信賴區間](../../README.md)　/　[統計分析](README.md)　/　05

# 捷徑　｜　迴歸、特徵消融、敏感度分析

紅隼的驗證表可以逐項遮蔽特徵，比較排序表現。另一條調查線會讀取第三章的十二手紀錄，缺少存檔時使用標示過的訓練牌局。

## 檢查模型依賴哪些特徵

**ΔAUC = AUC(完整評分) − AUC(遮蔽後評分)**

特徵之間可能高度相關。遮蔽造成的變化反映模型依賴程度，無法單獨辨認因果關係。

### Base R 範例

```r
d <- read.csv('BUILD/stats_r/sp5_cross_check.csv')
a <- subset(d, section == 'ablation')
a$py_value[a$key=='mask000'] - a$py_value[a$key=='mask001']
```

在根目錄執行。兩個參考遮罩的 AUC 約差 0.307，遮罩定義見第五章模型。

## 從任務追到驗算

1. 讀取[任務程式](../../BUILD/game/src/chapters/ch5/tasks.ts)與[章節資料](../../BUILD/game/public/data/sp5_truth.json)，確認輸入範圍與選擇條件。
2. 對讀 [Python 模型](../../BUILD/stats_py/sp5_model.py)與 [R 驗算](../../BUILD/stats_r/verify_sp5.R)，核對相同情境下的計算。
3. 在專案根目錄執行以下程式，檢查[交叉表](../../BUILD/stats_r/sp5_cross_check.csv)中的 414 列結果。

```r
tab <- read.csv("BUILD/stats_r/sp5_cross_check.csv", fileEncoding = "UTF-8")
stopifnot(nrow(tab) == 414, all(tab$abs_diff < 1e-12))
head(tab[order(-tab$abs_diff), ], 3)
```

[重新產生資料並驗算六章](../verification/README.md)
