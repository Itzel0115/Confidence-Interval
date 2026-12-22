[協作流程](AI_WORKFLOW.md)　/　製作案例

# 三次讓畫面配合操作的修改

## 角色立繪與通訊肖像

通訊框只需要頭肩構圖。將同一張圖放大到雙人場景，會露出原先裁切的位置。芬克在處長室的演出改用專用半身立繪，保留銀髮、面部輪廓和西裝，再依同場人物的頭部高度調整縮放。通訊框繼續使用原肖像。

| 通訊肖像 | 場景立繪 | 雙人構圖 |
|---|---|---|
| ![芬克肖像](../../BUILD/game/public/assets/portraits/portrait_fink.webp) | ![芬克立繪](../../BUILD/game/public/assets/portraits/bust_fink_ep.webp) | ![處長室](../images/talk.jpg) |

[立繪位置與說話狀態](../../BUILD/game/src/chapters/ch6/Ch6BustStage.tsx)

## 讓檔案出現在玩家手裡

第二章把查證拆成幾個可見動作。玩家先看桌上附件，再翻出人事檔案，把時間和地點釘到情報牆。實作上需要同時測試拿到特定卷宗與沒有拿到的路徑，避免搭檔提到玩家沒看到的照片。

| 桌面 | 卷宗 | 情報牆 |
|---|---|---|
| ![簡報桌](../images/early.jpg) | ![人事卷宗](../images/files.jpg) | ![情報牆](../images/wall.jpg) |

[卷宗互動](../../BUILD/game/src/chapters/ch2/FileDesk31.tsx)　·　[情報牆](../../BUILD/game/src/chapters/ch2/HarbourBoard.tsx)

## 手勢與骰子

最初由面板觸發投擲。試玩後，手上的骰子也可以點擊或拖曳。鬆開時先收手，骰子落桌、反彈、沿稜晃動，停穩後再亮起對應區段。繪圖層用正二十面體的三維座標投影到 Canvas，依已抽出的點數對齊最後一面。

| 原面板 | 拖曳 | 結果 |
|---|---|---|
| ![初版](../images/before.jpg) | ![蓄力](../images/drag.jpg) | ![停點](../images/roll.jpg) |

驗收時分別檢查點擊、拖出按鈕後放開、鍵盤操作與重擲，並比對畫面朝上的數字、結果條和路線。

[抽樣](../../BUILD/game/src/chapters/ch6/dice.ts)　·　[投影與光照](../../BUILD/game/src/chapters/ch6/Die3D.tsx)　·　[操作與音效](../../BUILD/game/src/chapters/ch6/Act6E.tsx)
