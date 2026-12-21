[信賴區間](../../README.md)　/　[統計分析](README.md)　/　05

# 捷徑　｜　交叉表、迴歸、特徵消融、貝氏更新

## 紅隼到底在看哪一欄？

玩家先用交叉表比對情報員與一般旅客，再把紅隼分數轉成對數勝算，分別用 GV-7 筆數和出差次數做單變量迴歸。兩個 R² 比較的是單一欄位對分數變異的解釋力。

換一個問題，拿掉某欄後，紅隼還能把兩類人排開嗎？以下重讀固定驗證表的特徵消融結果。AUC 衡量排序能力，同分時給一半權重。

```r
d <- read.csv("BUILD/stats_r/sp5_cross_check.csv")
a <- subset(d, section == "ablation")
full <- a$py_value[a$key == "mask000"]
without_gv7 <- a$py_value[a$key == "mask001"]
round(c(full = full, masked = without_gv7, drop = full - without_gv7), 3)
```

遮蔽 GV-7 後，AUC 由 **0.973** 降至 **0.666**。這個落差反映模型對欄位的依賴。欄位可能彼此相關，還要追查驗證標籤的來源，才能判斷這項關聯怎麼來。若要估計港區名單中真正的情報員比例，還須代入當地基率。

## 回看第三章的十二手

[藍廳調查](../../BUILD/game/src/chapters/ch5/investigation.ts)讀取第三章留下的紀錄，按每手當時的資訊計算公平發牌下的勝率。把十二個勝率相加，就得到期望勝場。這個和不要求每手獨立，也不假定每手勝率相同。

從檔案室跳章而缺少紀錄時，遊戲會標示使用訓練牌局。玩家再用貝氏更新比較兩張證據卡一起採用與拿掉一張時的判斷。下方固定交叉表保留歷史分析，未逐一涵蓋每位玩家的牌局。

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
