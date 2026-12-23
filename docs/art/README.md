[遊戲首頁](../../README.md)　/　美術設定

# 霍芬的光線與人物

![角色的正面、側面、背面、表情與配件](ada.png)

艾達的輪廓以短髮、耳機與酒紅領巾辨認。通訊框中的頭像需要在小尺寸下仍看得清眼神。全身設定則保留外套、識別證、鞋與皮革文件夾的比例，供後續立繪參考。

![2304 室](../../BUILD/game/public/assets/office/bg_office_room_clean.webp)

## 2304 室的 2.5D 圖層

房間仍是上面那張原畫。程式照畫量出一組簡單的立體形狀，再把畫投影上去，讓人物能走到家具後面、被燈照到。人物用下面四張圖。

| 素材 | 來源 |
|---|---|
| [艾達八方向走路圖](../../BUILD/game/public/assets/office/sprite_ada_walk8.webp) | GPT 生成南、東南、東、東北、北五個方向，每個方向四格，再用程式切格、對齊腳底與頭、統一西裝顏色 |
| [米洛站姿](../../BUILD/game/public/assets/office/sprite_milo_stand.webp) | GPT 生成一張，程式裁切縮放 |
| [艾達](../../BUILD/game/public/assets/office/sprite_ada_walk8_normal.webp)、[米洛](../../BUILD/game/public/assets/office/sprite_milo_stand_normal.webp)的法線圖 | 程式由人物輪廓推算，供燈光計算使用 |

已知限制：

- 西、西南、西北三個方向用鏡射，文件夾和識別證會換邊。
- 人物圖的俯角約 20 度，場景是 28 度。照 28 度生成的版本頭大腿短，所以採用這一版。
- 原畫不是從立體模型算出來的，兩側高牆與樓梯的比例對不起來。燈、盆栽、椅子用簡單形狀代替，人走到後面時邊緣會差幾個像素。
- 賴納沒有 2.5D 用的圖，沿用原本的坐姿，縮到和場景相同的比例。

## 色票

| 色彩 | 色碼 | 畫面用途 |
|---|---|---|
| ![墨藍](https://img.shields.io/badge/______-1D252D?style=flat-square) 墨藍 | `#1D252D` | 背景暗部與西裝 |
| ![灰青](https://img.shields.io/badge/______-3C4848?style=flat-square) 灰青 | `#3C4848` | 港區建物、金屬與陰影 |
| ![舊紙](https://img.shields.io/badge/______-EDE4D2?style=flat-square) 舊紙 | `#EDE4D2` | 表格和文字 |
| ![酒紅](https://img.shields.io/badge/______-5B312E?style=flat-square) 酒紅 | `#5B312E` | 皮革、卷宗與印章 |
| ![琥珀](https://img.shields.io/badge/______-D79563?style=flat-square) 琥珀 | `#D79563` | 路燈與桌燈 |

[生產流程](../development/ART_DIRECTION.md)　·　[資產索引](../../BUILD/contracts/ASSET_MANIFEST.json)
