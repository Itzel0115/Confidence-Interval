# SP6 BUILD SPEC v1.0 — 《信賴區間》CH6《子午線》實作合約（含終章《燙平的報紙》）

> **適用對象**：Claude Code Max（唯一遊戲程式碼與 Python／R 驗證腳本擁有者）
> **製作總管 & 獨立 QA**：Google Antigravity
> **最高憲法**：凡實作 CH6 必須 100% 遵守 [DESIGN_LOCK.md](DESIGN_LOCK.md) 的 **7 大鎖定鐵律**與 **12 條預檢紅線**（零 `border-l`、零 `//` UI 標籤、零彩色 Emoji、主角一律顯示「艾達」、奧斯卡 **54 歲**、處長賴納 **62 歲**、米洛 **27 歲**、芬克 **58 歲**、范德堡夫人 **71 歲**、銀鬚羅許 **58 歲**、薩賓娜 **39 歲**、達斯克 **38 歲**、佩爾 **33 歲**、塞爾溫上校 **56 歲**、克羅爾 **50 歲**；**全劇嚴禁「櫃檯／行李員／霍芬／奧斯塔文／七樓／薇拉」與任何破折號**；正宗 RStudio 上寫下看＋靜默 setup＋三拍暫停節奏；74px 獨立字幕帶；1280×720 零捲動零裁切；無 R 任務時中欄收起 `76fr 24fr` 電影寬屏、寫 R 時自動展開 `30fr 48fr 22fr` 三欄 RStudio）。
> **平行零衝突邊界（Overnight Parallel Isolation）**：
> 本章由獨立 Claude Code 視窗與 CH5、Wave 10、Wave 11 **平行實作**。為確保 0% 檔案衝突，實作 CH6 時**嚴禁修改任何共用殼層或跨章共用檔**（不得改動 `App.tsx`、`engine.tsx`、`Cards.tsx`、`types.ts`、`Comms.tsx`、`Media.tsx`、`AudioManager.ts`、`rmini.ts`、`entries.ts`、`vite.config.ts`、`V2/`、`BUILD/contracts/`）。
> CH6 僅可新建／維護以下專屬路徑，並匯出獨立可掛載根元件 `<Ch6Chapter />` 與接線手冊 `BUILD/game/src/chapters/ch6/INTEGRATION.md`：
> 1. `BUILD/stats_py/sp6_model.py`、`BUILD/stats_py/test_sp6_model.py`（及產出 `sp6_py_check.csv`）
> 2. `BUILD/stats_r/verify_sp6.R`（及產出 `sp6_r_check.csv`、`sp6_cross_check.csv`）
> 3. `BUILD/game/public/data/sp6_truth.json`（由 `sp6_model.py` 產出）
> 4. `BUILD/game/public/data/ch6_script.json`（由 `BUILD/contracts/ch6_script.json` 原封不動同步）
> 5. `BUILD/game/src/chapters/ch6/*`（自包含完整終章，直接重用既有的 `WorkstationShell`、`useRLab`、`useEngine`、`audio`、`MediaImage`、`OscarPortrait`、`ComicCell`，並在內部定義 `type Ch6Speaker = Speaker | 'SELWYN' | 'KROLL'` 與 `CH6_SPEAKER_ZH`，無需改動 `types.ts` 或 `rmini.ts`！）

---

## 1. 定位、全線旗標收束與結局規格（Grand Finale Lock）

CH6《子午線》（實玩約 **24–28 分鐘**）是全六章長篇諜報統計劇的總高潮與終章收束：時間從 **11 月 22 日（週日）17:30 船長晚宴前夕**，一路推進到 **23:48 子午線號越過防波堤**，並直接銜接融合自 V2 CH7 的 **終章尾聲《燙平的報紙》（01:40 審查簽結 → 02:14 薩賓娜「加權？」→ 七天後 21:00 奧斯卡帶著燙平的報紙與提奧多登場 → 四行片尾結語與全劇總結算卡）**，為《信賴區間》劃下完整句點。

### 1.1 讀取跨章旗標（由 `localStorage` 讀入，皆備完整參考預設值供檔案室直開）
1. **讀取 `ci_ch5_flags`（CH5 產出）**：
   - `hasFrontDoorCode: boolean`（預設 `false`；取得 R4「前門」時為 `true`）：6E 第三回合前門時窗風險 `r_3A` 由 `0.10` 降為 `0.05`，且最佳 20 面權重變為 `7/7/6`（保證上限 `0.3425`）。
   - `note: '水' | '水。每一次。' | '她也看得到'`（預設 `'水。每一次。'`）：6E 揭露習慣模型時顯示艾達從抽屜取出的原便條字串。
   - `rapport: number`（預設 `3`）。
   - `kestrelMimic`（仿製係數，參考值同 GT §4.1，確保每張賓客卡 0–3 筆分數與真值一致）。
2. **讀取 `ci_ch4_flags`（CH4 產出）**：
   - **`habit: { W, nW: 6, S, nS: 5, D, nD: 4 }`**（參考預設 `W=5, S=4, D=3`）：**本章 6E 首次向玩家揭露！** 薩賓娜以此計算拉普拉斯平滑 `theta = (k+1)/(n+2)`（參考 `0.750, 0.714, 0.667`）決定第一回合守哪個出口，並在面板展示三回合習慣排名。
3. **讀取 `ci_ch2_flags`（CH2 產出）**：
   - `sp2Tie: 'CRIMSON' | 'NAVY' | 'SELF'`（預設 `'CRIMSON'`）：決定終章尾聲提奧多與奧斯卡「領帶」三段專屬搞笑彩蛋台詞！

### 1.2 產出 `ci_ch6_flags`（寫入 `localStorage`）
```ts
export interface Ch6Flags {
  complete: true
  plan: Record<'K' | 'D' | 'P' | 'V' | 'R' | 'W', number> // 6A 補登代幣配置（總和 <= 5）
  krollFlagged: boolean
  vdbFlagged: boolean
  collapseTier: 'ROUT' | 'COLLAPSE' | 'REMEDY' | 'SAFETY_NET'
  discovered6C: boolean
  driveFirstTry: boolean
  exitRoute: 'FRONT_DOOR' | 'SUPPLY_DOOR' | 'PILOT_LADDER' | 'VDB_LAUNCH' | 'SWIM'
  rolledDie: boolean
  dieValue: number | null
  sabineReply: 'WEIGHTED' | 'CUSTOM' | 'SILENT'
  subGrades: Record<'6A' | '6B' | '6C' | '6D' | '6E', { outcome: 'A'|'B'|'C'; judgment: 'A'|'B'|'C'; analysis: 'A'|'B'|'C' }>
}
```

---

## 2. 自包含元件介面（Zero-Conflict Contract）

`BUILD/game/src/chapters/ch6/index.ts` 對外匯出單一根元件：
```tsx
export interface Ch6ChapterProps {
  onExitArchive: () => void
}
export function Ch6Chapter(props: Ch6ChapterProps): JSX.Element
```
- **內部狀態機**由 `Ch6Chapter` 自行以 React `useState` 管理：`OPENING | ACT_6A | ACT_6B | ACT_6C | ACT_6D | ACT_6E | EPILOGUE | SUMMARY`。
- **圖片路徑規範**：Wave 11 包含 2 張新肖像（`portrait_selwyn.png`、`portrait_kroll.png`）與 8 張 16:9 插畫（`il_sp6_01_pier_boarding.png` 至 `il_sp6_08_ironed_paper.png`，由 Window 4 平行生圖）。所有既有角色肖像（奧斯卡、艾達、米洛、賴納、芬克、范德堡、羅許、薩賓娜、達斯克、佩爾）皆已在庫。`ch6/Plates.tsx` 須內建 `onError` 靜默降級紙感／剪影 SVG 備援，確保圖檔未到位前 100% 可玩零報錯、到位後自動亮起！
- **薩賓娜 6E 通訊框美學**：6E 薩賓娜切入無線電時，右欄頭像框採冷灰色細框與空白名牌（不畫炫技入侵特效），忠實重現 V2 的靜謐壓迫感。

---

## 3. 五大高潮段＋終章尾聲互動規格（極簡高質感、一眼看懂）

所有工作站段落直接掛載 `WorkstationShell`，頂欄進度 5 格：`壹 下毒配置`／`貳 晚宴示範`／`參 清除競速`／`肆 硬碟對齊`／`伍 另一把椅子`。嚴守 **無 R 時 `COLS_WIDE`（`76fr 24fr`）寬屏、寫 R 時 `COLS_WRITE`（`30fr 48fr 22fr`）三欄 RStudio**。

### 階段 0｜`OPENING`（4 格動態漫畫序幕＋章節卡）
1. 格 1：九號碼頭舷梯燈下，奧斯卡穿著沒用蒸氣燙平的白襯衫登船（`il_sp6_01_pier_boarding.png`）＋ `CH6_001`
2. 格 2：船長餐廳水晶燈與長桌全員剪影（`il_sp6_02_captains_table.png`）＋ `CH6_002`
3. 格 3：事務長室黑暗機架 R-2 六盞閃爍的綠燈（`il_sp6_05_server_rack.png`）＋ `CH6_003`
4. 格 4：九樓無線電室窗內一手按著耳機的剪影（`il_sp6_06_sabine_radio.png`）＋ `CH6_004`
5. 章節卡：`第六章 / 子午線 / THE MERIDIAN / 11月22日 星期日 17:30 九號碼頭・子午線號`

### 階段 1｜`ACT_6A` — 下毒配置盤（17:30–20:05｜X11＋R1）
- 左欄 `PoisonPlannerPanel`（清爽卡片盤）：
  - **5 個可自由加減的 GV-7 補登代幣**（第 6 筆依 DOC-27 會轉週一人工審核，鎖定上限 5）。
  - **8 張賓客卡**（一眼看懂基準分 `s0`、跨 `0.80` 所需成功筆數 `need`、傷害權重 `w` 與身分資料狀態）：
    - `O 奧斯卡`（固定 `0.978`，羅許示範品，不補登）
    - `K 克羅爾`（保全主管，`s0=0.006`, `need=3` → `0.839`, `w=5`）
    - `D 達斯克`（少校，`s0=0.095`, `need=1` → `0.896`, `w=3`）
    - `P 佩爾`（新創執行長，`s0=0.354`, `need=1` → `0.978`, `w=2`）
    - `V 范德堡夫人`（`s0=0.010`, `need=3` → `0.870`, `w=3`；17:52 夫人來電主動提供生日「三月二日」後解鎖！）
    - `S 塞爾溫上校`（灰階不可得：簽到表上只簽了一個 `S`）
    - `R 羅許`（船東，`s0=0.063`, `need=1` → `0.846`, `w=1`；標註「若被標，6C 薩賓娜開工延遲僅 20 秒！」）
    - `W 安德烈（侍酒師）`（`s0=0.002`, `need=∞`，3 筆僅 `0.574` 跨不過 `0.80`，但 0.50 門檻會跨！）
  - **底部三項即時精確指標條**（每次點擊 `+`/`-` 毫秒級精確列舉全部 `<= 32` 組合）：`崩盤機率 P(m>=2 且 D>=5)`、`期望傷害 E[D]`、`潰散機率 P(D>=8)`，並提供快捷一鍵範例對比（參考推薦 `克3+達1+佩1`：`0.941 / 8.15` vs 陷阱 `全押克5`：`0.000`）。
  - **寫 R1**：用 `pbinom` 驗算克羅爾 `n=3,4,5` 的跨線機率（`0.729, 0.9477, 0.9914`）與參考配置 `克3+達1+佩1` 的崩盤機率 **`0.9412`** 與期望傷害 **`8.145`**，徹底對照「全押克羅爾 `m=1` 崩盤機率是 `0`」的結構盲點！
  - 送出批次 → 20:00 灰鷗同步回條逐行彈出（FIXED 參考種子下佩爾第 1 筆逾時失敗 `u=0.0965 < 0.10`，克羅爾 3/3 與達斯克 1/1 皆成功 → 仍達 `D=8, m=2` 潰散！）。

### 階段 2｜`ACT_6B` — 船長晚宴與現場示範（21:00–21:48｜X12＋R2）
- 左欄 `DinnerDemoPanel`：頂部 16:9 插畫（`il_sp6_02_captains_table.png` → 克羅爾被標切換 `il_sp6_03_kroll_doorway.png` → 潰散切換 `il_sp6_04_dinner_collapse.png`），下方電影感跑馬燈逐一顯示 7 位掃描結果（奧斯卡、克羅爾、達斯克、佩爾、范德堡、塞爾溫、羅許）與右上角 `傷害 D / 荒謬人數 m` 計數。
- **克羅爾被標時的標誌性戲劇瞬間**：跑馬燈跳出 `巴斯蒂安・克羅爾 0.839 [標記]`，全場環境音瞬間壓低 6 dB，門邊的克羅爾轉過頭只喊出一個字：「林德。」隨後羅許當場解職克羅爾。
- **寫 R2（現場盤算與補救評估）**：在晚宴現場或補救窗口用 Base R 核算目前 `m` 與 `D`、檢查門檻若改 `0.50` 是否增加新被標者、以及過度補救（已崩盤還按 `I2` 導致 6C 準備時間少 30 秒且多清紀錄）的代價。
- 三張現場提詞／補救按鈕：`I1 替被冒犯的賓客說一句 (+1 傷害)`、`I2 建議羅許手動重新同步 (重抽失敗筆，但 6C d0 減 30 秒)`、`I3 質疑門檻為何從簡報 0.50 調成 0.80`。若玩家配置失誤未崩盤，觸發安全網（范德堡夫人公開離席退出競價）。

### 階段 3｜`ACT_6C` — 清除競速（21:48–22:02｜X13＋R3）
- 示範崩盤後薩賓娜回九樓查帳！米洛要趁她打開檔案前把補登紀錄逐筆回滾（看起來像很久以前退掉的票；范德堡夫人若被標會自己作證故不必清除）。
- **寫 R3（資訊意外度與最優佇列）**：先用 `-log(s0, base = 2)` 算出各被標對象的資訊意外度（克羅爾 `7.38 bits` > 達斯克 `3.40 bits` > 佩爾 `1.50 bits`；羅許被標則羅許第一），算出薩賓娜的真實開檔順序與米洛清除總時間常態近似機率 `pnorm((O_mean - T_mean) / sqrt(var_T + var_O))`（參考局 `0.865`，精確模擬 `0.855`）。
- 左欄 `CleanupRacePanel`：
  1. 玩家拖動／上下按鈕排好米洛清除佇列（預設「依現在分數」是錯的，應改為「依薩賓娜開檔順序」，參考局為 `K1, K2, K3, D1`）；
  2. 啟動雙軌競速時間軸（提供「標準即時」與「節拍步進」無障礙切換）：上軌米洛回滾進度（第 2 位固定遇索引鎖 `+30s`）、下軌薩賓娜開檔倒數（`d0 = 180s`）；
  3. 玩家手握 **2 張拖延卡**（各暫停薩賓娜 `25–45s`，參考局 `35.5s` 與 `31.9s`；注意 `t = 100–140s` 克羅爾坐在旁邊吃巧克力甜點不能發動！）。參考局 `K3 222.4s <= 247.4s`、`D1 286.3s <= 391.8s` 完美不被發現！

### 階段 4｜`ACT_6D` — 六台硬碟時移對齊（22:05–22:18｜X14＋R4）
- 奧斯卡潛入事務長室面對機架 R-2（插畫 `il_sp6_05_server_rack.png`＋紙本轉錄卡 **DOC-29**：`A 監視連續寫入`、`B 賭場`、`C 無線電室 S.H.`、`D 每 10 秒自檢`、`E 無線電室 S.H.`、`F 客房`；C 與 E 貼紙完全相同，拔任何一槽都會發警報到九樓！）。
- 左欄 `DriveAlignPanel`：
  - 6 條硬碟事件點陣軌（A–F，聚焦比對 B/C/E/F），疊加薩賓娜查詢事件（藍色＝**原始訂位表查詢 raw**、灰色＝**快取查詢 cache**）；
  - 一顆清晰 **`[僅看原始資料查詢 raw]` / `[看全部查詢 all]`** 切換鈕 ＋ 時移滑桿 **`tau`（0.00–4.00 秒，步長 0.05）**，即時刷新每台硬碟吻合筆數 `M` 與 **Ochiai 吻合度 `M / sqrt(n_call * n_q)`**！
  - 經典陷阱揭曉：在 `[全部查詢]` 下誘餌硬碟 **E = `1.000`**（查詢日誌每筆都閃！），但切到 `[僅看原始資料查詢]` 後 **C = `0.926`（`6 / sqrt(7*6)`，`tau = 2.2s`）** 完勝 **E = `0.745`（`5 / sqrt(9*5)`）**！
- **寫 R4**：用 Base R 計算並繪製 C 與 E 在「全部查詢」與「僅原始查詢」下的 Ochiai 比較柱狀圖，親自鎖定主硬碟 **C**。
- 指定硬碟拔出（若誤拔 E 觸發 90 秒補救再拔 C）→ 九樓陣列警報響起 → 22:24 兩艘拖船提早解纜！

### 階段 5｜`ACT_6E` — 另一把椅子、二十面骰與防波堤（22:24–23:48｜X15＋R5＋R6）
- 22:24 拖船汽笛響起，子午線號離岸倒數（插畫 `il_sp6_06_sabine_radio.png`）。右欄亮起冷灰色空白頭像框——薩賓娜切入頻道：**「妳就是另一把椅子。」**
- **第一回合（22:30）＋R5**：
  - 艾達翻開抽屜便條（顯示 `ci_ch5_flags.note` 原字串），系統首次亮出 CH4 默默記錄的 `habit` 計數（參考 `往水邊 5/6, 員工通道 4/5, 往下 3/4`）！
  - 米洛攔截到保全頻道區碼 **「B 區」**（出口 `1A`、`1C` 在 B 區，`1B` 在 D 區）。
  - **寫 R5**：用拉普拉斯平滑 `(k+1)/(n+2)` 算出 `theta = (0.750, 0.714, 0.667)`、三出口習慣分數（`1A = 0.357, 1B = 0.071, 1C = 0.024`），再以先驗 `P(1A)=0.8, P(1B)=0.1, P(1C)=0.1` 加上「B 區」情報做貝氏更新 → **`P(守 1A) = 0.889, P(守 1C) = 0.111, P(守 1B) = 0`**！
  - 選出口 `1A / 1B / 1C`（選 `1B` 完美通過）。
- **第二回合（22:48）「她讀我」**：
  - 薩賓娜切走頻道，只在攝影機裡派人慢慢走過 2A 誘餌路線：「妳在讀我的部署。那讀讀這個。」
  - 左欄顯示精簡 **層級思考對照表**（無論你多想一層，都掉回她可能守的三列之一；她實際守你第一回合所選的「排名」——參考局守 `2B`）。
  - 選 `2A / 2B / 2C`（若遇接觸，觸發克羅爾在船員餐廳吃巧克力甜點沉默看著、奧斯卡禮貌遞回對講機脫身的經典戲碼！）。
- **第三回合（23:04）「權重與二十面骰」＋R6**：
  - 艾達從抽屜拿出二十面骰：「她猜得到我，猜不到骰子。」奧斯卡輕笑：「擲吧。相信我。我在安布拉十四年，沒對客人說過這三個字。」
  - **寫 R6（極小化極大混合策略）**：用 Base R 算出 `a = 0.8 - r`（`0.70, 0.75, 0.65`，有 R4 時 `r_3A = 0.05`）、理論最佳混合權重 `p_star = (1/a) / sum(1/a)` = `(0.332, 0.310, 0.358)` 與理論保證上限 **`0.335`**，對比單押任一出口最壞 **`0.800`** 與 20 面骰 **`7/6/7`** 的保證上限 **`0.3475`**，繪製三種守法下失敗率柱狀圖！
  - 左欄三條權重滑桿（總和鎖定 20 面，即時彩色著色 1–20 展開條＋「保證上限」大字儀表＋可選勾選「19、20 重擲」）→ 點擊 **`[擲出二十面骰]`**（或空白鍵／Enter，帶流暢 2D 滾骰動畫與木桌滾動音效，薩賓娜聽見問：「那是什麼聲音？」）→ 參考局擲出 **4 → 主舷梯前門**（插畫 `il_sp6_07_gangway_exit.png`；若抽中攔截或錯過時窗則觸發「范德堡夫人小艇」或「這雙鞋是義大利的」跳海補救！）。
  - 23:18 奧斯卡跳上九號碼頭：「九號碼頭，在下雨。」→ 23:48 子午線號光點緩緩越過防波堤。

### 階段 6｜`EPILOGUE`（終章尾聲《燙平的報紙》｜01:40 → 七天後 21:00）＋`SUMMARY`
1. **01:40 2304 室簽結**：賴納簽下停止 GV-7 與 39 名外勤 14 日輪調令（DOC-30）；芬克轉身停步：「柯倫小姐，下次請在凌晨四點以前發現。……還有，那顆骰子，我不會寫進報告裡。」
2. **02:14 未知來源彈窗**：螢幕暗下，右下角靜靜浮出一個沒有署名的冷灰小窗：**`加權？`**。玩家可按送出預設 **`加權。`**、自訂回覆（上限 20 字）、或選擇不回；三秒後兩行字不留痕跡地消失。
3. **七天後 21:00《燙平的報紙》**：黑幕字卡 `七天後` → 亮起 `il_sp6_08_ironed_paper.png`（窗外細雨，桌上平展著一份燙平的報紙與兩把椅子）。奧斯卡走進 2304 室，提奧多拄著拐杖隨後現身：「我錯過什麼了嗎？」（依 `sp2Tie` 播三段領帶彩蛋！）。最後兩人站在窗前：「我還會回港區嗎？」「十次裡三次。」「很慷慨。」「我四捨五入了。」「妳會記得這四天嗎？」「我有紀錄。」「那不是我問的。」「……我知道。」
4. **片尾四行白字結語** → **`SUMMARY` 全六章總結算與行動報告**：
   - 分頁切換 6A–6E 五張小卡＋總卡＋「搭檔默契」頁（顯示所有解鎖暗語與奧斯卡訊息）；
   - `[匯出 sp6_session.R]`（Base R 4.3.1 `options(warn = 2)` 零警告可重跑）；
   - `[返回檔案室]`。

---

## 4. 漸進式 Base R 課程題綱（R1–R6，100% 相容既有 `rmini.ts` 與 Base R 4.3.1）

所有題目嚴格使用 `rmini.ts` 既有內建函式（`pbinom`, `dbinom`, `log(..., base = 2)`, `pnorm`, `sqrt`, `sum`, `max`, `min`, `which.max`, `which.min`, `barplot`, `plot`, `abline`, `round`, `c`），完全不必更動 `rmini.ts`！

| 題號 | 子段 | 統計主題 | 預載資料物件 | 參考解法核心（Base R） | 預期核心數值 |
|---|---|---|---|---|---|
| **R1** | 6A | 二項跨線機率與期望傷害 | `guests`（6 列：`id, need, w, s0`） | `p_k <- 1 - pbinom(2, c(3, 4, 5), 0.9); pK <- p_k[1]; pD <- 0.9; pP <- 0.9; p_collapse <- pD*pP + pK*(2*0.9*0.1); exp_dmg <- 5*pK + 3*pD + 2*pP` | 克羅爾 `n=3,4,5`：`0.729, 0.9477, 0.9914`；`p_collapse = 0.9412`；`exp_dmg = 8.145` |
| **R2** | 6B | 現場傷害核算與門檻靈敏度 | `demo_tbl`（7 列賓客：`id, score, w, absurd`） | `flag80 <- demo_tbl$score >= 0.80 & demo_tbl$absurd == 1; m80 <- sum(flag80); D80 <- sum(demo_tbl$w[flag80]); barplot(demo_tbl$score, names.arg = demo_tbl$id, ylim = c(0, 1)); abline(h = c(0.50, 0.80), lty = 2)` | 參考局 `m80 = 2`, `D80 = 8`（已潰散，不需 I2） |
| **R3** | 6C | 資訊意外度與清除期限常態近似 | `audit_tbl`（被標者之 `id, s0`） | `bits <- -log(audit_tbl$s0, base = 2); p_safe_k <- pnorm((250 - 220) / sqrt(675 + 66.6667))` | 克羅爾 `7.38 bits` > 達斯克 `3.40 bits`；第一期限及格機率近似 `0.8648` |
| **R4** | 6D | 時移對齊與 Ochiai 吻合度 | `ochiai_tbl`（4 列 B,C,E,F：`drive, m_all, n_call, n_all, m_raw, n_raw`） | `och_all <- ochiai_tbl$m_all / sqrt(ochiai_tbl$n_call * ochiai_tbl$n_all); och_raw <- ochiai_tbl$m_raw / sqrt(ochiai_tbl$n_call * ochiai_tbl$n_raw); barplot(och_raw, names.arg = ochiai_tbl$drive, ylim = c(0, 1)); abline(h = 0.90, lty = 2)` | 全部：`E = 1.000 > C = 0.756`；僅原始：**`C = 0.926 > E = 0.745`**！ |
| **R5** | 6E R1 | 拉普拉斯習慣模型與貝氏區碼更新 | `habit_k`, `habit_n`, `prior_r1`（`0.8, 0.1, 0.1`）, `lik_B`（`1, 0, 1`） | `theta <- (habit_k + 1) / (habit_n + 2); post_r1 <- (prior_r1 * lik_B) / sum(prior_r1 * lik_B); barplot(post_r1, names.arg = c("1A","1B","1C"), ylim = c(0, 1))` | `theta = (0.750, 0.714, 0.667)`；`post_r1 = (0.889, 0.000, 0.111)` |
| **R6** | 6E R3 | 極小化極大混合策略與二十面骰 | `r_win`（`c(0.10, 0.05, 0.15)` 或有 R4 時 `0.05`） | `a <- 0.8 - r_win; p_star <- (1 / a) / sum(1 / a); v_star <- 1 / sum(1 / a) + sum(p_star * r_win); p_die <- c(7, 6, 7) / 20; worst_die <- max(p_die * a + sum(p_die * r_win)); barplot(p_die * a + sum(p_die * r_win), names.arg = c("守3A","守3B","守3C"), ylim = c(0, 0.9)); abline(h = c(v_star, 0.80), lty = 2)` | `p_star = (0.332, 0.310, 0.358)`；`v_star = 0.335`；`7/6/7` 保證上限 **`0.3475`**（對比單押 `0.800`） |

---

## 5. Python／R 雙重驗證規格（容差 `< 1e-12`）

1. **`BUILD/stats_py/sp6_model.py`**：
   - 嚴格實作 V2 SP6 §3.4 全部公式與固定隨機種子：
     - 6A：紅隼分數函數、8 位賓客 `0–3` 筆分數表、全部 462 種配置精確枚舉（崩盤機率、期望傷害、潰散機率、期望清除筆數、Pareto 前沿判定）、FIXED 串流 `default_rng([20261122, 98, code(g), n, 0])`（驗證 `u(P,1) = 0.0965 < 0.10` 且與槽序無關）。
     - 6B：I1/I2/I3 規則與重抽串流 `default_rng([20261122, 98, code(g), n, 1])`（驗證 `u(P,1,retry) = 0.8528`）。
     - 6C：意外程度 `-log2(s0)`、`d0` 公式、FIXED 串流 `default_rng([20261122, 3])` 抽 `X, S, A` 驗證 `K3 = 222.4 <= 247.4`、`D1 = 286.3 <= 391.8`、常態近似 `0.8648`。
     - 6D：定稿查詢與喊閃時間表、滑動時移 `tau`（0.00–4.00, 步長 0.05）匹配容許 `±0.3s`，精確驗證 `C raw = 0.926 (6/sqrt(42))`、`E all = 1.000`、`E raw = 0.745`、`C all = 0.756`。
     - 6E：拉普拉斯 `theta`、三回合習慣分數與 6 組 `habit` 映射表、R1 貝氏 `0.889/0/0.111`、R3 理論極小化極大 `p* = (0.332, 0.310, 0.358)`, `V* = 0.335`, 薩賓娜 `q* = (0.336, 0.380, 0.285)`、無 R4 (`7/6/7 -> 0.3475`) 與有 R4 (`7/7/6 -> 0.3425`)、FIXED 串流 `default_rng([20261122, 8])` (`u2=0.1881`, `die=4`, `u3=0.5127`) 與 `default_rng([20261122, 8, 3])` (`v3=0.9644 -> 3C`)。
   - 輸出 `BUILD/game/public/data/sp6_truth.json` 與 `BUILD/stats_py/sp6_py_check.csv`（至少 100 列涵蓋 V01–V25）。
2. **`BUILD/stats_py/test_sp6_model.py`**：至少 25 項 pytest 單元測試覆蓋全部 V01–V25（含槽序不變性、全押克羅爾崩盤 0、侍酒師 0.50/0.80 邊界、6C 單卡／錯序失敗、6D 誘餌陷阱、6E R4 變體與反習慣 `0/6, 0/5, 0/4` 邊界）。
3. **`BUILD/stats_r/verify_sp6.R`**：
   - 純 Base R 4.3.1（零外部套件），`options(warn = 2)` 獨立重算全部 6A–6E 解析與查驗指標，產出 `sp6_r_check.csv` 與 `sp6_cross_check.csv`，斷言 `max_abs_diff < 1e-12`！

---

## 6. 美術資產規格（Wave 11，詳見 `ASSET_MANIFEST.json` v1.9）

Wave 11 共 **10 張**（**2 張新 1:1 肖像＋8 張 16:9 敘事插畫**，編號 **A60–A69**）：
- **2 張新肖像（嚴格鎖定 30° 朝左 3/4、雙眼可見、右後側琥珀光、斜筆灰青底）**：
  1. `A60` `portrait_selwyn.png`：塞爾溫上校（56 歲，寡言銳利的軍情系神秘買家，深灰軍官風毛呢大衣與高領）
  2. `A61` `portrait_kroll.png`：巴斯蒂安・克羅爾（50 歲，子午線號保全主管、前安布拉大飯店夜班守衛，寬肩剛毅平頭、深色保安西裝）
- **8 張 16:9 敘事插畫**：
  3. `A62` `il_sp6_01_pier_boarding.png`：九號碼頭雨夜舷梯燈下，精瘦大衣剪影從容登船
  4. `A63` `il_sp6_02_captains_table.png`：船長餐廳水晶燈與港口夜景長桌全員剪影
  5. `A64` `il_sp6_03_kroll_doorway.png`：餐廳門邊寬肩保全主管克羅爾剪影，臉緩緩轉向長桌
  6. `A65` `il_sp6_04_dinner_collapse.png`：晚宴潰散瞬間，有人起身離席、唯有主位銀鬚船東靜靜摺起餐巾
  7. `A66` `il_sp6_05_server_rack.png`：事務長辦公室昏暗伺服器機架 R-2，六格抽取盒微小綠燈與蹲著觀察的剪影
  8. `A67` `il_sp6_06_sabine_radio.png`：九層無線電室舷窗內，三聯冷光螢幕與一手按著耳機的女性剪影
  9. `A68` `il_sp6_07_gangway_exit.png`：主舷梯緩緩收起、距碼頭半公尺，大衣剪影踏上雨夜九號碼頭，遠方兩艘拖船汽笛起霧
  10. `A69` `il_sp6_08_ironed_paper.png`：七天後 2304 室雨夜終幕，工作站旁多出一把椅子，桌上平整放著一份燙平的報紙與一顆二十面骰

---

## 7. 交件自檢清單（Window 2 完成後必須逐項確認）
1. `C:\Users\ACER\AppData\Local\Programs\Python\Python311\python.exe -m pytest BUILD/stats_py/test_sp6_model.py` 全過。
2. `C:\Program Files\R\R-4.3.1\bin\Rscript.exe BUILD/stats_r/verify_sp6.R` exit 0、`warn = 2` 零警告、`max_abs_diff < 1e-12`。
3. 獨立跑 `sp6_session.R` 樣本腳本（模擬 R1–R6 匯出結果）於 Base R 4.3.1 `options(warn = 2)` exit 0、零警告。
4. `npx --prefix BUILD\game tsc --noEmit` 0 錯誤（未動任何共用檔！）。
5. 禁用詞掃描 `BUILD/game/src/chapters/ch6/`：`border-l`、`//` UI 標籤、`——`、`—`、`櫃檯`、`行李員`、`霍芬`、`奧斯塔文`、`七樓`、`薇拉`、彩色 Emoji 皆為 **0**。
6. 撰寫 `BUILD/game/src/chapters/ch6/INTEGRATION.md`，清楚列出隔日接線所需的幾行 import、新 Speaker 補入與路由對照。
