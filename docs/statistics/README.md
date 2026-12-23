[回到遊戲](../../README.md)

# 六章統計分析

每章從現場問題開始，附可重跑的 Base R 範例與原始碼。從專案根目錄執行各段程式即可。內容含解題細節，建議完成該章後閱讀。

| 任務 | 主要方法 | 程式與結果 |
|---|---|---|
| [01　換座](ch1.md) | 概似比、貝氏更新、相依證據 | [Python](../../BUILD/stats_py/sp1_model.py) · [R](../../BUILD/stats_r/verify_sp1.R) · [CSV](../../BUILD/stats_r/sp1_cross_check.csv) |
| [02　紅隼名單](ch2.md) | 基率、分組比較、概似比的信賴區間 | [Python](../../BUILD/stats_py/sp2_model.py) · [R](../../BUILD/stats_r/verify_sp2.R) · [CSV](../../BUILD/stats_r/sp2_cross_check.csv) |
| [03　潮線](ch3.md) | 條件機率、期望淨利、凱利比例 | [Python](../../BUILD/stats_py/sp3_model.py) · [R](../../BUILD/stats_r/verify_sp3.R) · [CSV](../../BUILD/stats_r/sp3_cross_check.csv) |
| [04　兩位阿爾托博士](ch4.md) | 二項上限、預測區間、對數常態分布 | [Python](../../BUILD/stats_py/sp4_model.py) · [R](../../BUILD/stats_r/verify_sp4.R) · [CSV](../../BUILD/stats_r/sp4_cross_check.csv) |
| [05　捷徑](ch5.md) | 交叉表、迴歸、特徵消融、貝氏更新 | [Python](../../BUILD/stats_py/sp5_model.py) · [R](../../BUILD/stats_r/verify_sp5.R) · [CSV](../../BUILD/stats_r/sp5_cross_check.csv) |
| [06　子午線](ch6.md) | 二項分布、資訊量、極小化極大混合策略 | [Python](../../BUILD/stats_py/sp6_model.py) · [R](../../BUILD/stats_r/verify_sp6.R) · [CSV](../../BUILD/stats_r/sp6_cross_check.csv) |

## 怎麼讀交叉表

表中的 CSV 記錄相同輸入下 Python 和 R 的計算結果，合計 5,454 列。第三章的固定牌盒與第五章的歷史分析可供比對。現行遊戲另會讀取玩家的記牌與下注紀錄，這些逐局變動的結果不在交叉表裡，2026-12-22 另用隨機牌局比對過遊戲與獨立算法，每題至少 1,000 個狀態，結果一致。

[資料生成、環境與誤差門檻](../verification/README.md)
