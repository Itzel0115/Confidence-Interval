# SP3 BUILD SPEC v1.0 — 《信賴區間》CH3《潮線》／SP3《潮線賭桌》實作合約

> **適用對象**：Claude Code Max（唯一遊戲程式碼與 Python／R 驗證腳本擁有者）  
> **製作總管 & 獨立 QA**：Google Antigravity  
> **最高憲法**：凡實作 CH3 必須 100% 遵守 [DESIGN_LOCK.md](DESIGN_LOCK.md) 的 **7 大鎖定鐵律**與 **12 條預檢紅線**（零 `border-l`、零 `//` UI 標籤、零彩色 Emoji、主角一律顯示「艾達」、奧斯卡 **54 歲**、處長賴納 **62 歲**、米洛 **27 歲**、禁用「櫃檯／行李員／霍芬／奧斯塔文／七樓」與任何破折號 `——` / `—`、正宗 RStudio 上寫下看＋靜默 setup＋三拍暫停節奏、74px 獨立字幕帶、1280×720 零捲動零裁切）。  
> **已就緒之唯讀輸入與共用骨架**：
> 1. 共用工作站外殼：`BUILD/game/src/components/WorkstationShell.tsx`（**強制直接掛載，嚴禁重寫三欄 UI**）
> 2. 劇本合約：`BUILD/contracts/ch3_script.json`（v1.0，須同步至 `BUILD/game/public/data/ch3_script.json`，全部中文與英文台詞皆零破折號、零禁用詞、完整覆蓋全分支與結算三句）
> 3. 美術規格：`BUILD/contracts/ASSET_MANIFEST.json` v1.6（增補 Wave 8 **A34–A41** 共 8 張，並沿用 CH2 已入庫之 A18、A21、A22、A24 與 2304 室全套資源；透過 `MediaImage`＋`scan-media.mjs`，**圖檔尚未入庫前須以實體紙感／優雅佔位完整可玩、零 404**，入庫後自動無縫亮起）。
> 4. 本章數理真理檔由 Claude Code Max 依 §5 實作 `BUILD/stats_py/sp3_model.py` ＋ `BUILD/stats_r/verify_sp3.R` 產出 `BUILD/game/public/data/sp3_truth.json`（雙驗最大誤差 `< 1e-12`，R 4.3.1 `options(warn = 2)` 零警告）。

---

## 1. 定位、劇情承接與跨章旗標（Continuity Lock）

CH3《潮線》為本學期三章可玩交付之**最終章與 Base R 課程壓軸**（實玩約 **16–20 分鐘**），緊接 CH2《紅隼名單》結尾（`CH2_082`「9 號碼頭，21:10。小心點，奧斯卡。」），採 **動態漫畫序幕 → 主賭廳工作站 → 藍廳門口羅許過場 → 藍廳對潮與異常偵測工作站 → 2304 室深夜收尾 Hub → 行動報告卡** 的完整電影結構：

1. **讀取 `ci_ch2_flags`（由 CH2 結算卡寫入 `localStorage`）**：
   - `sp2Tie: 'CRIMSON' | 'NAVY' | 'SELF'`（預設 `'CRIMSON'`；`SELF` 視同酒紅）：
     - 影響序幕第 1 格領帶回顧圖（`il_sp2_04_tie_crimson.png` vs `il_sp2_05_tie_navy.png`）；
     - 影響藍廳門口過場插畫（`il_sp3_03_roche_door_crimson.png` vs `il_sp3_03_roche_door_navy.png`）與藍廳遠景領帶色塊；
     - 觸發藍廳開場范德堡夫人專屬點評台詞（`CH3_056A` 酒紅 vs `CH3_056B` 深藍）。
   - `partnerCard: { lying: number; nervous: number; gut: number }`（預設 `{ lying: 4.0, nervous: 1.5, gut: 1.0 }`）：
     - 全程顯示於右欄可收合之「搭檔判讀卡」；
     - 於主賭廳 **H8（緊張的見習發牌員）** 自動亮起 `「他很緊張」1.5 倍` 形成戲劇衝突（人很緊張是真的，但牌不會因為她緊張而改變）；
     - 於藍廳問奧斯卡「夫人怎麼看我們？」時亮起 `「我就是知道」1.0 倍（沒有資訊）`。
2. **讀取 `ci_ch1_flags`（彩蛋承接）**：
   - 大賭廳三號桌發牌員正是 CH1 月台綠圍巾交貨人 **喬里・法爾克**（奧斯卡：「他昨天在月台上掉了一樣東西，我不想幫他想起是誰撿的。」）。
3. **產出 `ci_ch3_flags`（寫入 `localStorage`，供後續章節與檔案室回顧）**：
   - `reached20k: boolean`（主賭廳是否達 20,000）
   - `flaggedLuck: boolean`（是否正式標記藍廳勝率異常）
   - `vdbSuspicion: 0 | 1 | 2 | 3`（范德堡夫人懷疑階級）
   - `rapport: number`（固定取得 R1「七」與 R2「我的七還是妳的七」，章末 `>= 2`）
   - `blueNet: number`（藍廳最終淨贏額，參考局 `14000`）

---

## 2. 入口、全域型別與引擎整合

### 2.1 兩個入口皆須打通
1. **首頁「檔案室」**：在 `BUILD/game/src/phases/Cards.tsx` 將 `參・潮線` 狀態改為 `'playable'`（印章「已啟封」），更新欄位：
   - `place`: `'子午線號・大賭廳與藍廳'`
   - `rTopic`: `'條件機率與期望值 ・ 凱利風險控管 ・ binom.test / chisq.test 檢定 ・ lm() 迴歸與殘差異常偵測 ・ 累積概似比'`
   - `brief`: `'奧斯卡登上停泊在九號碼頭的子午線號。前半夜在大賭廳用算牌把五千翻成兩萬；後半夜進藍廳只想體面地輸給老夫人換取晚宴入場券，牌局卻怎麼喊都停不下連勝。'`
   - 同時更新 `PhysicalArchive` 封存卷宗底部的說明文案為「檔案仍待總部解密，目前開放卷宗第壹號《換座》、第貳號《紅隼名單》與第參號《潮線》。」並讓 `onLaunch(2)` 啟動 CH3。
2. **CH2 結算卡銜接**：在 `BUILD/game/src/chapters/ch2/Ch2Summary.tsx` 把底部文字「卷宗第參號《潮線》整理中」替換為明確主按鈕 **`[繼續下一章：參・潮線 ▸]`**，帶入本局 `sp2Tie` 與 `partnerCard` 直接進入 CH3！

### 2.2 全域引擎與型別最小擴充
- `data/types.ts`：`Speaker` 新增 `'VDB' | 'ROCHE' | 'NOOR' | 'DEALER' | 'OLDMAN' | 'HOSTESS'`；`Comms.tsx` 之 `SPEAKER_ZH` 補上：
  - `VDB: '范德堡夫人'`、`ROCHE: '羅許'`、`NOOR: '努兒'`、`DEALER: '見習發牌員'`、`OLDMAN: '韋斯特霍姆'`、`HOSTESS: '藍廳接待'`。
- `components/Media.tsx`：
  - `ASSET.portraitById` 支援 `'vanderbilt'`（`portrait_vanderbilt.png`）、`'roche'`（`portrait_roche.png`）、`'noor'`（`portrait_noor.png`）；
  - `PANEL_INFO` 註冊 `il_sp3_01_main_hall`、`il_sp3_02_eight_nine`、`il_sp3_03_roche_door_crimson`、`il_sp3_03_roche_door_navy`、`il_sp3_04_blue_room`、`il_sp3_05_lady_chip`、`il_sp3_06_deck_night`。
- `engine.tsx`：
  - `Phase` 新增：`'CH3_OPENING' | 'CH3_WS_MAIN' | 'CH3_CORRIDOR' | 'CH3_WS_BLUE' | 'CH3_HUB_EPILOGUE' | 'CH3_SUMMARY'`
  - `CH3_WS_PHASES = ['CH3_WS_MAIN', 'CH3_CORRIDOR', 'CH3_WS_BLUE']`（加入 `App.tsx` `COMIC_PHASES`）
  - `ComicSceneId` 新增：`'ch3_eight_nine' | 'ch3_roche_door' | 'ch3_lady_chip' | 'ch3_deck_msg'`
  - `GS` 新增 `ch3: Ch3State`（與 `ch2` 獨立隔離，換章 `reset()` 一併歸零）。
- `audio/AudioManager.ts`：新增純 Web Audio 合成音效 `glassTap(times: number)`（清脆水晶香檳杯被金屬戒指輕敲兩下的自然節拍，間隔略帶人手呼吸感 `0.58s`，無需外部音檔即可離線播放，供 B6 敲杯認牌使用！），以及輕微籌碼落桌聲 `chipClink()`。

---

## 3. 完整 6 階段演出與互動規格

所有 CH3 元件一律模組化建於 `BUILD/game/src/chapters/ch3/` 下。

### 階段 0｜`CH3_OPENING`（4 格非對稱動態漫畫序幕＋章節卡）
沿用 CH1／CH2 `ComicCell` 四格非對稱電影動態漫畫（可點擊／Space 推進，右上角常駐 `跳過序幕 ▸▸`）：
1. 格 1：CH2 結尾奧斯卡繫領帶定格（依 `sp2Tie` 顯示 `il_sp2_04_tie_crimson.png` 或 `il_sp2_05_tie_navy.png`）＋ `CH3_001`
2. 格 2：雨停後的九號碼頭「子午線號」三支煙囪與登船舷梯（`il_sp2_01_meridian_ship.png`）＋ `CH3_002`
3. 格 3：第五層大賭廳綠絨潮線桌俯角與籌碼（`il_sp3_01_main_hall.png`）＋ `CH3_003`
4. 格 4：2304 室攤開的藍色筆記本與剛滑出的索引卡「牌桌上的 O.」（沿用 `il_sp2_02_briefing_desk.png`）＋ `CH3_004`
5. 章節卡（停留 3.2s，可點擊提前結束）：`第三章 / 潮線 / TIDELINE / 11月20日 星期五 21:10 九號碼頭・子午線號`

### 階段 1｜`CH3_WS_MAIN`（上半場・大賭廳五號桌｜21:10–22:40）
- **掛載 `WorkstationShell`**，頂欄 `子午線號・大賭廳五號桌`，副標 `十一月二十日`，右欄 `SceneClock` 顯示軟即時時刻（`21:10` → `22:30`，旁註 `目標 20,000`），進度步驟 4 格：`壹 登船與規則`／`貳 算牌與凱利控管`／`參 敲杯與破兩萬`／`肆 藍廳對潮與稽核`。
- **左欄元件：`TidelineTable`（主賭廳模式）**：
  - 上方分頁切換：`實景監看`（袖扣攝影機與現場動態插畫）／`剩餘牌格`（1–9 九欄 × 4 張花色 錨・鷗・鐘・鑰，已開出變暗，當前潮高亮；即時顯示剩餘張數、`P(漲)/P(退)/P(平)`、目前籌碼與手數 `/24`）／`桌卡與筆記`（可隨時點閱實體紙感 `DOC-10 本桌規則`、`DOC-11 賠率表`、`DOC-12 牌桌上的 O.`）。
  - 寫 R 任務時遵循 `WorkstationShell` `COLS_WRITE`（`30fr 48fr 22fr`），確保 RStudio 上寫下看編輯區於 `1280×720` 零捲動完整可見。
- **核心節拍與互動（嚴格對齊 V2 SP3 固定牌盒 seed `22773` 與 Phase H 精煉節奏）**：
  1. **B1 登船與選桌**：`CH3_005`–`CH3_013`（舷梯門房認出奧斯卡給小費手法、提到藍廳發牌員努兒；米洛袖扣自動辨識上線；認出三號桌綠圍巾喬里・法爾克）→ 選桌三選一（A 五號見習生剛洗牌／B 一號已發 27 張未見／C 三號喬里被奧斯卡婉拒轉五號），皆流暢進入五號桌第一副新牌（選 B 多播 `CH3_015B`–`CH3_016B` 可交換性彩蛋）。
  2. **B2 規矩與死潮（蒙太奇 M0：H1–H2）**：`CH3_017`–`CH3_024`（奧斯卡教兩條規矩、自付座位費 100 押漲，開 4 贏 10、開 1 輸 100、連兩張死潮 1 → 重翻鐘 7；左欄牌格逐張自動變灰，籌碼 `4,910`）。
  3. **B3 第一個正數與暗語 R1「七」（H3–H7）**：
     - **【R 實作 1】不放回條件機率與期望值（H3，潮 7，剩 31 張）**：在 R 終端用剩餘牌向量 `rem_h3` 算出 `p_up = 8/31`、`ev_up = +0.0806`（小牌走了四張，第一次翻正！）。通過並三拍確認出圖後，玩家於右欄選 H3 注碼（參考小注 200 漲；若押大注觸發奧斯卡專屬吐槽）→ 開出鑰 3 輸掉，引出 `CH3_028`（「十次裡輸七次的注，這是那七次之一」）。
     - **H4 暗語 R1「七」**：`CH3_029`–`CH3_034`（艾達喊「七成」被奧斯卡制止，兩人定下暗語「七」！）→ 玩家選 H4 下注（參考小注漲 200，開 4 贏 60）→ **蒙太奇 M1（H5–H7）**：快速滾動三手籌碼並播 H6 見習發牌員算錯 100 奧斯卡退還她的經典溫暖細節（`CH3_035`–`CH3_039`，籌碼 `5,690`）。
  4. **B4 緊張的發牌員（H8–H10）**：
     - 見習生手抖，奧斯卡想押退 1,000；右欄亮起 **CH2 搭檔判讀卡「他很緊張 1.5 倍」** → 三選一（`A` 講機率「牌不知道她緊張」押漲 800／`B` 放行限注退 300／`C` 交給他退 1,000）→ 開出鑰 4（選 A 輸 800 演繹「好決定、壞結果」金句 `CH3_043A`–`CH3_044A`；選 B/C 贏錢）→ **蒙太奇 M2（H9–H10）** 兩手快轉（「照舊」）。
  5. **B5 韋斯特霍姆先生＆凱利陷阱（H11–H13）**：
     - **【R 實作 2】期望值最大 ≠ 該押最大（H11，潮 6，剩 23 張）**：H11 同時出現兩個正數 `EV漲 = +0.2246`（勝率 43.5%）、`EV平 = +0.4348`（勝率 13.0%，賠十）。玩家在 R 終端對比 `ev_tie`、`f_tie`（`0.0435`）與 `f_up`（`0.1484`），明白高賠率低勝率不該重壓！三拍出圖後完成 H11 下注（開錨 8 贏 +1,160）。
     - 老先生韋斯特霍姆坐下認出奧斯卡並開始跟注 → 三選一處理老先生（`A` 讓他跟／`B` 請他自己下／`C` 問筆記本記了什麼 → 「他記的是漲退，我記的是牌」）→ 蒙太奇 H12（開 7 輸）→ H13 可操作（潮 7 漲贏 +2,400，籌碼 `8,080`），老先生興奮擁抱奧斯卡，藍廳接待在欄杆邊現身！
  6. **B6 敲杯子聽覺認牌（H14–H17）**：
     - H14 潮 8 押漲 400，開牌瞬間老先生探身擋住袖扣攝影機（畫面切粗花呢紋，米洛：「它認得錨跟鷗，不認得花呢。」）。
     - 奧斯卡用戒指敲香檳杯 **兩下**（觸發 `audio.glassTap(2)`，並附視覺波紋與 `[重播敲杯聲]` 按鈕以兼顧靜音與無障礙玩家！）。
     - 玩家於右欄輸入點數 `1–9`：輸 `1/8/9` 立即邏輯反駁不接受；輸 `2` 正確進入 H15（平潮第一次翻正 `EV = +0.158`）；輸 `3–7` 先照錯值算，H15 開牌前老先生坐回位子，攝影機拍到真正的 `錨 2`，系統自動更正並觸發奧斯卡幽默吐槽 → 蒙太奇 M3（H16–H17，3 沒了，4 剩一張，籌碼 `7,180`）。
  7. **B7 八上面押漲（H18–H21，未達標加 H22）**：
     - H18（潮 3，三沒了不會平，可操作）→ 蒙太奇 H19（潮 4 大注贏，籌碼 `8,830`）。
     - **H20 高潮決策（潮 8，剩 14 張，四張 9 全在，`EV漲 = +1.321`）**：玩家下注並選說服句（`A` 九還有四張／`B` 三，賠七／`C` 方向是漲，大小你決定 → 改押 500）→ 展開 **全螢幕動態漫畫 `ch3_eight_nine`**（`il_sp3_02_eight_nine.png`）：翻出鑰 9，全桌炸開（+9,100，籌碼 `17,930`）！
     - H21（死潮 9 重翻 5，大注觸桌上限 5,000，開錨 9 再贏 +5,000 → **`22,930` 達標**！`SP3_REACHED_20K = true`）。若因前段保守未達 20,000，自動進 H22（潮 6，平潮 `EV = +1.200` 翻盤救命手，開鷗 6 中十倍！）；若 H22 仍未達標則走 fail-forward（藍廳接待同樣邀請：「船東請您到藍廳坐坐。」`SP3_REACHED_20K = false`）。

### 階段 2｜`CH3_CORRIDOR`（過場・藍廳門口的羅許｜22:45）
- 全螢幕動態漫畫 `ch3_roche_door`（依 `sp2Tie` 顯示 `il_sp3_03_roche_door_crimson.png` 或 `il_sp3_03_roche_door_navy.png`），中欄暫收、全場無任何數字，營造冷峻屏息對比：
  - `CH3_052`–`CH3_054`（羅許：「我們見過嗎？」奧斯卡：「我的長相很常見，先生。」羅許：「不。不常見。」並替奧斯卡拉開門；奧斯卡極輕：「他住過 412 號房，十一年。」）。
  - 三選一（`A` 問他認出你了嗎／`B` 在手牌紀錄加註「22:45 羅許，藍廳門口」／`C` 沉默等他）→ 門關上，進入藍廳！

### 階段 3｜`CH3_WS_BLUE`（下半場・藍廳對潮與 Base R 異常偵測四連擊｜22:50–00:30）
- **掛載 `WorkstationShell`**，頂欄 `子午線號・藍廳對潮`，副標 `十一月二十日`，左欄切換為 `BlueRoomTable`（深藍靜謐牆面與 `il_sp3_04_blue_room.png` 切換＋36 張剩餘牌格＋`預期勝場 / 實際勝場` 累積條＋`標記：勝率異常` 按鈕＋可選問奧斯卡「發牌員呢？／夫人呢？」），右欄上方顯示 **范德堡夫人 X5 懷疑表**（頭像 `portrait_vanderbilt.png`＋四段神情文字 `愉快 / 好奇 / 瞇眼 / 看穿`＋不露數字之漸變細線，滑鼠停在喊注鈕上即時預覽增減段！）。
- **開場與領帶承接**：范德堡夫人依 `reached20k` 與 `sp2Tie` 寒暄（`CH3_055`–`CH3_056A/B`），宣告「客人喊，主人接；每四手加注一次：1,000 → 2,000 → 3,000」。奧斯卡輕聲說「艾達，我想輸」，雙方敲定「喊弱邊，但不能低得離譜」。
- **藍廳 12 回合對潮（嚴格對齊 V2 SP3 固定牌盒 seed `116281` 與努兒偷看頂兩張機制）**：
  - **第一段 R1–R4（注額 1,000，不計時）**：
    - R1 潮 5 兩邊相等（艾達手碰放著二十面骰的抽屜卻沒打開：「兩邊一樣，你挑。」），玩家點喊漲或喊退。
    - R2–R4 逐回合喊注；若 R2 喊退輸了觸發經典笑點 `CH3_061`（「成功了」「恭喜你輸了一千」）；R3 努兒首次暗中發第二張（30fps 袖扣看不出）。R4 結束參考狀態：預期 1.41、實際 2、淨額 0、懷疑 24。
  - **第二段 R5–R8（注額 2,000；依 `timeMode`：`standard` 8 秒柔和微即時、`relaxed` 16 秒、`untimed` 不計時；逾時由奧斯卡依禮儀喊強邊）**：
    - R5–R8 怎麼喊弱邊都連贏！R6 觸發全劇金句 `CH3_065`（「艾達，我想輸。」「我知道。」「那牌為什麼不知道？」）。
    - R7 起累計尾機率 `< 5%`，`預期／實際` 旁亮起細線，玩家可按 `標記：勝率異常` 釘上便利貼，也可點 `問奧斯卡：發牌員呢？` 取得關鍵觀察「努兒每張牌前都會用拇指壓一下牌頂」。
    - **【R 實作 3】（R8 結算後，23:45）單邊二項檢定 `binom.test()`**：
      - 奧斯卡疑惑「艾達，妳的格子是不是壞了？」，艾達在 R 終端對前 8 回合跑 `binom.test(obs8, n8, p = p_bar8, alternative = "greater")`（參考局 `obs8 = 6, n8 = 8, p_bar8 = 0.3369 → p.value = 0.0208 < 0.05`），確認這不是正常波動！
    - **SC3-06 動態漫畫 `ch3_lady_chip`（`il_sp3_05_lady_chip.png`）**：范德堡立起籌碼旋轉：「你在讓我嗎，林德先生？」三選一（`A` 承認／`B` 禮儀擋／`C` 反問）。
  - **第三段 R9–R12（注額 3,000）**：
    - R9 贏、懷疑升至 54 轉「瞇眼」；R10 努兒頂兩張都不贏，奧斯卡終於輸三千真心喊「太好了！」；R11–R12 努兒再發兩次第二張，參考局結束：12 回合贏 9 次、淨贏 **`+14,000`**、預期 `4.04`、懷疑 `72`（旗標 2）。
    - 范德堡起身約明天中午一點翡翠廳午餐（依淨額決定誰請客）並說出四段道別句之一。
- **SC3-07 洗手間與異常稽核三連擊（00:20–00:30）**：
  - 奧斯卡在洗手間開水龍頭報帳（`CH3_075` 依淨額正／零／負播放，參考局「我這輩子最不想贏的一萬四」），接著誕生 **暗語 R2「我的七還是妳的七」**（三選一 `A/B/C`），並於 00:30 收到銀托盤上的 **船長晚宴邀請卡（DOC-13）**！
  - 若尚未標記勝率異常，提供最後一次標記選擇。
  - 隨後進入本學期統計課程壓軸三連擊（均在工作站 RStudio 終端完成，每題三拍暫停出圖）：
    - **【R 實作 4】藍廳精確尾機率與主賭廳公平對照（`binom.test` + `chisq.test` + Poisson-binomial 分布）**：計算藍廳 12 回合精確右尾機率 `p_pb = 0.003718`（千分之四！），並用 `chisq.test` 驗證主賭廳 21 手對照組（`p = 0.7980`，0 警告）完全公平，暖紙繪出藍廳 0–12 勝分布長條圖（9–12 勝以酒紅標示）。
    - **【R 實作 5】簡單線性迴歸 `lm()` 與殘差異常偵測（`table_audit` 12 場賭桌總帳）**：米洛拉出子午線號近五晚 12 場牌局的預期與實際勝場，艾達以 `lm(obs_wins ~ exp_wins, data = table_audit)` 配適迴歸線、計算 `residuals(fit)` 與標準化殘差 `z_res`，一舉抓出唯一超過 3 個標準差的極端離群值——第 12 筆 `藍廳(今晚・努兒)`（`res = +3.93`, `rstandard = +3.07`）！暖紙繪出散佈圖＋迴歸實線＋公平對角虛線＋酒紅圓點標記異常桌。
    - **【R 實作 6】終極收網：努兒發第二張模型累積概似比（`cumprod` / `prod` → `LR = 24.80`）**：結合奧斯卡對努兒拇指的觀察，將公平勝率 `p_call` 與努兒偷看牌頂兩張的精確模型 `q_noor` 逐回合相除並用 `cumprod()` 串起 12 回合累積證據倍數，最終衝上 **`24.80 倍`**（證據支持努兒放水比公平發牌強近 25 倍），完美呼應 CH1／CH2 的概似比主軸，替三章故事畫下無懈可擊的句點！

### 階段 4｜`CH3_HUB_EPILOGUE`（深夜 2304 室 2.5D 收尾｜00:40）
100% 重用 CH1／CH2 的 2304 室 2.5D 視差辦公室（雨夜窗外雨絲嚴格在拱窗後方）：
- 燈光壓暗一半，米洛（`npc_milo_tech.png` 或沙發區熱點）趴著打盹喃喃自語「十四張裡四張」；
- 可互動熱點：**米洛（可選）**、**情報牆（查看新釘上的船長晚宴邀請卡截圖與便利貼「週日 21:00」）**、**工作站螢幕便利貼（若已標記）**、**咖啡機（必經）**；
- 走到咖啡機前（「水箱是空的」），手機震動展開 **全螢幕動態漫畫 `ch3_deck_msg`**（`il_sp3_06_deck_night.png`：子午線號夜色甲板照片＋奧斯卡簡訊「艾達，今晚服務不錯。」）；
- 走向電梯下樓（或結束探索）進入 `CH3_SUMMARY`！

### 階段 5｜`CH3_SUMMARY`（行動報告卡＋匯出 `sp3_session.R`）
- 沿用 CH1／CH2 實體檔案紙視覺風格：
  - 頂部大字奧斯卡一句話（由劇本 `CH3_095A/B/C` 播放）；
  - 三格關鍵數字卡：主賭廳最終籌碼（與固定牌盒重演對照說明）、藍廳公平尾機率 `0.37%`（預期 4.04 vs 實際 9）、迴歸異常殘差＆努兒模型 `LR = 24.80`；
  - 展開完整評價（三欄：`行動結果`／`判斷品質`／`分析品質`，規則對齊 V2 SP3 §4）；
  - 提供 **`[複製本局 R 腳本]`** 與 **`[下載 sp3_session.R]`**（內嵌 `rem_h3`、`rem_h11`、`blue8`、`blue12`、`main21`、`pb_blue`、`table_audit` 與 R1–R6 完整運算＋出圖，送入本機 `Rscript.exe` 4.3.1 必須 **exit 0、0 warning**！）。

---

## 4. Base R 直譯器擴充與 6 階漸進式任務規格

### 4.1 `rmini.ts` 與 `PlotPane.tsx` 必要擴充（純 TS，100% 向下相容 CH1／CH2）
1. **公式運算子 `~`**：
   - `rmini.ts` 詞法層已含 `'~'`；於 `BIN_BP` 加入 `'~': [2, 3]`（最低結合力），求值回傳 `{ t: 'formula', lhs: string, rhs: string }`（加入 `RVal` 聯集，或在 `lm()` 中以 NSE 直接解析 `y ~ x` AST 節點，同時支援 `lm(y ~ x, data = df)` 與 `lm(df$y ~ df$x)`！）。
2. **新增內建 Base R 函式**：
   - `prod(x)`（連乘積）與 `floor(x)`、`ceiling(x)`、`cor(x, y)`。
   - `binom.test(x, n, p = 0.5, alternative = "two.sided" | "greater" | "less")`：精確二項檢定，回傳具 `p.value`、`estimate`、`statistic`、`parameter`、`conf.int`（Clopper-Pearson 95% CI）與標準 R `pretty` 摘要之 `RList`。
   - `chisq.test(x, p = ...)`：單維適合度卡方檢定（支援 `p` 機率向量，若未給預設均勻）與二維列聯表卡方檢定，回傳具 `statistic`、`parameter`、`p.value`、`expected`、`residuals` 與標準 R `pretty` 摘要之 `RList`（以高精度上尾卡方分佈計算，與 R 4.3.1 誤差 `< 1e-12`）。
   - `lm(formula, data)`：簡單線性迴歸 OLS，回傳具 `coefficients`（具名 `c("(Intercept)", xname)`）、`residuals`、`fitted.values`、`r.squared`、`adj.r.squared`、`sigma`、`df.residual`、`rstandard`（內部供 `rstandard(fit)` 使用）與 `pretty` 之 `RList`（標記 `cls: 'lm'`）。
   - `coef(fit)`、`residuals(fit)`（別名 `resid(fit)`）、`fitted(fit)`、`rstandard(fit)`；擴充 `summary(fit)` 遇到 `lm` 物件時印出標準 R 迴歸係數表（Estimate, Std. Error, t value, Pr(>|t|), R-squared）。
   - `abline(...)` 擴充：除 `h =`、`v =` 外，新增支援 `abline(fit)`（從 `lm` 物件讀取截距與斜率）與 `abline(a = 0, b = 1)`（或位置參數 `abline(0, 1)`）！
3. **`PlotPane.tsx` 新增圖層**：
   - 新增 `ABLineSpec { k: 'abline'; a: number; b: number; color: string; lty: number }`，在圖框 `[xlim[0], xlim[1]] × [ylim[0], ylim[1]]` 內精準裁切並繪製迴歸線與公平對角參考線。

### 4.2 6 階漸進式 Base R 任務定義（`BUILD/game/src/chapters/ch3/tasks.ts`）

每個任務皆支援 `blocks`（預設，每格 ≤ 3 個帶中文白話非爆雷副標積木）／`cloze`／`free` 三模式，**靜默載入 `setup`、三拍暫停確認後才跑 `after` 出圖**，並對常見誤區給出專屬偵探回饋：

| ID | 劇情時點 | 初始環境變數 | 核心空格（積木 2–3 格） | 精確檢核值（參考局） | `after` 暖紙繪圖 |
|---|---|---|---|---|---|
| **R1** | 主賭廳 H3（潮 7，剩 31 張） | `rem_h3` (1–9 剩餘張數), `ranks <- 1:9` | `p_up <- sum(rem_h3[⟦cond⟧]) / sum(rem_h3)` (`ranks > 7`)<br>`ev_up <- p_up * 3 - p_down - ⟦half⟧ * p_tie` (`0.5`) | `p_up = 8/31 = 0.2581`, `ev_up = +0.0806`（漏平潮或寫 1 給專屬提醒） | H3 三種下注期望值並排長條圖（漲 `+0.081` / 退 `-0.091` / 平潮 `+0.065`）＋ `abline(h = 0)` |
| **R2** | 主賭廳 H11（潮 6，剩 23 張） | `rem_h11`, `p_up11`, `p_dn11`, `p_ti11`, `f_up11 = 0.1484` | `ev_tie <- ⟦pay⟧ * p_ti11 - 1` (`11`)<br>`f_tie <- ev_tie / ⟦div⟧` (`10`) | `ev_tie = +0.4348`, `f_tie = 0.0435`（遠小於 `f_up11 = 0.1484`，解釋為何不該押平潮） | 漲 vs 平潮「期望值與凱利比例」雙列長條圖 |
| **R3** | 藍廳 R8 後（23:45） | `blue8` (8×3 實際前 8 回合) | `p_bar8 <- ⟦fn⟧(blue8$p_call)` (`mean`)<br>`bt8 <- ⟦test⟧(obs8, n8, p = p_bar8, alternative = "greater")` (`binom.test`) | 參考局 `exp8 = 2.6949, obs8 = 6, bt8$p.value = 0.020768 < 0.05`（動態依玩家實際 R1–R8 檢核） | 前 8 回合「公平預期 vs 實際勝場」對照長條圖 |
| **R4** | 洗手間 SC3-07（00:20） | `blue12`, `pb_blue` (0–12 精確分布), `k_vals <- 0:12`, `main_obs`, `p_main` | `p_pb <- sum(pb_blue[⟦tail⟧])` (`k_vals >= obs_blue`)<br>`ct_main <- ⟦chi⟧(main_obs, p = c(p_main, 1 - p_main))` (`chisq.test`) | 參考局 `p_pb = 0.003718`（千分之四！）、`ct_main$p.value = 0.79801`（主賭廳公平，0 warning！） | 藍廳公平勝場 0–12 機率分布長條圖（`k >= obs_blue` 標酒紅色） |
| **R5** | 洗手間 SC3-07（總帳稽核） | `table_audit` (12 場賭桌：11 場公平＋今晚藍廳努兒) | `fit <- ⟦mod⟧(obs_wins ~ exp_wins, data = table_audit)` (`lm`)<br>`res <- ⟦res_fn⟧(fit)` (`residuals`)<br>`outlier_idx <- ⟦idx_fn⟧(abs(res))` (`which.max`) | `coef = (1.7893, 0.8117)`, `outlier_idx = 12`（藍廳努兒 `res = +3.9314`, `z_res = +2.818`, `rstandard = +3.074`） | **全章代表圖 1：12 場賭桌散佈圖＋`abline(fit)` 迴歸線＋公平線 `abline(0, 1, lty = 2)`＋酒紅圓點與標籤鎖定「藍廳(努兒)」** |
| **R6** | 洗手間 SC3-07（終極定案） | `blue12`（含公平 `p_call`、努兒偷看頂兩張精確 `q_noor` 與 `win`） | `lr_step <- ifelse(blue12$win == 1, ⟦win_lr⟧, (1 - blue12$q_noor) / (1 - blue12$p_call))` (`blue12$q_noor / blue12$p_call`)<br>`cum_lr <- ⟦cum_fn⟧(lr_step)` (`cumprod`) | 參考局 `total_lr = 24.7979`（`24.80` 倍！動態依玩家實際藍廳回合檢核） | **全章代表圖 2：12 回合累積概似比走勢折線圖＋`abline(h = 1, lty = 2)` 公平基準線** |

---

## 5. Python／R 雙重驗證規格（`BUILD/stats_py/` & `BUILD/stats_r/`）

Claude Code Max 須同步建立並通過以下雙重驗證：
1. **`BUILD/stats_py/sp3_model.py` ＋ `test_sp3_model.py`**：
   - 以 `fractions.Fraction` 精確重算主賭廳固定牌盒（seed `22773`）全部 21＋3 手機率、期望值、三分搜尋 Kelly `f*`、注碼與籌碼（H21 = `22,930`）；
   - 以 `fractions.Fraction` 精確重算藍廳固定牌盒（seed `116281`）12 回合努兒發第二張邏輯、動態 Poisson-binomial 分布與尾機率（R8 `0.018793`、R12 `0.003718`）、F7 信念更新 `q_noor` 與累積概似比（`24.797902`）；
   - 計算 `table_audit` 12 場 OLS 迴歸係數、殘差、`z_res`、`rstandard` 與 `R²`，以及 `binom.test`、`chisq.test` 參考數值；
   - 產出 `BUILD/game/public/data/sp3_truth.json`、`BUILD/stats_py/sp3_py_check.csv`、`BUILD/stats_r/table_audit.csv`、`BUILD/stats_r/blue12_ref.csv`；
   - 單元測試（至少 15 項 pytest）全數通過。
2. **`BUILD/stats_r/verify_sp3.R`**：
   - 只用 Base R 4.3.1 獨立讀取 CSV 重算全表，設 `options(warn = 2)` 強制零警告，產出 `sp3_r_check.csv` 與 `sp3_cross_check.csv`，**最大誤差 `< 1e-12`**。

---

## 6. 美術資產規格（Wave 8：A34–A43）

詳見 `BUILD/contracts/ASSET_MANIFEST.json` v1.6：
- 肖像 3 張（1:1）：`A34 portrait_vanderbilt.png`（71 歲范德堡夫人）、`A35 portrait_roche.png`（50 末卡西米爾・羅許）、`A36 portrait_noor.png`（藍廳發牌員努兒）
- 插畫 7 張（16:9）：`A37 il_sp3_01_main_hall.png`（大賭廳五號桌俯角）、`A38 il_sp3_02_eight_nine.png`（H20 八上面的九高潮）、`A39 il_sp3_03_roche_door_crimson.png` & `A40 il_sp3_03_roche_door_navy.png`（藍廳門口的羅許雙領帶變體）、`A41 il_sp3_04_blue_room.png`（藍廳對潮遠景）、`A42 il_sp3_05_lady_chip.png`（范德堡立轉籌碼特寫）、`A43 il_sp3_06_deck_night.png`（奧斯卡甲板夜景照片）
  - （註：Wave 8 共 10 張 A34–A43，前端皆以 `MediaImage` 載入，入庫前優雅紙感佔位零 404，入庫後 `npm run build` 自動掃描入冊。）

---

## 7. Claude Code Max 交件前強制驗收門檻（對齊 DESIGN_LOCK 12 條預檢紅線）

1. `npm --prefix BUILD\game run build`：**0 TS 錯誤、0 chunk 警告**。
2. 零 AI 視覺掃描：全新檔案中 `border-l`（文字裝飾線）、`//`（UI 假科技標籤）、彩色 Emoji、過飽和橘色 **全部為 0**；全部可見文案與劇本中破折號 `——` / `—` 與禁用詞（櫃檯／行李員／霍芬／奧斯塔文／七樓）**全部為 0**。
3. 真實 R 4.3.1 重跑：`verify_sp3.R` 誤差 `< 1e-12`；分別匯出 CH3「最佳線（主賭廳達標＋藍廳弱邊標記）」與「替代線（H8 放行＋混入掩護喊注）」的 `sp3_session.R`，送入本機 `C:\Program Files\R\R-4.3.1\bin\Rscript.exe` 執行 → **exit 0、0 warning**。
4. CH1 與 CH2 零回歸，且 `CH2 結算卡 → 繼續下一章：參・潮線` 與 `首頁檔案室 → 參・潮線` 兩條入口皆可正常讀取 `ci_ch2_flags` 並全程通關至 `CH3_SUMMARY`。
