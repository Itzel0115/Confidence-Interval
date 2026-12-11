# CANON V2 — 共同設定與決策紀錄（控制文件）

> **所有製作者與代理的共同基準。**
> 衝突時的優先順序：
> 1. 使用者的明確指示。
> 2. 本檔 §1（CONFIRMED）。
> 3. `V2/02_CANON/GROUND_TRUTH_V2.md`（數值）。
> 4. `V2/02_CANON/STORY_BIBLE_V2.md`（劇情）。
> 5. 其餘文件。
>
> 發現衝突時回報，不得自行另立版本。

---

## 1. CONFIRMED（使用者或參考資料明確確定）

| # | 內容 | 來源 |
|---|---|---|
| 1 | 主角外觀、服裝、配件依 `references/角色設計.png`：深色不對稱側分短髮、左耳單邊耳機、胸前識別證、酒紅領巾、墨藍西裝、灰白襯衫、黑色樂福鞋、酒紅資料夾 | V1 CONFIRMED |
| 2 | 美術風格 Angular Painterly Espionage Noir，依 `references/ART_PROJECT_INSTRUCTIONS.md.txt` | V1 CONFIRMED |
| 3 | 主角是女性後方技術情報官，不持武器 | V1＋本次 |
| 4 | 三層結構：2.5D Office Hub（第三人稱）→ First-Person Workstation（三螢幕：現場／分析／通訊）→ Interactive Gameplay Interface | 本次第 10 節 |
| 5 | 辦公室主要採夜間美術；每個場景一組三螢幕工作站 | V1 |
| 6 | 本輪只產出文字文件 | 本次 |
| 7 | 遊戲定位：**原創的電影式諜報冒險**；玩家是 Person in the Chair；先是特工冒險，再談統計 | 本次第 2 節 |
| 8 | **線性敘事**；不做大量永久分支與多重主要結局；fail forward；不因一次判斷錯誤 Game Over | 本次第 7 節 |
| 9 | 創作優先級：好玩 > 電影體驗 > 協助搭檔的感受 > 故事人物 > 統計自然融入 > 統計正確 > 操作多樣 > 可實作 | 本次第 3 節 |
| 10 | 前線世界不需要自由移動的 3D 場景；以插畫、地圖、肖像、通訊、文件呈現 | 本次第 10 節 |
| 11 | 前線搭檔是故事核心人物，有自己的專業、判斷與性格；重視 Buddy Dynamic | 本次第 4 節 |

**以下不是 CONFIRMED**，全部是 WORKING_CANON：主角姓名、其他角色、世界觀名稱、標題、主線、所有數值。

---

## 2. 標題與一句話（WORKING_CANON）

- **標題**：《信賴區間》CONFIDENCE INTERVAL（PROPOSED；備選《子午線》MERIDIAN，見 OPEN_QUESTIONS_V2 Q-T1）。
- **行動代號**：子午線（MERIDIAN）。
- **一句話**：常駐的後方技術官盲腸炎送醫，統計出身的薇拉·柯倫臨時坐上椅子，陪一個前大飯店禮賓員出身的外勤官混上一艘賭場郵輪。郵輪主人要拍賣一套號稱能認出特工的 AI，而她的搭檔，就是拍賣會的示範品。

---

## 3. 文件地圖（Working Canon 的位置）

| 主題 | 文件 |
|---|---|
| 劇情、真相、逐場大綱 | `V2/02_CANON/STORY_BIBLE_V2.md` |
| 角色 | `V2/02_CANON/CHARACTERS_V2.md` |
| 世界、地點、名詞 | `V2/02_CANON/WORLD_V2.md` |
| 數值、時間 | `V2/02_CANON/GROUND_TRUTH_V2.md` |
| 對白增補 | `V2/02_CANON/DIALOGUE_STYLE_V2_ADDENDUM.md`（＋V1 風格指南） |
| 系統、循環、評價、旗標 | `V2/03_SET_PIECES/SYSTEMS_AND_LOOP.md` |
| 介面元件 | `V2/03_SET_PIECES/INTERFACE_TOOLKIT.md` |
| 各 Set Piece | `V2/03_SET_PIECES/SP*.md` |
| 完整遊玩流程 | `V2/04_WALKTHROUGH/PLAYER_WALKTHROUGH.md` |
| 劇本 | `V2/05_SCRIPT/` |
| 遊戲內容（文件、UI 文字、資料） | `V2/06_CONTENT/` |
| 美術變更 | `V2/07_ART_DELTA/ART_DELTA_V2.md` |
| 審查 | `V2/08_REVIEW/` |
| 範圍、課程、交接 | `V2/09_HANDOFF/` |

---

## 4. ID 規則

| 對象 | 格式 | 例 |
|---|---|---|
| 章 | `CH1`–`CH7` | — |
| 場景 | `SC<章>-<序>` | `SC4-07` |
| Set Piece | `SP1`、`SP2`、`SP3`、`SP4A`、`SP4B`、`SP5`、`SP6`（下分 `6A`–`6E`） | — |
| 節拍 | `<SP>-B<序>` | `SP3-B05` |
| 角色 | `C01`–`C16`（見 CHARACTERS_V2） | — |
| 遊戲內文件 | `DOC-<序>` | 清單見 `V2/06_CONTENT/IN_GAME_DOCUMENTS.md` |
| 介面元件 | `U1`–`U10`、`X1`–`X15` | — |
| 暗語 | `R1`–`R5` | — |
| 旗標 | 見 SYSTEMS_AND_LOOP §2；不得新增未登記的旗標 | — |

---

## 5. 創作決策紀錄（V2）

| # | 決策 | 理由 | 狀態 |
|---|---|---|---|
| V2-D01 | 暫停 V1 五夜調查主線，全部保留為 ARCHIVE／ADAPT | 製作人方向修正 | 依使用者指示執行 |
| V2-D02 | 新主線採構想一《子午線》 | 見 `V2/01_EXPLORATION/STORY_CONCEPTS.md` §8 | WORKING_CANON |
| V2-D03 | 搭檔採 P1 奧斯卡·林德（前禮賓員） | 他的專業與統計互補，且能互相量化 | WORKING_CANON |
| V2-D04 | 開場採 O1「換座」 | 第一秒就把玩家放進角色；教學與行動合一 | WORKING_CANON |
| V2-D05 | 高潮採 C1（下毒＋示範＋清除＋硬碟＋另一把椅子＋骰子） | 綜合前面所有工具；不是讀報告 | WORKING_CANON |
| V2-D06 | 奧斯塔文改為中立自由市；厄爾蘭、霍芬、第四處、2304 室、維斯卡保留 | 賭場郵輪與多國買家需要中立舞台；辦公室設定與美術一致 | WORKING_CANON |
| V2-D07 | 保留 V1 的薇拉、米洛、賴納、芬克（重新定位）；新增提奧多（盲腸炎） | 降低重寫成本；保留 V1 寫得好的聲音 | WORKING_CANON |
| V2-D08 | 無內鬼；洩漏來自採購的捷徑 | 避開套路；讓「捷徑」同時是 AI 的弱點與本局的錯 | WORKING_CANON |
| V2-D09 | 反派有臉（羅許、薩賓娜），但無獨白 | 電影感需要有魅力的對手 | WORKING_CANON |
| V2-D10 | 評價四欄 A／B／C，不加總；FIXED 結果模式為預設 | 沿用 V1 的「決策與結果分開」；滿足重現性 | WORKING_CANON |
| V2-D11 | 新增「搭檔默契」系統：暗語縮短選項 | 把 Buddy Dynamic 做成看得見的回饋 | PROPOSED |
| V2-D12 | 通訊頭像使用半身肖像（奧斯卡、薩賓娜） | 建立人物魅力；需確認是否與美術規範相容 | PROPOSED（Q-A1） |
| V2-D13 | 核心玩法全部合成資料；SP4B 雨天倍率參考 UCI Bike Sharing（CC BY 4.0） | 與人有關的資料必須虛構；真實資料放在最合理的一處 | WORKING_CANON |
| V2-D14 | 牌戲「潮線」為原創虛構規則 | 避免真實賭博指南；可完整控制機率 | WORKING_CANON |
| V2-D15 | 數值驗算用暫存區 Python，工作區不留程式 | 使用者要求本輪不產出程式 | 依使用者指示執行 |
| V2-D16 | 遊戲時間約 3 小時，7 章 | 電影節奏；交件版另定範圍 | PROPOSED |
