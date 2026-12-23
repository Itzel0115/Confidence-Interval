[信賴區間](../../README.md)　/　[統計分析](README.md)　/　03

# 潮線　｜　條件機率、期望淨利、凱利比例

## 同一段 R，下一手還能用嗎？

主賭廳的第三手，玩家寫下第一段程式。每翻一張牌，遊戲會把目前的潮線 `tide` 與玩家記錄的剩牌數 `remain` 傳回去。分析欄跟著更新，發牌與結算則依牌桌的實際狀態進行。

![潮線牌桌、剩牌紀錄和分析欄](../images/table.jpg)

### 一手示例

假設潮線為 5，剩餘 14 張牌。押漲 100 元時，翻到 6 至 9 淨賺 100 元，1 至 4 損失 100 元，平潮扣半注。

```r
ranks <- 1:9
tide <- 5
remain <- c(1, 2, 1, 1, 2, 1, 2, 2, 2)
p_up <- sum(remain[ranks > tide]) / sum(remain)
p_down <- sum(remain[ranks < tide]) / sum(remain)
p_tie <- remain[tide] / sum(remain)
ev_up <- 100 * p_up - 100 * p_down - 50 * p_tie
c(p_up = p_up, ev_up = ev_up)
```

押漲的勝率為 **50%**，每百元期望淨利約 **7.14 元**。平潮會損失半注，把它當成退還本金會高估淨利。潮線改變時還要換用當手的實付賠率。

這裡只比漲和退。同一手也能押平潮，押中付十倍，沒中全輸。

```r
ev_tie <- 1000 * p_tie - 100 * (1 - p_tie)
ev_down <- 100 * p_down - 100 * p_up - 50 * p_tie
round(c(up = ev_up, down = ev_down, tie = ev_tie), 2)
```

押平潮的期望淨利是 **57.14 元**，比押漲高，但每七次大約只中一次。押退則是 −21.43 元。

### 從押哪邊到押多少

第十一手開始比較不同注額下的長期籌碼成長。凱利準則以期望對數成長率為目標，會把損失占現有籌碼的比例算進去。遊戲用[牌桌規則](../../BUILD/game/src/chapters/ch3/core.ts)處理實付、平潮與注額級距。

遊戲的「最佳注」會算漲、退、平潮三邊的凱利比例，選比例最大的一邊。凱利比例回答的是押多少。賠率不同的注放在一起比，比例最大的一邊不一定期望淨利最高，也不一定長期成長最快，所以「最佳注」不能讀成平均賺最多的選法。

[一萬盒牌的模擬](../verification/simulations.md)裡，記牌策略每手固定押 100 元，平均淨利 20.94 元。這個策略可以押平潮。同一批牌若只准押漲或押退，每手選期望淨利較高的一邊，平均是 8.96 元，95% 半寬 0.57 元。

[玩家程式](../../BUILD/game/src/chapters/ch3/tool.ts)是現行主線。早期的二項與卡方檢定仍有模型和驗算紀錄，已移出主線。藍廳的十二手則會在[第五章](ch5.md)重新分析。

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
