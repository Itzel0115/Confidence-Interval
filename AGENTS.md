# 《信賴區間》｜製作與交接

> **每次開工先讀這一頁，收工更新「目前交接」。** 這是製作人、ChatGPT 與 Claude Code 共用的第二輪紀錄。新對話從這裡接手。製作人最新決定優先。下文含劇透。

**新對話入口**　讀完目前交接，接著看 [第二輪創作指南](CREATIVE_GUIDE.md) 的共通準則與本批試讀連結。製作人把 3.0 留在原對話，3.1 起每階段另開。預設同場 2～3 張成批交 Studio，Claude Code 並行整合正式遊戲，ChatGPT 集中驗收。交接只在本頁更新，指南只在創作方向或工作方式改變時修訂。

## 目前交接

<a id="ch6-fix1-report-20261220"></a>
### CH6 修正 1 回報（2026-12-20）

**Antigravity · 依 `CH6_FIX1_Claude.md`，在 worktree `D:\Projects\Statsoft_final_wt\ch6`、分支 `round2/ch6-all`（從 `770c149` 往下）完成全部 14 項修正（F1～F14）、8 張新圖匯入與 A140f 椅子前景切割、檢查更新、雙解析度與減少動態 12 輪實打及 CH2–CH5 辦公室對話驗收。五筆本地提交：`87fbf73`（台詞補丁 F1）、`712bf8e`（匯入 A153～A157、A159～A161、切出 A140f 並更新 `ASSET_MANIFEST.json`／`media_manifest.json`／`ch6_art_parts.py`）、`f543dbf`（實作 F2～F14 畫面與分支，新增 `Die3D.tsx` 與 `Ch6BustStage.tsx`）、`8ce2575`（`checks/ch6-all.ts` 更新與新增兩項檢查）、`8fa0a5c`（`BUILD/qa/round2_ch6_fix1/` 全套截圖、量測、劇本回放與 R 實跑紀錄）。HEAD `8fa0a5c`，未合併、未推遊戲分支；主資料夾 `D:\Projects\Statsoft_final`、共用元件（`components/`、`engine.tsx`、`rlab/`）、其他章節、`core.ts`、`tasks.ts`、`dice.ts`、`flags.ts`、`sp6_truth.json` 一個位元組都未動；附件未提交。**

| 項目 | 目前狀態與最後使用的座標／參數 |
| --- | --- |
| F1～F3　台詞與分支 | ✅ **F1**：於 worktree 執行 `CH6_apply_patch.py --root .`，僅 `lines.ts` 改 1 句（`CH6L_6C_NONE` →「她翻得到的全是舊票，我們沒有要撤的。」），`--check` 通過（84 改字、3 換講者、9 停播、93 新增，共 190 筆）。<br>✅ **F2**：`Act6B.tsx` 拿掉 `CH6L_6B_I1_EARLY` 與 `pendingI1`；「替被認錯的人說一句」（`remedy-I1`）在有人被認錯前（`shown.m === 0`）鎖住（`disabled`），副標照舊；有人被認錯後解鎖並照舊播 `CH6L_6B_I1`（`run1` 實測認錯前 `disabled=true`、克羅爾被認錯後 `disabled=false`）。<br>✅ **F3**：`Act6E.tsx` 第二回合被攔改為 `run.demo?.fl.includes('K') && run.tier !== 'SAFETY_NET'` 才播 `CH6_029_R2_KROLL`，其餘播 `CH6L_6E_R2_PLAIN`（`run2` `SAFETY_NET` 撞到實測走 `R2_PLAIN`）。 |
| 新圖匯入（第 5 節） | ✅ 從 `CH6_FIX1_art\` 原樣複製 8 張：`portrait_andre.png`（A153）、`bust_teodor_ep.png`（A154）、`bust_oscar_ep_crimson.png`（A155）、`bust_oscar_ep_navy.png`（A156）、`bust_ada_smile.png`（A157）、`bust_fink_ep.png`（A161）進 `public/assets/portraits/`，`ch6_ada_hand_open_A159.png`（A159）、`ch6_die_texture_A160.png`（A160）進 `public/assets/ch6/`；未匯入 `備用_portrait_teodor.png`（A158）；無任何 `bust_{oscar,teodor,fink}_calm.png`。`ASSET_MANIFEST.json` 增補 A140f 與 8 筆（`total_assets: 178`），`media_manifest.json` 更新至 183 檔。 |
| F4　場三海爾坐進椅子 | ✅ 擴充 `BUILD/tools/ch6_art_parts.py --chair-front`，依單子原圖 1672×941 椅背與扶手多邊形切出羽化 `1.5px` 透明圖 `ch6_radio_chair_front_A140f.png`。於 `Act6C.tsx` 抽成共用 `RadioRoomComposite`（同原點同縮放三層：A140 → A141 `translateX(-3.3%)` → A140f），場三全幅、賽跑裁切版面與場五 F14 共用。 |
| F5　場二餐廳銀幕 | ✅ `Act6B.tsx` 改用單一多邊形 `clip-path: polygon(50.75% 19.45%, 83.06% 17%, 83.18% 49.1%, 54.16% 49.4%, 53.74% 46.76%, 52.9% 43.36%, 51.94% 39.74%, 50.75% 38.47%)` 貼齊銀幕並沿羅許頭髮裁開；鋪暖白投影底 `#E9E2D0`（漸層 0.92～0.95）與外圍淡光暈 `drop-shadow(0 0 14px rgba(233,226,208,0.28))`，移除 `mixBlendMode: 'screen'`；內文區 `left: 55.0%, top: 19.6%, width: 27.2%, height: 28.8%`，深藍灰字 `#222D36`／長條 `#4C5E6E`，被認錯與門檻線改酒紅 `#8C2420`／`#9E2B26`，`text-[12px]` 七行完整容納。`CH6_010` 之前維持原畫不鋪底；`il_sp6_04` 未疊分數未動。 |
| F6　場四六顆硬碟 | ✅ `Act6D.tsx` 採五段水平拉伸 A138（原檔 `0/529/618/1573/1689/2172` → 左緣 `25.9%/33.7%/44%/67%/77.6%`、寬 `7.8%/10.3%/23%/10.6%/7.1%`，相鄰重疊 `+1px` 防細縫；格高 `18.5%`、上緣 `8.3%/21.1%/33.8%/46.5%/59.1%/71.6%`）。字母牌進左窗（盒內 `left: 5.9%, top: 42.4%, w: 6.3%, h: 17.6%`）、燈孔維持正圓（`left: 92.6%, top: 50.8%, w: 2.5%`）、紙標籤貼於橫把右方與燈孔左側（`left: 70.8%, w: 19.2%`，1280×720 六張全完整）。手（A139／A139g）以 `(55.5%, 100%)` 放大 `1.02`、垂直位移 `SLOT_TOP[i] - 46.5%`，上三格微轉 `-6°/-4°/-2°`（原點 `55.5% 56%`）並加底緣漸層遮罩；握住時硬碟放大 `1.04`＋陰影，抽走時手與硬碟前半段維持不透明（`opacity: [1, 1, 0]`）同步往右下移出露出 A137 空格。 |
| F7　船剖面剪影與去黑邊 | ✅ `Stage6.tsx` 抄寫 `ch4/ShipCutaway.tsx` 的 `WALK`／`STAND`／`maskStyle`（不跨章匯入）：奧斯卡象牙色 `#F2ECE0` 走路四格（走時每 150ms 換格、停用第一格、減少動態不換格）、海爾酒紅 `#9E4F4C` 站姿、保全鐵灰 `#8B969E` 站姿、范德堡夫人 `#9A92B4` 站姿＋小艇輪廓（座標 `(215, 794)`）。身高為層高七成、腳貼 `DECK_BAND` 下緣；名字小牌貼側邊同層（有路線標或同層相鄰時自動置左防重疊）；防波堤幕奧斯卡移出船身位移動畫，固定站於九號碼頭。第一回合改為兩終點各站一個保全剪影（`x+28`）、區名「B 區・兩個保全」只標一次在上方中點（`minY - 56`），1280×720 零重疊。背景以 `overflow-visible` 鋪滿夜空 `#141C21` 與海面 `#10181C` 並對 A113 上下邊做柔邊遮罩，徹底消除上下黑邊。 |
| F8　場六立體二十面骰 | ✅ 移除 SVG 六邊形 `D20` 與 A143，新增 `Die3D.tsx`（Canvas 2D 正二十面體、各面取 A160 不同區塊仿射貼圖、法線暖燈明暗＋高光、象牙色襯線數字隨面透視、細舊金稜線、四元數對準停點面朝鏡頭）。捏著時以 A159 空手蓋在骰子上方，骰子中心初值 `(55.3%, 49.3%)` 經目視微調至 `(54.6%, 47.2%)`、canvas 框寬 `9.4%`（實際球徑約畫面寬 `8.1%`），慢晃；按擲出後手 0.35s 往右下收走，骰子落桌彈兩下（`audio.chipClink()`）、動態大小與模糊桌面影子，1.24s 停在目標面，再等 `0.3s` 才亮結果牌與色條格；勾選重擲且命中 19／20（或 `?ch6r3=19` 實測）先落 19 標「19・重擲」再跳起滾第二次；60 秒沒擲手與骰子同步往右下收走不滾；減少動態直接顯示停點面。`dice.ts` 邏輯未動。 |
| F9　酒紅資料夾材質 | ✅ `Epilogue.tsx` `WineFolder` 保持原形狀與位置，面與標籤耳改貼 `ch6_die_texture_A160.png`（佐微暗角與細黃銅框）。 |
| F10　安德烈頭像 | ✅ `Plates.tsx` `Ch6PortraitId` 加 `'andre'`（名字「安德烈」、身分「侍酒師」）；`Stage6.tsx` `STRIP_PORTRAIT` 加 `W: 'andre'`、`CH6_NAMES` 加 `ANDRE: '安德烈'`；`Ch6Shell.tsx` `SPEAKER_PORTRAIT` 加 `ANDRE: 'andre'`。名牌列、名牌翻開卡與場一大卡均已顯示 `portrait_andre.png`。 |
| F11　七天後進辦公室半身對話 | ✅ 於 `ch6/` 自寫 `Ch6BustStage.tsx`（不動共用 `DialogueStage`），僅套用於 `room` 幕（`CH6_039`～`044A`），電梯／第一眼／推報紙／兩張椅子不疊半身。`039`～`039B` 左提奧多（`cropTop: 0.82, scale: 1.02`）、右奧斯卡（`NAVY` 用 `bust_oscar_ep_navy`，`CRIMSON` 與 `SELF` 用 `bust_oscar_ep_crimson`，`cropTop: 0.74, scale: 0.96`，手中報紙完全不入鏡）；`039B` 後提奧多左退、艾達左進（`bust_ada_calm`，`scale: 1.08`），`044A` 原位無縫換 `bust_ada_smile`（同 `key="VERA"` 與同寬高零跳動）。名字小牌沿用既有稱呼（字級 `≥ 12px`）。 |
| F12　01:40 半身對話 | ✅ `Epilogue.tsx` `office` 幕背景改唯讀借用 `assets/office/bg_office_room_clean.png`（`brightness(0.56) saturate(0.84)`＋暗角）；左上加時間小牌「11月23日 01:40」（無地點）；左艾達（`bust_ada_calm`）、右賴納（`bust_rainer_calm`，`scale: 1.04`）與芬克（`bust_fink_ep`，初值 `0.78` 經目視微調至 `scale: 0.85` 平衡視線與頭大小）輪流；DOC-30 延至 `CH6_037F` 才浮現在兩人中上方（`top-[11%]`）並留至該幕結束。 |
| F13　深藍領帶覆色 | ✅ `Epilogue.tsx` `first` 幕於 `1672×941` 同步縮放容器內，當 `f.tie === 'NAVY'` 時以精準領帶多邊形 `948,614 992,616 998,634 990,666 982,682 992,704 998,738 994,772 976,818 956,856 942,868 924,800 922,756 936,712 948,682 946,654 940,628` 疊加 `mix-blend-mode: color`（初值 `#1E4A84` 偏亮，目視調整為低飽和復古海軍藍 `#243448`）＋ `multiply`（`#1A2634` `0.45`）與 `blur(0.9px)` 柔邊，零溢色且與油畫筆觸融合。 |
| F14　場五海爾畫面 | ✅ 右欄 `HaierFrame` 改以 `height: 185%; left: 50%; top: 50%; transform: translate(-74%, -43%)` 置中頭與肩膀；主畫面 `CH6_024`～`024B` 顯示左裁放大 `1.58×`（`transformOrigin: '0% 50%'`）的 `il_sp6_06`（僅留拖船、海面、船殼與儀表，窗內短髮人不入鏡）；`CH6_025` 起淡入換成 F4 三層無線電室 `RadioRoomComposite`，`025D` 變暗照舊。 |
| 檢查與建置 | ✅ `checks/ch6-all.ts` 重算第 1 項指紋（`CH6L_6C_NONE` → `035f2754`）、第 2 項停播改 9 句、第 3 項同步 F2／F3 條件、新增第 9 項（確認無 `bust_{oscar,teodor,fink}_calm.png` 且 8 張新圖與 `media_manifest.json` 齊全）與第 10 項（確認 `Act6E.tsx` 無程式六邊形骰子）。`tsc -b --noEmit` 0 錯誤；`npm run check` **157 項全部通過**；`npm run build` 成功（183 檔）；`BUILD/stats_py` `pytest` **255 項全過**。 |
| 實打與目視驗收 | ✅ 截圖與紀錄存於 worktree `BUILD/qa/round2_ch6_fix1/`：12 輪（`run1`、`run2`、`run3`、`pilot` 雙解析度 1280×720／1920×1080，`run2r` 減少動態，`swim`、`supply`、`reroll` 1280×720），全部 **0 錯誤**（僅 `run2r` 有 framer-motion 開發版減少動態提示）、全部 **610 張截圖零捲動**（`pageScrollX/Y = 0`）、雙解析度四組台詞與順序完全一致（127 / 135 / 109 / 54 句）、**12 份匯出 `sp6_session_*.R` 經 R 4.3.1 `Rscript --vanilla` 全數 exit 0**。第 8 節清單每一項（F4～F14、拔 C 與拔 B 伸手／握住／半抽、骰子捏／滾／停／重擲／逾時／減少動態、三條領帶路線與 room 換人、01:40 賴納／芬克／DOC-30）皆實拍並逐張目視驗收通過。另拍 CH2～CH5 辦公室對話截圖（`other_chapters/`，0 錯誤）並確認 `media_manifest.json` 零命中 `bust_{oscar,teodor,fink}_calm.png`。 |
| 照退路做的 | ① `Ch6BustStage.tsx` 依 F11 規格沿用共用 `DialogueStage` 的稱呼（含奧斯卡「外勤」），因此在 `checks/ch6-all.ts` 第 7 項僅針對 `Ch6BustStage.tsx` 放行「外勤」（比照 `CH6_021D` 放行「薩賓娜」），並將名字小牌副標設為 `12px` 符合本章字級下限。<br>② `CH6` 劇本與 `lines.ts` 中安德烈沒有獨立說話句（`CH6_008_W`、`CH6L_6B_ANDRE` 講者皆為奧斯卡），仍照 F10 將 `ANDRE: 'andre'` 接進 `Ch6Shell.tsx` 的 `SPEAKER_PORTRAIT` 與 `Stage6.tsx` 的 `CH6_NAMES`，名牌列、名牌翻開卡與場一大卡皆已實拍驗證 `portrait_andre.png`。<br>③ `other_chapters/` 實拍 CH2～CH5 辦公室對話（皆為 `DialogueStage` 實圖截圖，其中 CH2～CH5 開場自動對話為艾達與米洛，另以 `media_manifest.json` 檢查與單元檢查第 9 項雙重保證 `bust_{oscar,teodor,fink}_calm.png` 不存在，故奧斯卡／提奧多／芬克於 CH2～CH5 必走原 `portrait` 路徑不變）。 |
| 沒做 | 依第 10 節：結算卡 1280×720 下半部留白、共用元件內小於 12px 的字、英文欄位、合併回 `main`。 |
| 待審 | **程式畫／視覺合成項目**：① `Die3D.tsx` Canvas 2D 立體二十面骰（A160 材質貼圖、暖燈法線明暗、襯線數字與舊金稜線）及落桌彈跳影子；② `Act6E.tsx` 勾選重擲落到 19／20 時短暫顯示的提示牌字樣「`19・重擲`」／「`20・重擲`」；③ `Epilogue.tsx` 深藍領帶多邊形覆色（`#243448` `color`＋`#1A2634` `multiply`）與 `WineFolder` 貼 A160 材質；④ `Stage6.tsx` 夫人的小艇 SVG 小艇輪廓與剪影高度／位置；⑤ `Ch6BustStage.tsx` 各角色裁切比例與芬克 `0.85` 縮放。 |
| 下一棒 | 請製作人檢視 `BUILD/qa/round2_ch6_fix1/` 截圖或在 worktree `D:\Projects\Statsoft_final_wt\ch6`（`round2/ch6-all` HEAD `8fa0a5c`）試玩複驗，確認無需再調後再決定合併。 |

<a id="producer-1220-ch6-fix1"></a>
### 製作人決定｜2026-12-20　CH6 修正 1：畫面修正與新圖

**Claude 對話版整理，製作人看過 `round2/ch6-all`（`770c149`）的截圖後逐項決定。** 修正單是製作人本機專案根目錄的 `CH6_FIX1_Claude.md`，附 `CH6_FIX1_art\`（九張新圖和示意、參考圖），都未追蹤。繼續在 worktree `Statsoft_final_wt\ch6`、分支 `round2/ch6-all` 做，還不合併。

- **台詞改兩處**　`CH6L_6C_NONE` 改成「她翻得到的全是舊票，我們沒有要撤的。」（只有夫人被認錯那一路也走這句）。`CH6L_6B_I1_EARLY` 停播：有人被認錯以前，「替被認錯的人說一句」鎖住。停播從 8 句變 9 句。
- **分支改一處**　`CH6_029_R2_KROLL` 只在克羅爾被停職、場三請他吃過甜點那一路播，其他播 `CH6L_6E_R2_PLAIN`。
- **畫面**　海爾坐進椅子（椅背和扶手蓋回她前面）；餐廳銀幕鋪淺色投影底；六顆硬碟照 GPT 驗收頁的五段拉伸鋪滿格子；船剖面上的人照第四章用剪影；場五主畫面不再出現舊圖裡短髮的那個人。
- **骰子**　不用程式畫。用空手的圖（A159）和手繪的酒紅材質（A160）做會滾的立體二十面骰。酒紅資料夾也貼同一張材質。
- **新圖**　安德烈頭像 A153；提奧多半身 A154；奧斯卡半身酒紅 A155、深藍 A156；艾達微笑 A157；芬克半身 A161（從方形頭像去背）。提奧多方形頭像 A158 先備用。半身圖用第六章專用檔名（`_ep`），不叫 `bust_*_calm`，免得第二到五章自動換圖。
- **場七**　01:40 和七天後進辦公室那一段改用半身對話。讓奧斯卡自己挑領帶的那一路用酒紅。深藍那一路，電梯口那張大圖的領帶用程式蓋成深藍。
- **下一棒**　Claude Code 照 `CH6_FIX1_Claude.md` 做完，回報寫回本頁；製作人看完再決定合併。

<a id="ch6-all-claude"></a>
### CH6 全章回報（2026-12-20）

**Claude Code · 依 `CH6_ALL_Claude.md`，在 worktree `D:\Projects\Statsoft_final_wt\ch6`、分支 `round2/ch6-all`（從本機 `main` 的 `9c9c624` 開）做，主資料夾和其他 worktree 一個檔案都沒碰。十二個提交：`d738baf` 套台詞（只有兩份 `ch6_script.json` 與 `lines.ts`，照 `CH6_apply_patch.py`）、`0f68e2b` 匯入 A128～A148、`2834e7b` 共用三樣＋場一＋場二、`654181a` 場三、`522a06f` 場四、`088e47f` 場五＋場六、`6a73c14` 場七、`576c053` 用語清查、`750f869` 檢查、`780613d` QA 用的掛鉤、`770c149` 截圖與驗收紀錄。HEAD `770c149`，沒合併、沒推遊戲。** 台詞一個字都沒動：`--check` 是改字 84、換講者 3、停播 8、新增 93，全部定稿、兩份一致（劇本 146 筆、`lines.ts` 44 筆）。判定、計分、統計沒動：`core.ts` 跟 `9c9c624` 只差註解和前門的地名（`ROUTE_ZH['3A']` 改「前門・四層登船口」）；R1～R6 在 23 組輸入、grade6A～E 在 2,848 組輸入上的結果跟 `9c9c624` 一樣（指紋 `b9b2b0e2`、`d6b08bfb`）；`sp6_truth.json` 沒動。唯一改的是單子要的場六隨機：骰子、她守哪個門、攔不攔得到改成真的隨機，`?ch6r3=骰子,v3,u3` 可以指定。`ci_ch6_flags` 欄位沒變。共用元件、`engine.tsx`、`rlab/`、`data/types.ts`、`stats_py` 都沒動，`checks/index.ts` 只加一行。附件（`CH6_spec/`、patch、單子）沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 共用三樣 | 船剖面（A113／A114r，唯讀借用）換地方時疊在左欄上幾秒（點一下或按 Enter 繼續），之後頂欄「船剖面」隨時可以回看。桌上的人一條名牌列（克羅爾到塞爾溫七個人），每一場標這一場的狀態（存根幾張、會被認錯、撤乾淨…），點名牌看他是誰、奧斯卡在場一說過的那句。 |
| 場一　序幕到八點回條 | 登船口一格，001、002 後接奧斯卡認出克羅爾（001B～001F），章名卡。2304 室：座位照片（A128）上放 A129 名牌，存根（A130）拖到名牌上或點名牌再按「放一張存根」；夫人的名牌 007B 之後才打開。第一次按「用 R 算」或「交給芬克簽名」，芬克先說要簽名（008_SIGN），接 R1；只放給一個人時芬克提醒一次（FINK_TWO），照樣送出可以。20:00 灰鷗回條一筆一筆印出來，全部趕上 009_OK，有沒趕上的 009_ALT＋SYNC_FAIL。 |
| 場二　晚宴示範 | R2 搬到晚宴前（20:05 還在 2304 室），算完在座位照片上用鉛筆圈會被認錯的人，009D 照回條算出來夠不夠講 OK 或 SHORT。船剖面奧斯卡上八層。羅許、奧斯卡、達斯克的特寫（A131～A133），分數投在餐廳銀幕上一格一格亮，「有多難看」計量條。奧斯卡可以做的三件事照單子：替被認錯的人說一句（I1，太早播 I1_EARLY）、請羅許重新抓訂位（I2）、問門檻（I3）；拍賣已經垮了還加碼播 OVER。克羅爾被認錯才播 017_ROCHE。 |
| 場三　查帳 | 九層無線電室（A134），點名牌列猜她先翻誰，R3 寫完才出現她翻的順序。米洛撤單的順序：存根拖曳或 ◀ ▶。兩張拖延牌（佩爾、塞爾溫），100～140 秒克羅爾在旁邊時鎖住並寫原因。兩條時間軸（米洛撤單、海爾翻檔），可以一步一步走。克羅爾被停職那一路，100～140 秒上半畫面換成餐廳（A135→A136）。沒有人被認錯就播 6C_NONE 直接下一場。 |
| 場四　六顆硬碟 | 四層事務長辦公室，機櫃（A137）六顆硬碟（A138）。點硬碟看標籤（A、D 各一句，C 和 E 都看過才播 021D）。奧斯卡喊的燈號和米洛記的查詢兩排，黃銅線連起來，黃銅滑桿調「奧斯卡晚了幾秒」，亮的＝真的去硬碟拿、灰的＝從記憶體拿。寫 R4 才能叫奧斯卡拔。A139（伸手）→A139g（握住）抽走；拔錯貼著 S.H. 的全部帶走（多 90 秒）。 |
| 場五　海爾切進頻道 | 船離開碼頭，窗外（il_sp6_06），025D 時變暗。海爾（A141）從 025 到 025D 是頻道上的肖像。025B 是米洛打字。昨晚的紀錄表（奧斯卡怎麼轉彎）和第五章抽屜便條。兩回合的路線直接點船剖面上的線，或點右邊的按鈕。她守的那條：第一回合撞到播 R1_LUCK、走往上的大樓梯播 R1_C、其他 027_R1_OK；第二回合被攔有克羅爾播 029_R2_KROLL、沒有播 R2_PLAIN、沒被攔 029_R2_OK。倒數「出防波堤前 N 分」。 |
| 場六　骰子到防波堤 | 030、030A、031 在 R6 之前。艾達桌上（A142）、奧斯卡捏著骰子（A143），二十面骰由程式畫。二十格色條、前門和補給門兩個黃銅滑桿（剩下的給引水梯）、「擲到 19、20 重擲」、最壞被攔的機會大字。60 秒不擲奧斯卡自己走補給門（TIMEOUT，不播 EXIT_SUPPLY）。下船五種照單子：前門、補給門、引水梯、在前門或補給門被攔→夫人的小艇（不再看夫人有沒有被認錯）、在引水梯被攔→游上岸。23:48 防波堤（034～035B）。 |
| 場七　01:40 到七天後 | 01:40 處長室（賴納、芬克），DOC-30「二、港區周邊情報員 39 名，14 日內全部輪調。」。02:14 灰鷗留言照有沒有擲骰換字，回覆：照留言的那句、自己打（20 字以內）、不回（20 秒沒動作也算不回）；結算卡顯示真的送出的那一句。「七天後」卡，A145 電梯、A146、A147、2304 室（il_sp6_08）、A148 兩張椅子。領帶照第二章只播一句 040；酒紅那一路桌上多一個酒紅資料夾。電話響了要玩家按「接聽」（或 Enter／空白鍵）才播 044C，黑畫面、三行片尾、片名。 |
| 已驗 | `npm run check` 155 項全過（原 147 項，加 `ch6-all` 8 項，見下）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 255 項全過。無頭 Edge 從第六章開頭打到結算卡，不跳關，三輪各在 1280×720、1920×1080 打一次，run2 另外用減少動態再打一次；從第五場開始用 `?ch6r3=` 再打引水梯、游上岸、補給門三種（引水梯兩種尺寸都打）。一共 11 次，主控台 0 錯誤（減少動態那一次只有 framer-motion 開發版提示「減少動態已開啟」），同一輪兩種尺寸播的句子和順序一樣，沒有一張截圖頁面會捲動。三輪的條件照第 9 節（細節和兩處調整見 `BUILD/qa/round2_ch6_all/README.md`）：run1 存根克 3 達 1 佩 1、只打第一張、猜對、照她的順序、不被發現、拔 C、兩回合避開、擲骰前門、預設回覆、酒紅，全部 A；run2 克 5（芬克提醒後照送）、重抓＋問門檻、兩張拖延、被發現、先拔 B、第二回合撞到、夫人的小艇、自己打一句、深藍；run3 安德烈 3＋夫人 2、問門檻（安德烈、夫人被認錯）、6C_NONE、拔 E、60 秒不擲、不回、讓他自己挑。另外三種：引水梯（EXIT_PILOT）、游上岸（033_SWIM）、擲到補給門（EXIT_SUPPLY＋PIER）。11 份匯出的 `sp6_session.R` 用 Base R 4.3.1（`Rscript --vanilla`）都跑到「sp6_session.R 執行完畢」，沒有錯誤也沒有警告。沒有前面章節的存檔、從檔案室直開第六章走得完（三輪都是這樣開始的）；第五章結算卡按「繼續下一章：陸・子午線」接進第六章開場，`CH6_001`～`001F` 照順序播。檔案室開第一到第六章的開場各截一張（兩種尺寸）。 |
| `ch6-all` 檢查（第 12 步） | 1 兩份劇本一字不差、146 筆，`lines.ts` 44 筆，id 不重複，每一句的說話者和字等於補丁定稿（190 句指紋）。2 停播的 8 句沒有任何 say 播得到（劇本裡 5 句是 `retired_round2`），新增的 93 筆都播得到，每一句在用的台詞都有人播。3 每一場的台詞順序（145 句）照工作單第 4～10 步，13 個分支條件照工作單。4 R1～R6 的正解照舊通過，23 組輸入的答案跟 `9c9c624` 一樣。5 grade6A～E 在 2,848 組固定輸入上跟 `9c9c624` 一樣。6 場六 200 局（固定種子）三個門和五種下船方式都出現；`?ch6r3=` 照用，不合法的欄位不用，勾了重擲時指定的 19、20 不用；前門、補給門被攔都是夫人的小艇，引水梯被攔游上岸。7 本章畫面上的字（字串與 JSX 文字，不含註解和程式名稱）和台詞沒有停用的字（`CH6_021D` 的「薩賓娜・海爾」是台詞，例外），本章沒有小於 12px 的字。8 `ci_ch6_flags` 的 12 個欄位不變，結算寫入的欄位一樣；沒有存檔、只有舊存檔都讀得進來。指紋 4、5 是拿 `9c9c624` 的 `core.ts`、`tasks.ts` 跑同一套輸入算出來的（暫時放在 `src/chapters/_ch6base`，算完刪掉，沒提交）。既有檢查一項都沒改，也沒刪。 |
| 照退路做的 | ① 工作單第 6 節要一場一個提交：場一和場二、場五和場六各寫在同一批檔案（`Stage6.tsx`、`Act6E.tsx`），拆開會有提交編譯不過，所以合成兩個提交（`2834e7b`、`088e47f`）。② 檢查 3 的台詞順序：序列是 React 裡的 async 流程，檢查環境跑不了，比照第五章改成比對原始碼裡第一次出現的先後和分支的判斷式；真正的播放順序由 11 次實打補上（`play_*.json`）。③ 場六的隨機抽成純函數 `dice.ts`（`rollDie`、`pickDie`、`r3Outcome`、`exitRouteOf`、`parseR3Override`），檢查才叫得到；遊戲裡的行為一樣。④ A142 桌面圖上沒有骰子，二十面骰由程式畫（酒紅、面上數字）；這是程式畫的道具，請審。⑤ A139 有兩張內容不同的圖，兩張都留：A139 伸手、A139g 握住。⑥ 酒紅資料夾沒有可用的圖（唯讀清單裡沒有 A125a），用 CSS 畫在桌上報紙旁。⑦ 場七 039～044A 的房間用 il_sp6_08（規格寫 A147 或 il_sp6_08 都可以），A148 照單子在 044B。⑧ 008_BDAY 自動接在 006A 後播，沒有做成點鎖著的夫人名牌才播。⑨ R1 照舊算參考配置那一排，不是玩家擺的那一排（答案和檢核值不動）。⑩ 場三沒有人被認錯（她要查的清單是空的）就播 6C_NONE 直接下一場。⑪ 場三賽跑時的自動台詞（LOCK、SIT_*、拖延牌三句）照排隊播，會比賽跑時鐘慢一點。⑫ 海爾在船剖面上的位置是估的。⑬ 結算卡奧斯卡的話原本三句，6A_OPEN 停播了，改成兩句（031、038B），字從劇本讀。⑭ 其他五章開場「跟開工前逐張比對」：`git diff 9c9c624` 確認 `ch6/`、`ch6_script.json`、`media_manifest.json`、`checks/` 以外一個檔都沒改，再從檔案室截第一到第五章開場，沒有拿開工前的建置逐像素比。⑮ QA：run1 兩張拖延牌都用了（工作單 run1 沒寫）。這副存根她 180 秒翻到克羅爾、克羅爾第三筆 222 秒才撤完，不拖延一定被發現，模擬沒動。run3 也寫了 R4（不寫 R4 拔不了硬碟，工作單寫的是「拔 E」）。run1、run2 的骰子用 `?ch6r3=` 固定，結果才重現得出來。run3 沒擲，她守哪個門、攔不攔得到是真的隨機，兩種尺寸都在補給門被攔，所以是夫人的小艇。⑯ 自動打需要知道她先翻誰、正解佇列、她守哪條，只在 `?qa=1` 時以 `data-qa-*` 掛在畫面上（`780613d`）；`window.__ch6.heard()` 改成保留整章每一句（通話紀錄只留最後 120 句）。 |
| 沒做 | 英文欄位沒動也沒驗（改過的句子英文是舊的，新句子是空的）。拖曳只看了程式和先前手動試過（存根、撤單順序都可以拖，也都有點擊或 ◀ ▶ 替代），自動 QA 用的是點的。其他五章開場沒有逐像素比（見照退路 ⑭）。 |
| 未驗或已知 | 小於 12px 的字都在共用元件：頂欄的 `[Tab]`（10px）、場景時鐘的地點（11px）、行動進度、無線電紀錄的標題與講者（10.5～11.5px）、R 終端的分頁和資料說明（11～11.5px）、字幕的「點擊或按 Space 繼續」。照單子沒改（`*_measure.json` 有逐張紀錄）。第一回合船剖面上「B 區・兩個保全」的標記和「右舷甲板・往船艉」的路名在 1280×720 離得很近，有一點貼到（`1280x720/run1_40_6E_round1_1B.jpg`）。結算卡在 1280×720 下半部空著。第一、二回合的 u1、u2 照舊用 `sp6_truth` 的固定值，只有第三回合改成隨機。章節中途重新整理、舊存檔中途讀回沒驗。`CH6_021D` 的「薩賓娜・海爾」是台詞，照規則留著。 |
| 待審 | **我自己寫的字**（規格和單子沒給的）：船剖面每一場的標題、地點標籤、路線名（第一回合「巷子往下・三層洗衣房」「右舷甲板・往船艉」「大樓梯往上・五層大賭廳」、第二回合三條和「照習慣走／避開她猜的那條／猜她會猜你避開」）、「出防波堤前 N 分」、「B 區・兩個保全」這類標記；名牌列的狀態牌（存根 N、會被認錯、我猜先翻他、撤乾淨、還沒撤…）和名牌翻開的欄位（紅隼星期六、過 0.80 要補、被認錯的話、放了存根）；場一桌上的圖例、按鈕（用 R 算這一排、交給芬克簽名、存根全部收回）；場二「有多難看」計量條、四種收場的標籤、三張牌的副標；場三拖延牌鎖住的原因、時間軸兩排的名稱、「她下一次翻檔」、一步一步走的按鈕；場四「看哪一顆的紀錄」「奧斯卡喊的燈號／米洛記的查詢」「亮的＝真的去硬碟拿（慢）　灰的＝從記憶體拿（快）」「奧斯卡晚了幾秒」「只看去硬碟拿的／全部查詢」「吻合度」；場五「截到的保全頻道・海爾」「切進我們的頻道／頻道上」、紀錄表標題「昨晚的紀錄：奧斯卡怎麼轉彎」；場六骰子面板全部的字（「二十面骰：哪幾面走哪個門」「只挑一個門，最壞 0.80 會被攔；排得最好可以壓到 N」「剩下的面」「最壞會被攔的機會（她守哪個門都不會更糟）」「擲到 19、20 重擲」「60 秒內不擲，奧斯卡會自己走（N）」、擲出的結果牌）；場七「電話響了」「第四處 2304 室・外線」「接聽」、留言視窗的「寄件人」「自己回（20 字以內）」「不回」；結算卡各幕的數字列、路線的字（買家全部離席、拍賣垮了、補了幾句才垮、夫人先離席、登船口前門、范德堡夫人的小艇、存根被海爾翻到／沒被翻到、一次拔對主硬碟／貼著 S.H. 的全部帶走）；R1～R6 的說明、提示、積木說明和檢查訊息（R2～R6 的目標、標題和說明列照規格，其他都是我寫的），匯出 R 的檔頭和變數對照；`flags.ts` 暗語拿掉「燙平」。**樣子**：程式畫的二十面骰、CSS 畫的酒紅資料夾、船剖面的線和標記、場三兩條時間軸、場四兩排紀錄和黃銅線。 |
| 下一棒 | 製作人看截圖、試玩第六章、審「待審」，決定什麼時候合回本機 `main`（這條分支從 `9c9c624` 開，CH5 修改 3 在 `round2/ch5-fix3`，合併時兩邊都沒動對方的檔）。英文欄位和全劇收尾另排。 |

截圖在 worktree 的 `BUILD/qa/round2_ch6_all/`：`1280x720/`（run1～3、pilot、swim、supply）、`1920x1080/`（run1～3、pilot）、`1280x720_reduced/`（run2 減少動態），檔名是 `輪_編號_時刻.jpg`，每一場開頭、每個新互動前後、每種分支、每次船剖面、片尾和接電話前後都有；`other_chapters/` 是六章從檔案室開的開場和第五章接第六章。`README.md` 說明每一輪的條件，`play_*.json` 是每一輪播過的每一句和結果，`sp6_session_*.R` 與 `rscript_*.out` 是匯出的 R 和 Base R 跑出來的結果，`*_measure.json` 是每張截圖的字級和捲動，`driver/` 是自動打的腳本。

<a id="producer-1220-ch6"></a>
### 製作人決定｜2026-12-20　CH6 全章台詞與畫面定稿

**Claude 對話版整理，製作人逐場批完。遊戲還沒動，交 Claude Code 一口氣做完。** 實作單是製作人本機專案根目錄的 `CH6_ALL_Claude.md`，附 `CH6_spec/`（七個場次分頁和畫面分頁的匯出、五張版面示意）、`CH6_dialogue_patch.json`（定稿）和 `CH6_apply_patch.py`（套用腳本），都未追蹤，不要跟遊戲一起提交。台詞稿是 Claude 文件[〈CH6 台詞工作稿〉](https://claude.ai/artifact/5BJKBFpUd6vM4NDiXrBNtH)，只有製作人和 Claude 讀得到。在 worktree `Statsoft_final_wt\ch6`、分支 `round2/ch6-all`（從本機 `main` 開）做，不碰其他章。

- **台詞**　七場一共改字 84 句、換講者 3 句（`CH6_007` 換成奧斯卡、`CH6_019` 換成芬克、`CH6L_6C_STALL2_SELWYN` 換成達斯克少校）、停播 8 句、新增 93 筆、不動 5 句。劇本檔從 53 筆變成 146 筆，`lines.ts` 44 筆的字也一起定稿。
- **分七場**　一、序幕到八點回條；二、晚宴示範；三、查帳；四、六顆硬碟；五、海爾切進頻道；六、骰子到防波堤；七、01:40 到七天後。
- **接前幾章**
  - 奧斯卡在登船口認出羅許的保全主管是克羅爾：以前在安布拉飯店值夜班的老同事，也是第一章月台上跟著他的大個子。
  - 「補登代幣」改叫「訂位存根」，用第五章的圖。分數改叫「難看」，每個人的分數來自奧斯卡的一句話。
  - 羅許在晚宴上先認出奧斯卡（安布拉飯店 412 號房住了 11 年），再介紹紅隼。
  - 奧斯卡問門檻時引用第四章圖書室簡報的 93% 和 0.50。
  - 場三海爾翻訂票紀錄的連線，跟第五章比米洛早一秒看攝影機的是同一個。
  - 處長要的主硬碟（第五章）在四層事務長辦公室的機櫃裡。
  - 場五艾達的習慣表是她自己的紀錄，引用第五章提奧多說的「每一次都往水邊走」。
  - 夫人的小艇那句接第三、四章「你欠我一個解釋」。
  - 第五章「我的七，等我從船上回來再報給妳」第六章不回收，第五章那一句不改（製作人決定）。
- **台詞不念畫面上的數字，也不寫死人名和面數**　分數、機率、骰子的面數都留在畫面上。
- **不用暗語「燙平了」**　燙平的報紙只留在場二羅許的話和場七奧斯卡推過來的那一份。
- **R 實作 2 搬到晚宴之前**　算的是還沒發生的事。R 實作 1 寫完以前畫面上沒有機率。場三她翻的順序、場六骰子的分法，都是玩家算完或排完才出現。
- **畫面**　外框照第四章；第四章的船剖面圖當全章的地圖，每次換地方出現；場一到場三頂部掛「今晚桌上的人」名牌列；每一場的主畫面換成新圖（A128 到 A148）。小標「伍 另一把椅子」改成「伍 隔海對局」。
- **海爾**　場五切進頻道講幾句，米洛抓到她的訊號、換頻率，反過來聽得到她跟保全講話。場六擲骰的那一刻她又找到頻率，只來得及問「那是什麼聲音？」。02:14 她在 GV-7 帳戶留言問那顆骰子。片尾不寫她的去向。
- **場六的判定改兩處**　骰子真的擲，海爾守哪個門也照她的機率抽，五種下船方式都看得到；夫人在奧斯卡被攔在前門或補給門時出手，不看她有沒有被認錯。算法和評分不動。
- **01:40 的收尾**　沒有內鬼：局裡兩年前為了省服務費把出差訂票併進灰鷗的 GV-7，羅許的人直接登入灰鷗拿到訂位紀錄，39 個人是海爾從裡面挑出來的。艾達問換掉這 39 個人是不是就結束了，賴納只說下一步（其他政府單位的訂票方式全部重查）。片尾第二行改成灰鷗「承認系統遭人入侵」。
- **七天後**　早上 08:30。奧斯卡調到 2304 室報到，兩個人第一次當面互報名字。提奧多當天出院。艾達不再給數字。最後一通電話由玩家自己接。
- **跟著定下來的設定**
  - 紅隼就是「有沒有用過 GV-7」，沒有比第五章揭開的更厲害。可怕的地方是它很簡單。
  - 船上的位置：船長餐廳在八層，無線電室是八層頂上的小屋（九層），事務長辦公室在四層登船口旁邊。
  - 警報一響船就提早開，拖船先在港池裡幫它轉頭，奧斯卡下船時船還在九號碼頭邊。
  - 安德烈是船上的侍酒師，奧斯卡認識他 20 年。羅許三年前買下安布拉飯店又關掉，只帶走主廚（只有一部分玩家聽得到）。
  - 奧斯卡和克羅爾互相叫「奧斯卡」「克羅爾」。全章叫她「海爾」，硬碟標籤上的「S.H.」不改。
- **台詞規則補四條、改一條**
  - 規則 27：前面章節玩家已經聽過的事，角色不要再講一次。新的發現可以講。
  - 規則 28：角色說出一件事，要看得出他是從哪裡知道的。沒見過面的人不會突然打給艾達；不知道計畫的人不會說「你們」。
  - 規則 29：配角的外國名字只在一場裡第一次出現時跟身分一起講，之後用「上校」「少校」「侍酒師」「夫人」這種身分叫。同一個人不要一下叫姓、一下叫名。已定稿的章節不回頭改。
  - 規則 30：事件的原因要講清楚，人物的感受和這場戲的意思不要講出來。不寫「不過你問的不是存檔」這種替玩家解釋潛台詞的句子；用一件具體的事回答。
  - 規則 12 補：沒有資料就不給數字。艾達最後不再回答「三成」。
  - 短句加句號的例外多兩句：「我在。」「你也是。」
- **下一棒**
  1. Claude Code 照 `CH6_ALL_Claude.md` 一口氣做完，回報寫回本頁。
  2. 製作人起床後看截圖、試玩 CH6，決定什麼時候合回主分支。
  3. 六章都做完以後的英文欄位、完整回歸另外排。

<a id="ch5-fix3-antigravity-20261220"></a>
### CH5 修改 3｜視覺總監精修回報（2026-12-20）

**Antigravity · 依 `CH5_FIX3_UI.md` 於獨立 worktree `D:\Projects\Statsoft_final_wt\ch5-fix3`、分支 `round2/ch5-fix3`（基於本機最新 `main` HEAD `9c9c624`，已含第二輪 CH1–CH5、CH4×CH5 紅隼簡報 S0–S7 與 CH4 UI 補修）完成全部 12 項改造（P0-1～P0-6 ＋ P1-A～P1-F）與 1280×720／1920×1080 雙解析度無頭 Chrome 實拍目視驗收。主資料夾 `D:\Projects\Statsoft_final` 全程未動；遊戲分支僅留本地兩筆提交，未合併、未推遠端；未提交未追蹤附件。**

- **本機提交（`round2/ch5-fix3`，未推遠端）**：
  1. `7b57463` `fix(ch5): clarify R2 subset error hint and add result card`（僅 `BUILD/game/src/chapters/ch5/tasks.ts`）
  2. `6dcba35` `feat(ch5): visual director polish across scenes 2-7`（`Desk.tsx`、`Panels.tsx`、`Ch5Workstation.tsx` 與 `BUILD/qa/round2_ch5_fix3/` 雙解析度 30 張截圖＋`qa_report.json`）
- **12 項改造摘要（P0 6 項 ＋ P1 6 項）**：
  - **P0-1 `DOC-13` 船長晚宴邀請卡統一重做（`Desk.tsx` `InviteCard`）**：以象牙厚卡紙漸層＋紙紋噪點＋雙層啞光舊黃銅細框與四角折線＋降飽和 `ch3_card_anchor.png` 海事船錨壓紋＋暗酒紅 `DOC-13` 檔號章重做，場五（`small`）與場六過場（標準大尺寸）統一共用，淘汰場六誤用的打孔證據卡 `A125b`。
  - **P0-2 R2 誤選 `table`/`sum` 報錯提示＋結果卡＋R1–R6 巡檢（`tasks.ts`）**：`taskR2.explainError` 改比對 `/kestrel_score|table|sum|data/` 與程式碼字樣，精準回傳白話 `subset()` 提示；補齊 `taskR2.resultCard`（動態顯示 `GV-7 解釋比例 94.8%` vs `一年出差次數解釋比例 3.3%` 與白話結論）；全組合實測 R1–R6 所有積木組合均無誤導性「檢查拼字」訊息，且不動解答與檢核值。
  - **P0-3 二十面骰抽屜去醜 SVG 換回 CH2 油畫（`Panels.tsx` `DrawerNote`）**：徹底刪除 5 個幾何 `<rect>/<polygon>` SVG，改以 16:9 座標鎖定唯讀重用 `il_sp2_03_drawer_dice.png`（寫完便條平滑過渡至 `il_sp2_07_drawer_open.png`），並將 `ch2_concierge_note_A87.png` 撕邊便條以真實投影落位抽屜右空位，完全不遮擋黃銅鑰匙。
  - **P0-4 場六移除常駐空白「內部審查・芬克」白紙欄（`Desk.tsx` `FolderPanel`、`Ch5Workstation.tsx`）**：改為全寬單欄，100% 寬度還給證據夾與卡片；`CH5_045` 收筆改為無佔位浮動暗角提示。
  - **P0-5 場五藍廳版面重構、去印章壓字與放大圖表（`Desk.tsx` `BlueDeskPanel`、`MarginLines`）**：左右欄調為 `0.9fr : 1.1fr`，十二手對帳表緊湊對齊並將 `訓練用` 印章移入抬頭列右側（0 壓字）；無錄影時將 16:9 死黑框收折為 46px 深暗檔案狀態條，釋出空間將 `累積勝場走勢` 放大至 508px（720p）／868px（1080p）（有錄影時亦維持 265px／625px），補齊水平虛線格線、±1 起伏淡帶、紅灰差距陰影、第 1／4／8／12 手刻度與終點數值氣泡；`2xl:` 斷點確保 720p 與 1080p 皆無裁切與多餘白紙。
  - **P0-6 場六寫 R5／R5 續窄欄自適應（`Desk.tsx` `FolderPanel`、`LabelSrcCard`、`Ch5Workstation.tsx`）**：傳入 `compact={showR}`，寫 R 窄欄時上方證據夾適度收緊、下方盤中證據卡改單欄精簡橫條列表，徹底消除 `EV- / 2` 斷行，並同步緊湊化 `LabelSrcCard`。
  - **P1-A 場四樓下的車（`Desk.tsx` `CarScenePanel`）**：右下雙圖對照卡去白框改冷暗深海鐵藍半透毛玻璃情報卡；三處車旁標註去亮黃發光圓圈改 1.25px 啞光舊黃銅折線＋菱形錨點＋深底標籤（並避讓左上 `CAM-3` 三標全露）；底部判斷牌去亮黃 `#D5BE84` 改六點握把冷暗檔案標籤卡。
  - **P1-B 場五手繪標記與芬克進門（`Desk.tsx` `BlueDeskPanel`）**：圈起來的手淘汰切字橢圓，改為暗酒紅左邊條＋底線＋微紅墨底（保留 `sheet-circle`）；移除辦公室地面粗糙 CSS 雨衣／水漬幾何塊，改為門側冷雨霧暗角過場。
  - **P1-C 場二附錄 B／C 對齊紅隼 Keynote 母片（`Desk.tsx` `LabPanel`）**：加上深海軍藍 `#1B2833` 品牌識別帶＋紙面 `ch2_kestrel_seal_A104.png`（`mix-blend-multiply`）＋暗酒紅細底線，以暗酒紅 `極端落差` 徽章突出 `GV-7 訂票筆數 2.95 / 0.00`；附錄 C 放大 AUC 刻度對比儀表（含原始基準與 0.80 警戒刻度）。
  - **P1-D 場四 `DOC-25` 人事卡檔案化（`Panels.tsx` `HashPanel`）**：改為雙細線公文抬頭＋暗酒紅 `DOC-25` 章＋左側黑白檔案風格奧斯卡職員照 `ch2_oscar_staff_photo_A95.png`＋右側工整欄位（嚴守 `出生：19XX 年 6 月 2 日`）＋下方深底編號格式規範條。
  - **P1-E 場七克羅爾三張存根完成不留黑洞（`Desk.tsx` `KrollPanel`）**：補登滿 3 筆後於左下橫排保留 3 張降飽和打孔縮圖存根（`ch5_gv7_stub_A120.png`）＋暗酒紅 `GV-7 已補登` 斜章與摘要句。
  - **P1-F 場五筆記本條件展開（`Desk.tsx` `BlueDeskPanel`）**：僅於 `notebook.length > 0 || writing || turning` 時以緊湊橫條展開，避免空白紙壓縮圖表。
- **驗證與雙解析度目視驗收**：
  - `npx tsc -b`：0 錯誤；`npm run check`：**147 / 147 項全部通過**（含 `ch5 評價`、`ch5 全章 1–8`、240 局指紋 `f68cf9db`、停用字檢查、19XX 生日檢查與全專案回歸）；`npm run build`：通過（148 媒體檔，9.78s）。
  - 無頭 Chrome 實拍 `BUILD/qa/round2_ch5_fix3/{1280x720,1920x1080}/` 全 9 組（各 15 張、共 30 張）逐張目視檢查皆通過，零 console error、零 page exception、零 404（見 `qa_report.json`）。所有共用外殼、他章、兩份 `ch5_script.json`、`lines.ts`、判定／計分／存檔欄位與既有 `data-testid`／`data-*` 掛鉤均零更動。

<a id="ch4-ui-followup-20261220"></a>
### CH4 試玩後 3 項 UI 補修與本機 `main` 同步回報（2026-12-20）

**Antigravity · 依製作人實玩 CH4 回報之 3 項版面問題完成精修，並零衝突 cherry-pick 至本機 `main`（worktree `D:\Projects\Statsoft_final_wt\main`，保留新版 CH4×CH5 紅隼簡報 S0–S7、D3 開橋雙行標籤與 CH5 Fix 2）。遊戲程式碼與截圖均僅留本機未推 GitHub；原各分支與 CH5 Fix 3 待派工單皆未更動。**

- **本機提交（未推遠端）**：
  - `round2/batch1-tideline-replay`：`01beaa0` `fix(ch4): enlarge 66:34 prompter, full-bleed RawMirror, restore R-lab Oscar, same-deck ship chips`
  - 本機 `main`（`D:\Projects\Statsoft_final_wt\main`）：
    1. `ffdb2ed`（cherry-pick `01beaa0`，零衝突自動合併於 `2a0d39e` 之上）
    2. `9c9c624` `qa(ch4): re-verify CH4 UI follow-up fixes on local main (with Kestrel slides S0-S7)`
- **3 項修正摘要**：
  1. **簡報問答提詞器放大與展寬**（`WorkstationShell.tsx`、`Ch4Workstation.tsx`、`Prompter.tsx`）：改以 CH4 專用可選 `ch4Cols`（預設不設、`ch3-layout.ts` `SHELL_A83` 雜湊與他章零影響）於簡報問答將欄寬由 `76fr 24fr` 擴為 `66fr 34fr`；詞塊選項放大至 `13px`（1280×720 免捲動含送出鍵與下排按鈕）／`15px`（1920×1080）並提高對比，同步放大 `MicroPanel`、`quick` 與精簡對手條。
  2. **`RawMirror` 滿寬滿高＋還原寫 R 奧斯卡大肖像**（`BriefingStage.tsx`、`WorkstationShell.tsx`、`Ch4Workstation.tsx`）：移除寫 R 時過窄的 `68px` 右側直條，改為平衡三欄 `35fr 45fr 20fr` 保留完整 `OscarPortrait`（1280px 寬 238px、1920px 寬 366px）；`RawMirror` 移除固定 `em` 與 `max-w-[36em]`，改全寬比例 `fr` 欄＋60 列可捲動表格＋`前段／中段／尾段` 切換（完成擷取後預設呈現 265–324 含 279→280 斷崖標記），窄欄（R6）將擷取狀態與區段鈕並排於 `lib-mini` 右側、寬欄（23:10／B8）左側補齊欄位對照，消除右側與底部黑空（橫向佔比 97–98%）。
  3. **船內側剖面追兵與奧斯卡標籤改同層貼身零壓人**（`ShipEscapeMap.tsx`）：將四名手下機率小牌與「奧斯卡」標籤改放於各自樓層內（不再浮到上一層甲板壓住橘色「戴戒指」剪影），動態選左／右側緊貼剪影並加側邊色條，自動避開同層其他人物、樓層牌與船殼邊界。
- **本機 `main`（`9c9c624`）驗收證據**：`npx tsc -b` 0 錯誤、`npm run check` **147 / 147 項全過**（含 `SHELL_A83` 與 CH1–CH5）、`npm run build` 通過（148 媒體檔）、`CH4_apply_patch.py --check` 0 變動；無頭 Edge 實拍 1280×720、1920×1080、減少動態皆零 error／warning、船剖面標籤與剪影重疊數 `chipFigOverlaps = []`（0 處）、CH1/CH2/CH3/CH5/CH6 開場回歸皆 `zeroCh4Leak: true`。最新可試玩入口：`D:\Projects\Statsoft_final_wt\main\BUILD\game`（HEAD `9c9c624`）；下一棒 CH5 Fix 3 請直接從本機 `main`（`9c9c624`）切出 worktree。

<a id="producer-1220-ch5-fix3"></a>
### 製作人決定｜2026-12-20　CH5 修改 3：視覺總監全章精修與 R2 防呆修正（待派工）

**Antigravity · 依製作人實玩 CH5 回報之 6 項問題，並以視覺總監角度逐場覆檢補齊其餘 6 項質感落差，已於專案根目錄寫妥完整未追蹤施工單 `CH5_FIX3_UI.md`（只讀不提交）。遊戲程式碼尚未動工（避開另一對話正在進行之 CH4 修改），待派工給下一個 AI 依單執行。**

- **基準與硬性紅線**：從本機已整併最新 CH1～CH5 的 `main`（HEAD `2a0d39e`，若 CH4 有新合流則取最新 `main`）另開獨立 worktree（如 `D:\Projects\Statsoft_final_wt\ch5-fix3`、分支 `round2/ch5-fix3`）施工；**不動主資料夾 `D:\Projects\Statsoft_final`**；不動 `WorkstationShell.tsx`／`KestrelBriefingSlides.tsx`／他章／兩份 `ch5_script.json`／`lines.ts`／判定／計分／存檔格式／既有測試掛鉤與 `19XX` 生日規則；不出現 CH5 停用字；只留本地提交、不推遊戲分支，收工僅推 `AGENTS.md`。
- **12 項施工重點（詳見 `CH5_FIX3_UI.md`）**：
  - **P0 製作人點名必改 6 項**：
    1. **重做並統一 `DOC-13` 船長晚宴請柬（`Desk.tsx` `InviteCard`）**：淘汰素白矩形與場六誤用的打孔證據卡 `A125b`，重做為象牙厚卡紙＋雙層啞光金框＋壓紋海事船錨徽記＋暗酒紅 `DOC-13` 章，場五／場六統一使用。
    2. **修 R2 誤選 `table`/`sum` 報錯 UX Bug＋補 R2 結果卡（`tasks.ts`）**：`taskR2.explainError` 原正則 `/table|sum|data/` 攔不到 `object 'kestrel_score' not found` 導致誤導玩家以為遊戲壞掉，改比對 `/kestrel_score|table|sum|data/` 給出 `subset()` 白話提示（併檢 R1–R6 `explainError`），並為 R2 補齊 `GV-7 vs 一年出差次數` 白話 `resultCard`。
    3. **二十面骰抽屜換回 CH2 現成油畫（`Panels.tsx` `DrawerNote`）**：徹底刪除 5 個幾何多邊形的醜 SVG，唯讀重用既有 CH2 油畫 `il_sp2_03_drawer_dice.png`（寫完便條切換 `il_sp2_07_drawer_open.png` 並將 `A87` 手寫便條優雅落位抽屜右空位）。
    4. **刪除場六空白常駐「內部審查・芬克」白紙欄（`Desk.tsx` `FolderPanel`、`Ch5Workstation.tsx`）**：場六全程未寫入任何一行字卻搶走 25% 寬度、寫 R 時壓扁破版；移除該欄將 100% 寬度還給證據夾與卡片。
    5. **重構場五藍廳版面與放大「累積勝場走勢」圖表（`Desk.tsx` `BlueDeskPanel`）**：左右比例改 `0.9fr : 1.1fr`，收緊左側十二手紀錄單並將「訓練用」印章移入抬頭列消除壓字；無錄影（`noLog`）時將 16:9 死黑框收折為 46px 檔案狀態條，釋出高度將 `MarginLines` 放大為 ≥180–220px 高之完整統計圖表（含格線、差距陰影、起伏帶與終點標註）。
    6. **場六寫 R5／R5 續窄欄自適應（`FolderPanel` `compact={showR}`）**：寫 R 時左欄證據卡改精簡橫條，消除 `EV- / 2` 折行擁擠。
  - **P1 視覺總監全面提質 6 項**：
    - **A. 場四樓下的車（`CarScenePanel`）**：雙圖對照卡去刺眼白框改冷暗毛玻璃框、三圓圈改細舊黃銅折線＋菱形錨點、底部判斷牌去亮黃改冷暗檔案標籤卡。
    - **B. 場五藍廳「圈起來的手」與芬克進門（`BlueDeskPanel`）**：去切字壓扁 CSS 橢圓改復古紅筆底線／左側勾記；移除辦公室地面的粗糙 CSS 雨衣／水漬幾何塊。
    - **C. 場二附錄 B／C 對齊紅隼 Keynote 母片（`LabPanel`）**：加上深海軍藍抬頭帶＋`A104` 迷你封章，暗酒紅強調 `GV-7 2.95 / 0.00` 反差。
    - **D. 場四 `DOC-25 人事卡影本` 實物化（`HashPanel`）**：嵌入既有黑白化奧斯卡職員照 `ch2_oscar_staff_photo_A95.png` 與雙線檔案卡排版（嚴守 `19XX`）。
    - **E. 場七克羅爾補登完成不留黑洞（`KrollPanel`）**：蓋完 3 張存根後於左下保留 3 張已蓋 `GV-7 已補登` 紅章的縮圖存根。
    - **F. 場五筆記本僅有字或書寫中時展開**：避免空白紙壓縮右欄圖表高度。

<a id="local-main-r2-ch1-ch5-20261219"></a>
### 本機 `main` 整併（第二輪 CH1～CH5 全合流）＋CH4 開橋風險牌統計修正回報（2026-12-19）

**Antigravity · 依製作人指示：① 在整合分支 `round2/kestrel-slides-sync` 修正 CH4 港區 D3 地圖風險牌之統計措辭並改讀 R5 真值來源；② 將完整第二輪 CH1～CH5 進度（含 CH4 UI 精修、CH5 Fix 2、CH4×CH5 紅隼簡報同步與本次 D3 修正）零衝突整併至本機 `main` 分支（獨立乾淨 worktree `D:\Projects\Statsoft_final_wt\main`）。遊戲程式碼僅留本機未推 GitHub（遠端 `origin/main` 依指示僅推送本頁 `AGENTS.md`），原主資料夾 `D:\Projects\Statsoft_final` 與各第二輪 worktree 皆未動。**

- **提交紀錄（均留本機，未推遊戲程式碼）**：
  1. `03ca743`（`round2/kestrel-slides-sync`）`fix(ch4): clarify 22:30 bridge label wording and read R5 p_rain truth`
     - [HarbourStage.tsx](BUILD/game/src/chapters/ch4/HarbourStage.tsx)：為 `TagLabel` 新增可選 `sub` 雙行支援；`D3` `cross` 風險牌由原本寫死且統計語意有誤的「`22:30 開橋機率 31.1%`」，改為雙行「**`22:30 開橋`**／**`雨天估計有 31.1% 的機會趕不上`**」，數值改於函式內直接讀取 `sp4().harbor.r5.p_rain` 並共用 `BridgeStrip.tsx` 匯出的 `pct()` 格式化（與 R5 判題及開橋紙帶 100% 同源，不影響模組頂層純函式載入）。
     - [ch4-harbour.ts](BUILD/game/src/checks/ch4-harbour.ts)：補加回歸斷言，確認 `HarbourStage.tsx` 不再含「`開橋機率`」且改讀 `sp4().harbor.r5.p_rain` 與 `pct(`。
     - 實拍 `BUILD/qa/round2_kestrel_sync/{1280x720,1920x1080}/ch4_D3_hover_cross.jpg` 目視驗收確認雙行標籤清晰置中、無遮車、無壓橋頭、零 console error。
  2. `2a0d39e`（本機 `main`，worktree `D:\Projects\Statsoft_final_wt\main`）`merge: integrate Round 2 CH1-CH5 (incl. CH4/CH5 Kestrel slide sync & D3 fix) into local main`
     - 先將本機 `main` 快轉對齊 `origin/main`（`d83ab48`），再零衝突合併 `round2/kestrel-slides-sync`（`03ca743`）；核對全機 5 條第二輪分支（`round2/batch1-tideline-replay`、`ch4-briefing`、`ch4-library`、`ch4-ship`、`ch5-all`）未合入提交數皆為 **0**。
- **本機 `main` 驗證結果**：於 `D:\Projects\Statsoft_final_wt\main\BUILD\game` 跑完 `npx tsc -b`（0 錯誤）、`npm run check`（**147 / 147 項全部通過**）、`npm run build`（成功，掃描 148 個媒體檔）。本機開玩最新 CH1～CH5 可直接於 `D:\Projects\Statsoft_final_wt\main\BUILD\game` 執行 `npm run dev`。

<a id="kestrel-slides-sync-20261219"></a>
### CH4 × CH5 紅隼（KESTREL）簡報視覺升級與跨章同步回報（2026-12-19）

**Antigravity · 依製作人指示與核定之互動式視覺定案預覽，新開整合 worktree `D:\Projects\Statsoft_final_wt\kestrel-sync`（分支 `round2/kestrel-slides-sync`），整合最新 CH4（`round2/batch1-tideline-replay` HEAD `33caf6d`）與最新 CH5（`round2/ch5-all` HEAD `b2de7e3`），建立共用簡報元件 `KestrelBriefingSlides.tsx`（S0–S7）並完成雙章接線、全專案 147 項邏輯檢查、建置與雙解析度無頭實拍目視驗收。原主資料夾 `D:\Projects\Statsoft_final` 與 `D:\Projects\Statsoft_final_wt\ch5` 全程未碰；遊戲分支留在本地未推送。**

- **提交（本地 `round2/kestrel-slides-sync`，未推遠端）**：
  1. `d8b6d2f` `merge: integrate CH4 (33caf6d) and CH5 (b2de7e3) for Kestrel slide sync`（合併 CH4 與 CH5，僅解 `src/checks/index.ts` 與 `BUILD/contracts/ASSET_MANIFEST.json` 兩處登錄清單衝突，保留全部 143 筆資產與 CH1–CH6 檢查）
  2. `884e4c9` `feat(ch4,ch5): unify Kestrel briefing slides (S0-S7) with luxury keynote layout`（新增共用簡報元件、雙章接線、更新 `ch4-library.ts` 掃描對象、重整 `media_manifest.json` 與 `BUILD/qa/round2_kestrel_sync/` 40 張雙解析度驗收截圖）
- **核心設計與實作摘要**：
  - **共用母片元件（`BUILD/game/src/components/KestrelBriefingSlides.tsx`）**：延續 CH2 紅隼品牌色票（深海軍藍 `#1B2833` × 暖舊紙 `#EDE4D2` × 暗酒紅 `#732B26` × 啞光黃銅 `#C8A679` × 松綠 `#2F5C45`）與唯讀重用既有 CH2 手繪 PNG（`A100`–`A104`），採 16:9 私人高端歐洲諜戰技術發布會（Keynote）版式，實作 S0–S7 全套簡報：
    - **S0 封面（CH4 專用）**：滿版低飽和 `A100` 機場商務旅客油畫＋左側深暗漸層遮罩＋「紅隼 KESTREL」與「旅客行為辨識 AI」副標，精準呼應海爾開場台詞（`CH4_036`–`036D`）。
    - **S1 效能預覽**：三張 CH2 圓環量表卡片（敏感度 `0.93`、誤報率 `≤ 0.2%`、AUC `0.973`）＋深海藍驗證樣本銘牌（`驗證樣本 300 正例 / 300 商務旅客`）＋底緣頁腳（`作業門檻 0.80（敏感度 0.903） ・ 誤報 0 / 300`）。
    - **S2 ROC 曲線**：左 64% 精準 SVG ROC 圖（含 AUC 淡酒紅陰影面積、格線、對角基準線與 7 個可懸停互動節點），右 36% `AUC 0.973` 深藍 KPI 卡＋即時節點讀數＋`A101` 資料流視覺條。
    - **S3 混淆矩陣**：左右雙精算卡（`門檻 0.5` vs `門檻 0.8`），附情報員命中進度條（`279/300` vs `271/300`）並以暗酒紅框高亮兩個 `0` 誤報賣點。
    - **S4 校準圖**：左 64% 校準圖（標註 `0.2 – 0.6 無樣本落入` 空白帶與松綠圓點），右 36% `Brier 0.035` 卡＋真實 10 區間 U 型分數直方圖（`312` 與 `251` 擠在兩端，印證「紅隼很少猶豫」）＋`A103` 港區條。
    - **S5 個案研究**：頂部嵌入 `A102` 行為輪廓橫幅（`七個特徵，一個判斷`），下方三張標的卡（`K-248` `0.995`、`K-055` `0.992`、`N-336` `0.016`）附 `0.5 / 0.8` 門檻刻度條與五項行為指標對齊表。
    - **S6 外部驗證**：深藍大字主推 `樣本外 AUC 0.968` 與「比內部只低千分之五」＋內部／外部對比條＋五折驗證條＋`A104` 淡浮水印；底部 `data-testid="s6-footnote"` 嚴格對齊 `libraryView.footLine()`，CH4 維持模糊→放大變清晰紅字動畫，CH5 原始檔模式直接清晰顯示。
    - **S7 總結（CH5 隱藏最終頁）**：完全承襲 S1–S6 同一 16:9 母片，4 條編號重點＋`A104` 紅蠟封章（`mix-blend-multiply` 無白暈）＋頁腳可點擊 `data-testid="ch5-demo-line"`（「現場示範：以真實個案展示」→ 釘上情報牆）。
  - **CH4 接線（`BriefingStage.tsx`、`ch4-library.ts`）**：替換原簡報 JSX 為 `<KestrelBriefingSlides surface="projector" ... />`，保留 `LibraryCam`、`ScreenLight`、遠／近／放大註腳鏡頭切換、寫 R 窄欄保底字級 ≥12px 與 `RawMirror`；`ch4-library.ts` 同步納入 `KestrelBriefingSlides.tsx` 檢查，原有 35 段文字與全部掛鉤零放寬。
  - **CH5 接線（`ch5/data.ts`、`ch5/Desk.tsx`）**：`loadSp5()` 唯讀併載 `public/data/sp4_truth.json` 的真實 `kestrel`／`kestrel_roc` 數據（不改 `sp4_truth.json` 與 `sp5_truth.json`）；`DeckPanel` 以精準 16:9 `SlideCanvas16x9` 容器呈現 S1–S7，與 CH4 銀幕 100% 視覺與數據同步，保留所有既有 `data-testid`／`data-*` 掛鉤且未引入任何 CH5 停用字。
- **自動化檢查與建置**：`npx tsc -b`（0 錯誤）、`npm run check`（**147 項全部通過**，涵蓋 CH1–CH6 完整合流檢查）、`npm run build`（成功，掃描 148 個媒體檔）。
- **1280×720 與 1920×1080 雙解析度目視驗收（`BUILD/qa/round2_kestrel_sync/`）**：於 5185 埠以無頭 Edge 實拍 CH4（S0 遠／近、S1 遠／近／寫 R1 窄欄、S2–S5 近景、S5 寫 R3 窄欄、S6 模糊／放大註腳）與 CH5（S1–S7 與 S7 釘選）雙解析度共 40 張截圖；首輪目視修正 3 處細節（S2／S4 座標軸標題與 `0.5` 刻度留白、S1 寫 R 窄欄圓環內數字比例、`SlideFrame` 去隔離堆疊層消除 A104 紅蠟封章白暈）後重拍複驗：CH4 與 CH5 100% 視覺一致、S6 放大註腳精準對中、無裁切無重疊、零 console error、零 404。

<a id="ch4-ui-polish-20261219"></a>
### CH4 視覺質感與 UI 介面精修回報（2026-12-19）

**Antigravity · 依 `CH4_UI_POLISH_SPEC.md`（視覺基準 `CH4_review/ch4_ui_redesign_preview.html`），於主資料夾 `D:\Projects\Statsoft_final`、本地分支 `round2/batch1-tideline-replay`（從 `2d537f4` 起）完成全部 10 項冷暗復古諜戰視覺質感精修、全章自動化檢查、雙解析度與減少動態實打截圖、其他五章回歸及兩份 `sp4_session.R` 實跑驗收。全部提交留在本地分支（未推遊戲分支、未提交未追蹤附件、未碰 `round2/ch5-all`、未刪 worktree／分支）。**

- **提交（本地 `round2/batch1-tideline-replay`，最新 HEAD `33caf6d`，未推遠端）**：
  1. `7bd8b19` `feat(ch4): enlarge boarding cutaway, align inner-hull deck labels, add intel strip`（項目 1）
  2. `df36cdd` `feat(ch4): player-paced library intro with brass dossier callouts and roster bar`（項目 2）
  3. `a62c60b` `feat(ch4): redesign N37 train timeline into risk dashboard with cutoff slider`（項目 3）
  4. `7adfba8` `feat(ch4): replace 39-cell grid with unified tactical ship cutaway`（項目 4）
  5. `30deb7d` `feat(ch4): harbor interactive route preview, rain-night headlights/brakes, unified HUD`（項目 5）
  6. `96c6a7a` `feat(ch4): cinematic wooden brass funicular door animation and glass choice cards`（項目 6）
  7. `795bdad` `feat(ch4): compact prompter portrait, wide R-lab layout, mirror HUD, topbar dossier, 2-col summary`（項目 7～10）
  8. `4f8eb20` `fix(ch4): prevent N37 chart SVG text stretch and summary column header wrap`（目視驗收微調：夜車圖表改 HTML 疊字防窄欄變形與標籤避讓、結算卡左欄標題防換行）
  9. `33caf6d` `qa(ch4): UI polish screenshots (1280x720, 1920x1080, reduced motion) and regression check`（僅 `BUILD/qa/round2_ch4_ui_polish/`）

| 項目 | 目前狀態 |
| --- | --- |
| 10 項精修逐項勾核 | ✅ **1. 登船船剖面（21:05）**：移除右下 `CuffCam` 小圖與 `cuffH` 預留高度，船身吃滿左欄；7F～4F 樓層牌改用 `shipGeo.ts` `deckLabelPos()` 精準對齊 `DECK_BAND` 中線與 `DECK_X[d][0] + 18px` 內緣（絕不凸出船身）；船下新增 52px 五格情資圖例條（低飽和油畫色 `P_COLOR`，隨奧斯卡行進逐格點亮）。<br>✅ **2. 進圖書室人員介紹（21:06）**：移除 2.5 秒 `CARD_MS` 自動掃過，改由玩家點「下一位 ▸」（或點畫面／空白鍵）推進，右上保留「略過介紹」；去圓圈改 1.25px 舊黃銅折線引導線＋5px 菱形錨點與無邊界放射壓暗，4 張卡零遮頭（佩爾置左上 `12%`）；新增低飽和陣營標籤與立場一句白話、頂部常駐 1/4→4/4 可回看名牌列，工作站右欄點頭像可開迷你身分卡回查全 4 人。<br>✅ **3. N37 夜車風險儀表**：改為頂部五站橫向加速進度條（站間封蠟紅追回徽章、21:31 中央車站標「還沒回報」）、中部雙 KPI 可點擊模型對比卡（`30%` 冷霧灰 vs `60% 風險翻倍` 封蠟暗紅）、依 `sp4().train.forecasts` 真實 `lib` 與 `sd_lib` 繪製的半透明常態鐘形機率山丘（HTML 疊字零變形、零重疊）及底部 45–70 分互動滑桿＋預設快捷鍵＋即時白話後果。<br>✅ **4. 船內逃脫（21:59）**：保留 `ShipEscapeMap.tsx` 匯出介面並徹底移除下方 39 格矩陣 SVG，以《子午線號》側剖面為唯一主圖；8F～2F 樓牌內縮貼齊船殼、低飽和機率光霧與機率小牌（`戴戒指`／`灰手套`／`戴圍巾`／`平頭`）疊於艙室、羅許保全維持冷鐵灰菱形；懸停選項於船內畫出風險著色虛線並點亮沿途追兵封蠟紅脈衝框；底部單條 56px 戰術資訊列。<br>✅ **5. 港區飛車（22:25）**：`HarborPanel` 綁定 hover／focus 傳入 `hoverOption`，地圖即時繪出雙層發光流動軌跡並壓暗未選岔路、浮出冷暗白話風險牌（如 `22:30 開橋機率 31.1%`、`繞過開合橋・多花約 1.8 分`）；`Car` 移除車底漂浮暖光墊，重寫雙錐羽化 `mix-blend-mode: screen` 前大燈與雙點煞車尾燈＋濕地微紅散射反光；整合左下行程卡與狀態為地圖底部毛玻璃 HUD 橫條。<br>✅ **6. 纜車關門動畫（22:41）**：刪除兩個 `bg-[#0B1116]/70` 半透明黑矩形，改為左右對開深胡桃木框＋舊黃銅手把＋微霧雨玻雙扇車門（`0.82s` 滑合，減少動態直接合攏）、鎖合 `0.24s` 微震動與中線黃銅門縫細閃；下方選項改為安全區輕盈毛玻璃橫排三卡。<br>✅ **7. 1280×720 提詞器免捲動**：`Prompter` 啟用時右欄奧斯卡肖像自動收折為 48px 精簡橫向名片條（`ch4-oscar-compact`），實測 1280×720 三排詞塊、「硬・穩・軟」刻度與送出鈕免捲動一屏全顯（`noScroll: true`）。<br>✅ **8. 寫 R 拓寬左欄**：`WorkstationShell.tsx` 新增可選 prop `compactRightWhenLab`（預設 `false`，僅 CH4 傳入 `true`）與 `compactRightRail`，CH4 開 R1～R6 時右欄收窄為 `68px` 直條側欄（`42fr 50fr 68px`），拓寬左欄參考區與編輯器。<br>✅ **9. 原始驗證表 90 秒擷取儀表化**：`RawMirror` 左側改為冷暗即時擷取儀表（進度 %、已抓列數 `/ 600`、90 秒剩餘連線、頁次），右側採緊湊斑馬紋等寬表並於 279→280 列標註 `◀ 分數斷崖`／`◀ 中間無人`。<br>✅ **10. 卷宗進頂欄＋結算卡雙欄化**：`TopBar.tsx`／`WorkstationShell.tsx` 新增可選 `rightExtra`／`topRightExtra` 插槽，移除左緣直書標籤改置頂欄「提奧多的便條 `[Tab]`」旁為 `阿爾托的卷宗 [F]`（支援 `F` 快捷鍵且輸入框／R 編輯器聚焦不誤觸）；`Ch4Summary.tsx` 展開改左右雙欄機密檔案報告（左：假博士 3 評等＋模型欄；右：會浮的飯店 3 評等＋運氣欄）。 |
| 已驗 | **自動化檢查與建置全過**：`npx tsc -b`（0 錯誤）、`npm run check`（**137 項全部通過**）、`npm run build`（成功）、`BUILD/stats_py` `pytest`（**246 項全過**）、`BUILD/stats_r` `Rscript verify_sp4.R`（**ALL SP4 CHECKS PASSED**，578 列，最大差 `2.487e-14`）、`CH4_apply_patch.py --check`（0 改動，281 筆皆定稿且兩份劇本檔一致）。<br>**既有檢查同步更新（依第 0.3 節明列）**：<br>① `src/checks/ch3-layout.ts`：保留原 `SHELL_A83`（`596c0200`）位元組級雜湊檢查，僅於比對前同步剝離本次新增的 CH4 專屬可選 props（`topRightExtra`、`compactRightWhenLab`、`compactRightRail`），並**加嚴斷言** CH1／CH2／CH3／CH5／CH6 皆未傳入上述 props。<br>② `src/checks/ch4-briefing.ts`、`ch4-ship.ts`、`ch4-harbour.ts`：保留所有既有檢查不放寬，並新增 4 條新版規格驗證（登船無 `CuffCam` 與內緣樓牌／情資條、進圖書室無 `CARD_MS` 自動跳轉與折線／名牌列／回查卡、N37 進度條／鐘形曲線／滑桿、船內無 39 格示意圖與 56px 戰術列、港區懸停預覽／v2 車燈／HUD、纜車無黑方塊雙扇木門、項目 7～10 空間升級）。<br>**無頭 Edge 完整實打與截圖（`BUILD/qa/round2_ch4_ui_polish/`）**：<br>① **1280×720**（Run 1，序幕→結算，340 列，解完 6 題 R）與 **1920×1080**（Run 2，序幕→結算，600 列，解完 6 題 R）主控台皆 **0 錯誤、0 React 警告**；實測驗證進圖書室停留 3.1 秒不自動跳走、`F` 鍵可開合卷宗、1280×720 提詞器免捲動（`compactH: 48`, `noScroll: true`）、寫 R 左欄拓寬（`42fr 50fr 68px`）、逐張目視驗收通過。<br>② **減少動態模式（`prefers-reduced-motion: reduce`，1280×720）**：完整走完登船、進圖書室、船內、港區、纜車關門至結算卡，0 錯誤、0 警告。<br>③ **其他五章開場回歸（CH1、CH2、CH3、CH5、CH6，1280×720）**：各截圖存於 `other_chapters/`，全部 0 錯誤、0 React 警告、零 CH4 元件滲漏，確認 `WorkstationShell`／`TopBar` 可選 props 對他章 0 變動。<br>④ **匯出 R 腳本實跑**：Run 1（340 列）與 Run 2（600 列）之 `sp4_session.R` 以 `Rscript --vanilla`（R 4.3.1）皆 exit 0 並印出 `sp4_session.R 執行完畢`（紀錄見 `run1_rscript.out`、`run2_rscript.out`）。 |
| 未驗或已知 | `BUILD/qa/round2_ch4_all/1920x1080/r1_20_ship_P1.jpg` 於本次開工前即存在工作區微幅未暫存變動（36 bytes），未動也未提交；根目錄未追蹤附件（`CH4_UI_POLISH_SPEC.md`、`CH4_review/` 等）均未提交。`4f8eb20` 補修結算卡左欄標題「假博士」防換行（`shrink-0 whitespace-nowrap`），邏輯與 137 項檢查＋正式建置皆已通過。 |
| 待審 | 無（10 項皆嚴格依定案規格與 V2 冷暗諜戰色票實作完成）。 |
| 下一棒 | 請製作人檢視 `BUILD/qa/round2_ch4_ui_polish/` 截圖或在本地分支 `round2/batch1-tideline-replay`（HEAD `33caf6d`）試玩 CH4 精修質感，確認無需再調後再依指示處理合併與推送。 |

<a id="ch5-fix2-antigravity"></a>
### CH5 修改 2｜UI/UX 改造回報（2026-12-19）

**Antigravity · 依 `CH5_FIX2_UI.md`，在 worktree `D:\Projects\Statsoft_final_wt\ch5`、分支 `round2/ch5-all`（從 `51e6311` 續做）完成全部 9 項冷暗實物桌面 UI/UX 改造與雙解析度實拍驗收；主資料夾未碰，未合併、未推遊戲分支，未提交未追蹤附件。** 兩筆提交：`c52307f`（`fix(rlab): clamp chip popover inside terminal bounds`，僅 `BUILD/game/src/rlab/RTerminal.tsx`）、`b2de7e3`（`feat(ch5): tactile noir desk UI/UX polish using existing art`，CH5 改造 4 檔與 `BUILD/qa/round2_ch5_all/` 雙解析度重拍截圖）。`WorkstationShell` 外框比例、其他章節、兩份 `ch5_script.json`、`lines.ts`、判定／計分／統計數值／存檔欄位與所有 `data-testid`／`data-*` 掛鉤及 `Panels.tsx` 19XX 生日規則皆維持不變。

- **9 項改造與重用既有手繪 PNG 摘要**：
  1. **全域木桌與防迷路提示（`Ch5Workstation.tsx`、`Desk.tsx`、`Panels.tsx`）**：桌面資料場景（`deck`／`lab`／`doc20`／`region`／`hash`／`fink`／`mimic`）底層鋪冷暗化 `ch2_briefing_desk_clean_A84.png`＋冷暗角 vignette；各互動面板標題列右側改置單行啞光黃銅行動提示（`ActionCue`）與微脈動小點，不加厚重橫幅。
  2. **場一海爾簡報 S1–S7（`Desk.tsx` `DeckPanel`）**：縮圖改降飽和舊紙色（S7 暗酒紅細頂線標記「總結」）；主頁鋪 `ch2_kestrel_inner_stack_A85b.png`，S1–S6 嵌入 `ch2_kestrel_p1_arrivals_A100.png`～`ch2_kestrel_p4_harbour_A103.png` 與大數字／原 `foot`；S7 右上疊 `ch2_kestrel_seal_A104.png` 紅蠟封章（`mix-blend-multiply`），底部 `ch5-demo-line` 加暗酒紅底線與「點此釘上情報牆 ▸」。
  3. **場二附錄 B／C 與寫 R 窄欄（`Desk.tsx` `LabPanel`）**：附錄 B 七列舒展並加暗酒紅 `#6B2F2C` vs 霧灰 `#5C6973` 雙條比例微條（凸顯 `GV-7 訂票筆數 2.95 / 0.00`）；附錄 C 放大 AUC 讀數與移除欄位變化量、加寬開關間距與「納入／已移除」狀態，並兼顧寫 R1／R2 窄欄不壓字。
  4. **場三灰鷗清單、預算室公文與擴音電話（`Desk.tsx` `GreyGullPanel`、`Speakerphone`）**：點擊 `BUD-04X` 前左側第 14 列加啞光黃銅左邊條、右側顯示灰鷗企業帳戶檢索狀態卡；點開後左側附件二鋪於 `ch2_concierge_note_A87.png` 撕邊紙上（第九條「舊紀錄匯入」暗酒紅強調、底部順接 `GV-7` 便條無重疊），右側公文桌角擺上 `ch5_registry_inkpad_A122b.png` 復古紅印泥盒；`Speakerphone` 在 `lit && !dialing` 加上克制啞光黃銅呼吸微光。
  5. **場三港區 119 人與三疊紙（`Desk.tsx` `RegionCard`）**：改為滿版上下黃金比例（上約 42% 單一暗底戰情框：左 17×7 冷暗圓點矩陣、右四行數字與百分比對照；下約 58% 三疊手繪紙疊按鈕 `ch5_budget_memo_A121.png`／`ch2_kestrel_cover_A85a.png`／`ch2_kestrel_inner_stack_A85b.png`，懸停優雅上浮 `-10px`），徹底消除 1920×1080 底部黑洞。
  6. **場四示範名單與樓下的車（`Panels.tsx` `HashPanel`、`Desk.tsx` `CarScenePanel`）**：示範名單撐開版面、三插槽上方補 `① 姓`／`② 名`／`③ 生日`、左側次要「格式：」膠囊切換與右側啞光黃銅主按鈕「轉成編號」拉開層級；樓下的車判斷便條移至右上窗格 `left-[74%] top-[18%]` 避開三個圓圈標註，下方三張線索卡加未查啞光黃銅左框與已歸檔態。
  7. **場五藍廳與場六芬克審查（`Desk.tsx` `BlueDeskPanel`、`FolderPanel`、`LabelSrcCard`）**：藍廳累積勝率 `MarginLines` 移至袖扣鏡頭正下方為橫向小統計卡；場六 `CH5_039–040A`（`!open`）改於木桌上顯示 DOC-13 船長晚宴邀請卡（`ch5_evidence_card_A125b.png`）與深灰筆錄檔案袋（`ch5_evidence_pouch_A125c.png`），不再提早顯示空白夾與「兩張已經放定。」；展開後比例調為 `1.5fr 0.5fr` 並使夾子自適應高度防 1280×720 疊字；`LabelSrcCard` 置中緊湊化（`max-w-[540px]`）與清楚可點方格按鈕。
  8. **場七克羅爾補登＋寫 R6 窄欄＋`RTerminal.tsx` 彈窗防溢出（`Ch5Workstation.tsx`、`Desk.tsx`、`RTerminal.tsx`）**：`ImportTool` 濃縮為單行補登規則條；寬版採 `1.25fr 0.85fr` 雙欄——左上 `ch4_aalto_file_A107.png` 卷宗精準嵌入 `portrait_kroll.png`、右頁印數值／漸顯 `GV-7` 紅章／`0.80` 分數條，左下擺三張打孔存根 `ch5_gv7_stub_A120.png`，右欄為帶座標軸、`0.8` 門檻虛線與「最大誤差 0.0003」銘牌的散布圖；寫 R6 傳入 `compact={showR}` 自動轉垂直上下堆疊（精簡肖像卡＋全寬散布圖）。共用檔 `RTerminal.tsx` `ChipPopover`（`c52307f`）改以 `anchor.closest('[data-testid="r-terminal"]')` 夾住左右邊界。
  9. **尾聲 2304 室襯衫融合（`Desk.tsx` `ShirtRack`、`Ch5Office.tsx`）**：衣架與襯衫加局部暗角與 `brightness(0.84) contrast(1.04) sepia(0.12) drop-shadow(...)` 融合清晨 04:40 光影，尾聲 `GV-7` 便條降飽和至舊黃銅紙調。
- **自動化檢查與建置**：`npx tsc -b` 通過；`npm run check` **126 項全部通過**（含 `ch5 全章` 10 項、`ch5 評價` 與全專案其他章檢查）；`npm run build` 通過（掃描 147 個媒體檔）。
- **1280×720 與 1920×1080 截圖目視檢查**：於 5185 埠以無頭 Edge 實拍完整流程（雙解析度各 34 張覆寫／新增至 `BUILD/qa/round2_ch5_all/{1280x720,1920x1080}/`，含 `run1_18c_fink_039.jpg`、`run1_21b_r6_popover.jpg`、`run1_22a_kroll_wide_stubs.jpg`），首輪目視找出並精修 6 處細節（場一紙疊去底框與迴紋針避讓、S7 蠟章去白底、場三撕邊紙內距、1280 三疊紙防換行、1280 場六夾子高度自適應防疊字、1280 A107 右頁防裁切）後重拍複驗：雙解析度皆無大片死黑空洞、無文字裁切、無貼紙遮字、色調冷暗克制；R6 積木彈窗量測與目視皆嚴格在終端內側不蓋住米洛（1280×720：`popRight 968 ≤ termRight 976`；1920×1080：`popRight 1216 ≤ termRight 1475`）；零 console error、零 404。
- **未做項目**：無，9 項改造與所有驗收要求皆已完成。

<a id="producer-1219-ch4-ui-polish"></a>
### 製作人決定｜2026-12-19　CH4 視覺質感與 UI 介面精修

**Antigravity 整理互動預覽 V2，製作人審閱定案。遊戲還沒動，待派工執行。** 完整施工單在專案根目錄未追蹤檔 `CH4_UI_POLISH_SPEC.md`，視覺定案預覽在 `CH4_review/ch4_ui_redesign_preview.html`（都不要跟遊戲一起提交）。在分支 `round2/batch1-tideline-replay`（從 `2d537f4` 起）實作，不動台詞／模擬／判定／真值，其他章節維持 0 變動。

- **視覺色票鐵律**：全站收斂為「復古、高級、諜戰片、偏冷暗」色系（85% 海港冷鐵灰 `#070B0F`～`#18232D`＋10% 舊黃銅／羊皮紙 `#B59E78`／`#DCD4C4`＋5% 低飽和封蠟暗紅 `#9E4F4C` 與冷霧銅綠 `#64807A`）；禁用亮黃實心大按鈕與高飽和色塊。
- **10 項施工重點**：
  1. **登船船剖面（21:05）**：移除右下袖扣小圖，船身吃滿左欄；樓層標示依 `shipGeo.ts` 精準對齊甲板並內縮在船殼內緣，絕不凸出船身；船身下方加 52px 五格情資圖例條。
  2. **進圖書室人員介紹（21:06）**：取消 2.5 秒自動掃過，改由玩家點「下一位」推進；拿掉圓圈框，改用細黃銅折線引導線＋菱形錨點，四張卡片全避開人物頭部（含佩爾），頂部常駐 1/4→4/4 名牌列（進工作站後點頭像可回查）。
  3. **N37 夜車圖表**：改為頂部五站橫向加速進度條＋雙 KPI 對比卡＋半透明鐘形機率山丘＋底部「最晚離開」互動滑桿。
  4. **船內逃脫（21:59）**：徹底移除下方 39 格示意圖，以《子午線號》側剖面為唯一戰術主圖（8F～2F 樓牌內縮貼齊船殼、低飽和機率光霧與小牌疊於艙室、懸停選項直接於船內畫出路線、底部 56px 單行戰術列）。
  5. **港區飛車（22:25）**：懸停選項即時於地圖繪出彎道導航預覽與風險牌；重寫雨夜雙錐羽化前大燈與真實雙點煞車尾燈（移除車底漂浮暖光墊）；左下行程卡整併為底部毛玻璃 HUD 橫條。
  6. **纜車關門動畫（22:41）**：刪除半透明黑方塊，改做真實雙扇深胡桃木＋舊黃銅手把玻璃門滑合＋鎖合微震動與門縫反光，下方選項改為輕盈毛玻璃橫排三卡。
  7. **全章 4 項空間升級**：1280×720 提詞器啟用時右欄肖像收折為 48px（免捲動看全刻度）；寫 R 時右欄收窄為 64px 拓寬左欄與編輯器（`WorkstationShell` 可選 prop）；90 秒驗證表擷取儀表化與緊湊表；「阿爾托的卷宗」移入頂部工具列 `[F]` 零遮擋＋結算卡展開改雙欄。
- **收工必守**：依 `CH4_UI_POLISH_SPEC.md` 第 4～5 節跑完所有檢查、兩解析度與減少動態實打截圖、其他五章回歸確認，並透過獨立 detached worktree 更新 GitHub `origin/main` 的 `AGENTS.md`（不推遊戲分支）。

<a id="ch5-fix2-decision"></a>
### 製作人決定｜2026-12-19　CH5 修改單 2（UI/UX 改造方向）

**Antigravity（視覺與 UI/UX 方向整理）與製作人對齊 V2 冷暗實物原型後拍板，已開獨立施工單 `CH5_FIX2_UI.md`（本機專案根目錄，未追蹤，不要跟遊戲一起提交），交 AI 於 worktree `D:\Projects\Statsoft_final_wt\ch5`、分支 `round2/ch5-all` 施工。**

- **定調鐵律**：維持冷暗復古諜戰片質感（深海鐵藍底、降飽和舊紙、暗酒紅 `#6B2F2C`、啞光舊黃銅 `#A88759`），禁用繽紛亮色、發光霓虹與複雜程式碼 SVG 堆疊；採減法美學，不硬塞方框與冗長說明。
- **零跨章影響**：`WorkstationShell` 外框比例（一般 `76fr 24fr`、寫 R `30fr 48fr 22fr`）、CH1–CH4、CH5 台詞與統計判定數值皆不動。
- **全面重用既有手繪 PNG**：2304 室木桌 `A84` 壓冷暗鋪底；場一簡報改鋪 `A85b`＋`A100–A104` 插畫與紅蠟封章；場三附件二鋪 `A87`、公文桌角加 `A122b` 印泥盒、三疊紙改用 `A121`／`A85a`／`A85b` 三份實體紙疊；場六 `CH5_039` 桌上改顯 DOC-13 邀請卡（`A125b`）與筆錄袋（`A125c`）；場七克羅爾改用精裝卷宗 `A107`＋`portrait_kroll.png`＋打孔存根 `A120` 並補寫 R6 窄欄上下自適應；另修場四便條遮字、場五藍廳累積線搬位、尾聲襯衫色溫融合。
- **唯一共用檔微修**：一併修正 `BUILD/game/src/rlab/RTerminal.tsx` 的 `ChipPopover` 右緣防溢出（貼齊終端內側，不蓋到右欄米洛名牌），獨立為第一筆提交。
- **下一棒**：AI 依 `CH5_FIX2_UI.md` 在 `round2/ch5-all` 完成 9 項改造、跑完 `tsc`／`npm run check`（126 項）／`build` 與 1280×720、1920×1080 截圖驗收後，將回報寫回本頁「目前交接」。

<a id="ch4-all-antigravity"></a>
### CH4 全章驗收回報（2026-12-19）

**Antigravity · 依 `CH4_HANDOFF_Antigravity.md` 與 `CH4_ALL_Claude.md`，在主資料夾 `D:\Projects\Statsoft_final`、分支 `round2/batch1-tideline-replay` 完成合併、小補修與全章驗收；隨後依製作人授權（以敘事邏輯順暢為優先）完成〈待審〉事項決策與文字補齊。全部提交留在本地分支，沒推遊戲分支、沒清 worktree、沒刪分支、沒合 `round2/ch5-all`。** 提交：快轉合併 `round2/ch4-briefing`（`851be55..b1491bb`，零衝突）、小補修 `61df1cc`（`fix(ch4): align wording, sp4_session.R header, and roche label`，改 4 檔）、驗收截圖與紀錄 `7f06ab0`（`qa(ch4): full-chapter two runs, R exports, reduced motion, and extra checks`，全數在 `BUILD/qa/round2_ch4_all/`）、敘事文字對齊 `2d537f4`（`fix(ch4): align B10 prompter, DOC-16 host, summary cliff, and archive card wording`，改 5 檔）。HEAD `2d537f4`。台詞、模擬、判定、真值與其他章節流程均未更動（僅選章頁 `Cards.tsx:71` 第四章簡介一字對齊）；未追蹤附件（`CH4_spec/`、patch、實作單等）未提交。

| 項目 | 目前狀態 |
| --- | --- |
| 合併與小補修（`61df1cc`） | ① 畫面與 R 註解換字：`Ch4Summary.tsx`「上舷梯」→「到登船口」；`data.ts` `telR`「音訊有無」→「有沒有聲音」、`buildSp4Script`「船上遙測」→「船上紀錄」。掃描整個 `BUILD/game/src/chapters/ch4/`，玩家可見字串已無「舷梯／遙測／音訊／甲車／乙車／門房」（僅餘 `Plates.tsx` 程式註解 2 處）。② 匯出 `sp4_session.R` 檔頭（`data.ts`、`Ch4Summary.tsx`）：「變數對照」改為現在 R1～R6 範本真的有的變數，不用停用詞；驗證表列數改寫本局實際抓到的列數（`600 列`／`200 列`），全文附於下方，已定案保留。③ 登船船剖面灰色標記：`briefFlow.ts` `BOARD_ROCHE_LABEL` 由「羅許的人」改為「羅許的保全」，`ch4-briefing.ts` 比對同步改，台詞未動。實測 1280×720（12 px，寬 72 px）與 1920×1080（14 px，寬 82 px）都放得下，完整在船剖面框內、不重疊袖扣鏡頭或手下標籤。 |
| 授權決策與敘事對齊補修（`2d537f4`） | 製作人授權由 Antigravity 以敘事邏輯順暢為優先處理原〈待審〉全項：<br>① **`sp4_session.R` 檔頭與變數對照**：語意自然且對齊 R1～R6，定案保留不改。<br>② **四處殘留舊字與規格不一致全部修齊（5 檔，9 行）**：<br>　- `Prompter.tsx:60-66`（第十窗 B10 提詞卡）：全數依 `CH4_spec/場四.md` 換成「夫人的問題」「誤報率是在一般旅客身上量的，她的船東不是一般旅客」「紅隼很好，問題只在門檻」「那 300 個人全是一般商務旅客」「零誤報的上限大約是 1%」「換一群人，數字就要重新驗」，與接續播出的 `078`／`079_P`／`080_P` 台詞完全對齊。<br>　- `Ch4Workstation.tsx:153, 578`：詞塊錯誤回饋改為「說錯了：那個數字對不上這個主張，薩賓娜記下了。」；B1 補救題改為「補一句數字：要驗幾個一般旅客，上限才會降到千分之二？」，去除「撐不起／撐得起／負例」並對齊 R1 說法。<br>　- `Ch4Summary.tsx:218`：結算卡副標「正例和負例中間沒有人」改為「0.2 到 0.6 之間沒有人」，直接呼應 `CH4_118_CLIFF` 與 R6。<br>　- `BriefingStage.tsx:887`（DOC-16 議程卡）：「21:43 問答（佩爾先生主持）」改為「21:43 問答（海爾小姐主持）」，與場三實際由海爾主持問答一致。<br>　- `BUILD/game/src/phases/Cards.tsx:71`（選章頁第四章簡介）：「真博士踏上舷梯前」改為「真博士抵達登船口前」，全章稱呼統一。<br>③ **視覺與節奏待看項目（交接單第 6 節）**：實測皆不影響敘事理解且進圖書室可略過、卷宗可隨時開合，第二輪維持現狀定案，不補畫、不重排以免引入回歸風險。 |
| 已驗 | 自動檢查與建置（合併後、`61df1cc`、`2d537f4` 三次皆全過）：`npm run check` **133 項全過**、`npx tsc -b` 通過、`npm run build` 通過、`BUILD/stats_py` pytest **246 項全過**（Python 3.11）、`Rscript verify_sp4.R` **ALL SP4 CHECKS PASSED**（578 列，最大差 2.49e-14）、`CH4_apply_patch.py --check` 顯示已是定稿（134 句改字、8 句停播、115 筆新增，共 281 筆，兩份劇本檔一致）。<br>**完整打兩輪（無跳關，無頭 Edge，1280×720 與 1920×1080 各兩輪共 4 次）**：第一輪（每窗精準、倫德站訂 21:50 告訴奧斯卡、抓全表 600 列、船內參考打法 0 支攝影機、港區開合橋＋上坡巷）綜合評價 A，170 句；第二輪（刻意拼不準觸發反應台詞、倫德站先不說、只抓 200 列、船內側門被看見 1 次、讓奧斯卡選船尾樓梯、查 2 支攝影機、港區電車廣場＋運河堤）綜合評價 C，167 句（1280 連點快推實測另存 `run2_rapid_1280_lines.txt`）。兩輪逐句對照 `CH4_spec/場一～場七`，順序與銜接皆正確；停播 8 句未播；`CH4_009C` 整章只聽到 1 次（港區 `101` 後）；船內與港區沒有殘留提示字；4 次主控台皆 0 錯誤、0 React 警告。<br>**匯出 R 腳本實跑**：第一輪（600 列）與第二輪（200 列）的 `sp4_session.R` 用 `Rscript --vanilla`（R 4.3.1）都跑到印出「`sp4_session.R 執行完畢`」，無錯誤無警告。<br>**補驗**：① **減少動態模式** 1280×720 完整走完（169 句，0 錯誤），截圖確認登船船剖面「羅許的保全」、進圖書室過場、開橋紙帶、橋面開啟狀態與擦撞插畫皆正常。② **登船中途切分頁**（21:05 船剖面 → 夜車時刻條 → 檔案與議程 → 船剖面）畫面正常（`r1_09b_boarding_after_tab_switch.jpg`）。③ **台詞點很快**（70 ms 連點）登船照序走 `4PM→5PM→6PM→7PM→7PA`，船內停點精準落在 `P1:7→P2:6→P3:5→P4:3`，沒有停在錯位。④ **舊存檔與重新整理**：寫入沒有 `stairDecidedBy` 的舊 `ci_ch4_flags` 並重新整理，狀態保留且讀出 `'ADA'`（0 錯誤）；沒有「最晚離開」線的舊存檔照自然講完計算（`ch4-briefing.ts` 檢查通過）。⑤ **第三章接第四章（017 四版本）**：`vdbSuspicion = 0, 1, 2, 3` 分別正確播 `CH4_017_S0`～`CH4_017_S3`（0 錯誤）。⑥ **第四章旗標值**：第一輪 `capturedRows: 600`、`stairDecidedBy: "ADA"`、`rocheGuardsNoticed: false`（0 支攝影機，`116_ASK`＋`116_SURE`＋`116A`）、`exitMargin: 2`；第二輪 `capturedRows: 200`、`stairDecidedBy: "OSCAR"`、`rocheGuardsNoticed: true`（2 支攝影機，`116_NOTICED`＋`116A`）、`exitMargin: 0`（第五章在另一分支，照單未開第五章）。⑦ **其他五章開場比對**：`git diff da0b7df..HEAD` 確認 `ch1`/`ch2`/`ch3`/`ch5`/`ch6`/`components` 全為 0 改動（`phases/Cards.tsx` 僅改第 71 行 CH4 簡介 4 字）；1280×720 與 1920×1080 共截 10 張（`other_chapters/`），與 `da0b7df` 基準圖比對無畫面變動（CH3 像素差僅因本次擷取時點在第一格淡入較早，畫面與程式碼皆未動）。 |
| 未驗或已知 | 英文欄位整個第二輪都還沒處理（改過的句子英文為舊、新句為空），本次未動。`109_SLIDE` 依模擬規則不會播，已知未動。`BriefingStage.tsx:419`（海爾投影片小字「驗證樣本 300 正例 / 300 商務旅客」）與 `tasks.ts:477`（R6 概念提示）為既有檢查鎖定文字，維持原樣。紀錄與截圖在 `BUILD/qa/round2_ch4_all/`（`1280x720/`、`1920x1080/`、`other_chapters/`、`run1_lines.txt`、`run2_lines.txt`、`run2_rapid_1280_lines.txt`、`run1_sp4_session.R`、`run2_sp4_session.R`、`run1_rscript.out`、`run2_rscript.out`、`runs_report.json`、`extra_report.json`、`chapters_report.json`、`chapters_diff.json`）。 |
| 待審 | 無（原列待審事項已獲製作人授權全數處理並定案）。 |
| 下一棒 | 第四章第二輪收尾完成（`round2/batch1-tideline-replay` HEAD `2d537f4`，本地未推）；待製作人試玩第四、五章並下達合併指示後，再合併 `round2/ch5-all` 及清理 worktree／分支。 |

**匯出 `sp4_session.R` 檔頭與變數對照全文（已定案，`BUILD/game/src/chapters/ch4/data.ts` `buildSp4Script`）**

```r
# =============================================================================
# sp4_session.R ・ 《信賴區間》第四章《兩位阿爾托博士》：本局 R 腳本
# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]} ・ 綜合評價：${meta.overall}
# 本局路線：${meta.line}
# 用法：Rscript sp4_session.R（圖存成 sp4_session_01.png …），或在 RStudio 中按 Source with Echo 逐段看輸出
# 資料：全部是合成規則資料（紅隼驗證表 ${capRows} 列、夜車時刻、船上紀錄、港區路段），各段自帶本局實際數值
# 變數對照：
#   R1  p_upper   ＝ 300 個一般旅客都沒被誤報時，誤報率的 95% 上限
#       n_need    ＝ 要把上限壓到 0.2%，最少要驗幾個一般旅客
#   R2  p_before  ＝ 照今晚這三段，22:05 散會前走進圖書室的機率
#       earliest  ＝ 最早可能幾點到登船口（只有 5% 機會更早，21:00 起算分鐘）
#   R3  diff_fn   ＝ 0.8 門檻一年多放走的人要賠的錢（萬）
#       max_fp    ＝ 最壞的情況下 0.5 錯擋的人少收的保費（萬）
#       ppv_worst ＝ 最壞的情況下，被點名的船東裡真的有問題的比例
#   R4  post      ＝ 看過紀錄之後，艙壁、干擾、電池三種原因各有多可能（加起來是 1）
#   R5  p_dry、p_rain ＝ 晴天／雨天估法下，趕不上 22:30 開合橋的機率
#   R6  mid_cnt   ＝ 紅隼分數落在 0.2 到 0.6 之間的人數
#       max_gap   ＝ 排好的分數相鄰兩個之間最大的落差
# =============================================================================
```

<a id="producer-1218-ch4-dialogue"></a>
### 製作人決定｜2026-12-18　CH4 全章台詞定稿

**Claude 對話版整理，製作人逐句批完。** 定稿在製作人本機 `CH4_spec/`（七個分頁的匯出）和 `CH4_dialogue_patch.json`。劇本檔從 166 筆變成 281 筆：改字 134、換講者 4、停播 8、新增 115、不動 24。

- **夫人自己打電話來。** 序幕四格縮成一格，任務由夫人在擴音電話裡交代；阿爾托的卷宗多一張論文首頁；夜車時刻條在瓦恩站就出現。
- **提詞不精準時有人回應。** 混淆矩陣、個案、外部驗證三窗照零誤報那一窗的做法，太軟、太硬、說錯各有一句反應。海爾主持問答。
- **「最晚離開」是真的。** 奧斯卡照玩家在倫德站訂的時間離席，離席的時間決定 21:58 他在哪裡；撤離餘裕用真正的離席時間算。
- **船內和港區的提示字換成台詞。** 上校的四個手下每一場第一次出現都重新說是誰；港區兩台車叫灰車、黑車。
- **纜車下站照模擬的結果演。** 追兵在發車前或發車後才到月台，各有一種寫法。
- **R 題目各章不重複。** R1、R2 改寫成別章沒教過的寫法（一次算一整排、`which()`、機率分布的函式）；R4 的第二格換成 `prop.table`；R3、R5 只改說明。
- **留給第五、六章的**　旗標多了船尾樓梯「誰決定的」，第五、六章還沒有讀它；撤離餘裕現在照真正的離席時間算；CH5_002 不管抓到幾列都說「六百列」。第五、六章的劇本檔裡沒有「甲車」「乙車」，不用跟著改。

<a id="ch5-fix1-antigravity"></a>
### CH5 修改 1 回報（2026-12-19）

**Antigravity · 依 `CH5_FIX1_Antigravity.md`，在 worktree `D:\Projects\Statsoft_final_wt\ch5`、分支 `round2/ch5-all`（從 `d4c6148` 續做）完成，主資料夾未碰，未合併、未推遊戲。** 兩個提交：`0431e23`（`fix(ch5): CH5_039 (shipowner is Roche), zh only`）、`51e6311`（`fix(ch5): producer review wording (14 strings)`）。

- **台詞 `CH5_039`（`0431e23`）**：依 `CH5_apply_patch.py --root .` 套用至兩份 `ch5_script.json`（套用前 `--check` 兩份劇本各改 1 句、`lines.ts` 0 句；套用後 `--check` 199 筆全為定稿且一致），並將 `BUILD/game/src/checks/ch5-all.ts` 的 `CH5_039` 指紋自 `4464cb10` 更新為 `c97d1ad7`。
- **畫面與存檔字（`51e6311`）**：修改單第 2 步編號 1～14 全數完成；改完搜尋整個 `BUILD/game/src/chapters/ch5/`，玩家可見字串已無「天平」「外推」「場二」（僅餘註解與 `retired_round2` 停播句）。
- **檢查與建置**：`npx tsc -b` 通過；`npm run check` 126 項全部通過（無需修改既有檢查項目）；`npm run build` 通過。
- **截圖重拍（`51e6311`，1280×720）**：於 5185 埠重拍四張至 `BUILD/qa/round2_ch5_all/1280x720/`——覆寫 `run1_09_memo_clip.jpg`（公文 `20XX 年 9 月 19 日`）、`run1_07_appendix_c.jpg`（附錄 C 目標列）、`run1_19_folder.jpg`（盤子與夾子「示範名單 23:40 改過」），並新增 `run1_18c_fink_039.jpg`（場六芬克說 `CH5_039`；註：現行程式在 `CH5_039` 已切為 `FolderPanel`，畫面為夾子與盤子而非 DOC-13 邀請卡，本單依指示不動程式版面）。
- **未做項目**：無，修改單第 1～6 步皆已完成。

<a id="ch4-briefing-claude"></a>
### CH4 簡報線回報（2026-12-19）

**Claude Code · 依 `CH4_ALL_Claude.md` 與 `CH4_LANE_briefing_Claude.md`，在 worktree `D:\Projects\Statsoft_final_wt\briefing`、分支 `round2/ch4-briefing`（從 `1d0ad27` 開，含套台詞的提交和圖書室鏡頭）做。七個提交：`b10c411` 035A 換成定稿字、`4764712` 場一、`34e9b76` 場二、`44a11c1` 場三、`1f850a1` 場四接線、`8df04b5` 最晚離開（模擬，單獨一個提交）、`9cd94b9` 截圖。HEAD `9cd94b9`，沒合併、沒推遊戲。之後照製作人 12/19 的補修單又做三個提交：`432c6fa` 合主分支（含船內線）、`5c56579` 補修、`b1491bb` 登船的船剖面小圖，HEAD `b1491bb`，一樣沒合回主分支、沒推遊戲，見本段最後的〈補修〉。** 台詞照 patch，沒有自己改字（`CH4_apply_patch.py --check --root .`：134 句改字、8 句停播、115 筆新增都是定稿，兩份劇本檔一致）。停播的八句（001～004、029_SUSP、050_RAP、050_RAP2、050_RAP3）都不再播。被台詞取代的提示字拿掉了；拼得不精準時，反應台詞播完提示字照舊留在下面。判定、計分只動「最晚離開」一處（見模擬對照表），其他照舊。真值檔只多了離席三欄和 L01～L12 十二組，原有的數字一個都沒變。只改 CH4 的檔案和 `BUILD/stats_py`、`BUILD/stats_r` 的 SP4 模擬（單子要的）。附件（`CH4_spec/`、patch、單子）沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 場一（`4764712`） | 序幕剩一格畫面，沒有台詞（001～004 停播）。2304 室只播 005，情報牆卡和米洛的選單拿掉，只有簡報桌可以走過去。簡報桌是 CH4 自己的輕量元件 `Ch4BriefDesk.tsx`，借第二章桌子和電話的圖（唯讀，`BriefDesk.tsx`、`DeskStage` 沒動）：按擴音鍵，來電欄先是奧斯卡、夫人接進來時多一行，014、015 三張照片滑上桌。016 到 008 的順序在 `briefFlow.deskBeats`，全部在簡報桌播，工作站一句都不播（檢查會掃）。008 播完出現「今晚的目標」，這時工作站的熱點才打開。卷宗落在鍵盤上（照 `CH4_file_mock_720`），兩張分頁、英中切換，收起來放在左邊緣，之後隨時能再打開。時刻條重做：五站表、說明會那一段、一個估計（22:14，22:01～22:27，12%）、資料來源；估計、按鈕、最晚離開的線要 R2 之後才出來；21:31 起中央車站那一列標「還沒回報」。20:41 快轉到 21:05，登船那一格，009A 起右欄有袖扣鏡頭小圖，022B 時人點亮，接 023～025。21:06 之前工作站沒有圖書室。 |
| 場二（`34e9b76`） | 進圖書室：il_sp4_01_library 滿版、21:06 標籤、慢慢推，介紹卡一張一張出來（028 時夫人、少校、佩爾，030 時海爾，每張 2.5 秒），可以略過，最後整張縮進左欄；暖場時留在左欄，21:10 換回袖扣鏡頭。卡片和右欄用同一套身分（`Plates` 的 `MONO`）。21:10 開場順序 036、036C、036D、034、035、035A，036E 出 S1（標題頁 S0 先出）；S1 的註腳按鈕在 R1 之前。B1 四種反應改成台詞（039_P…、_SOFT、_HARD、_WRONG、_W2）。AUC 四個選項（當場糾正少校／先給少校台階，再糾正／從頭解釋一遍／放過少校）：解釋播 045_ROC_OK＋045_DASK，放過算逾時（045_PASS）。倫德站：夜車那一格、046、R2、049A、訂線，還照過去的紀錄時播 049B 再問一次，告訴奧斯卡一律播 050A＋051_OSCAR，不再看默契。R1、R2 照頁尾整題改寫。寫 R 時時刻條在窄欄裡也看得清楚（刻度每 20 分鐘，估計那一行的說明換到第二行）。 |
| 場三（`44a11c1`） | 混淆矩陣、個案、外部驗證三窗：拼得不精準時播反應台詞（`briefFlow.reactionLine`：_SOFT／_HARD／_WRONG），精準的矩陣多播 055_SAB；補救題換字，答對 055_DASK，答錯 055_W2。校準：讓他自己問／給他一個詞：保費／替他寫整句；讓他自己問播 059_LET、059_LET2、060_LET，沒人開口播 059_NONE。21:31：播 061A 時時刻條切到中央車站「還沒回報」，再出 S5。外部驗證：066、067、067A，然後才出註腳按鈕（按鈕只在流程等它時出現，S1、S6 都一樣）；精準播 069_P；改口小題換字，五折交叉驗證播 069_OK。太早要表格和被拒都播 070_LATER；等問答在 21:43 播 070A，問答三個選項下面標時間（21:43、大約 21:46、大約 21:49）。矩陣的字「情報員／一般旅客」，R3 照場三換字。 |
| 場四接線（`1f850a1`） | 擷取：先播 071，再是少校要 ROC 那一題（073_DASK），三種回答各一句（073_CURVE、073_AGREE、073_WAIT）；表格在捲時隨口問的三題當場回（071_GV7＋071_GV7B、071_SLOW、071_PAGE），不再跳提示字。中央車站 074、075、076、077、077A。B9 換字（馬上問夫人的問題／讓少校先問／現在就走），讓少校先問播 077_DASK、077_SAB；催走那一題「先問完再走」。夫人的問題沒問精準或沒問，播 081_SELF 再 081_SAB。離席：艾達叫他走（080_DONE／080_TIME／080_TIME_LATE），門的選項換字，三種順序照 `briefFlow.leaveOrder`（21:50 以前、21:50～21:58、21:58 以後）。21:58 漫畫：A111 配登船口簽到卡（登船口簽到・21:58），083 之後切 A112 播 083A，角落標籤跟著換。`ch4-art` 把 A111、A112 算成接上。 |
| 最晚離開（`8df04b5`，製作人選甲） | TypeScript `sp4aRun`（`core.ts`）和 Python `sp4a_run`（`sp4_model.py`）逐行一樣改。計畫多兩個輸入：`line`（21:00 起算的秒）、`told`（場二有沒有告訴奧斯卡），倫德站之後寫進去。離席＝自然講完；有線而且線比自然講完早時，告訴過就線一到走，沒告訴晚 120 秒；不早於擷取結束（開表＋擷取秒數），不晚於自然講完。離席時夫人的問題還沒開始（自然講完前 180 秒，剛好等於也算）就跳過提詞，夫人自己問（081_SELF＋081_SAB），照「直接收尾」計分（第十窗不算）。撤離餘裕用真正的離席時間算（21:50 以前 2、21:55 以前 1）。結果多三欄 `depart`、`depart_sec`、`depart_by`（`'done'`／`'line'`），`ci_ch4_flags` 沒加欄位，`exitMargin` 的值從離席時間來。計畫裡沒有線（舊存檔）就照舊的算法。艾達叫他走的那句、離席三種順序、時鐘都看離席時間。真值重產，pytest 加 L01～L12，R 對照照跑（R 不驗狀態機，CSV 沒變）。 |
| 模擬對照表 | 同一組輸入，加線前 → 加線後；評等用 `gradeSp4a`，判斷那一欄的輸入四個都給 true，判斷不受影響所以沒列。行動、分析是評等。<br>L01 V01＋21:45 告訴：離席 21:50 → 21:47:48（擷取到 21:47:48 才完），餘裕 2 → 2，行動 A → A，分析 A → A。<br>L02 等佩爾問完＋21:50 告訴：21:56 → 21:53:48（擷取結束），0 → 1，B → B，A → A。<br>L03 同上，沒告訴（21:52）：21:56 → 21:53:48，0 → 1，B → B，A → A。<br>L04 讓少校先問＋21:50 告訴：21:53 → 21:50（線），1 → 2，B → A，A → A；夫人的問題 21:50 才開始，跳過，計 7 窗 → 6 窗，精準 7 → 6，S 0 → 4（第十窗精準本來會再減 4）。<br>L05 同上，沒告訴：21:53 → 21:52，1 → 1，B → B，A → A（21:52 時夫人已經問了，第十窗照算）。<br>L07 佩爾問到一半插話＋21:50 沒告訴：21:54 → 21:52，1 → 1，B → B，A → A。<br>沒變的：L06（線 21:55 晚於自然講完 21:54）、L08（先讓夫人問，擷取 21:56:03 才完，晚於自然講完 21:56）、L09（線 22:05）、L10（現在就走，擷取 21:47:48 晚於 21:47）、L11（線 21:45 晚於 21:38）、L12（沒告訴，21:57 晚於 21:56）。<br>變的只有離席時間，和離席時間帶出來的餘裕、行動評等、L04 跳過第十窗（單子要的「照直接收尾計分」）。其他數字都沒動：同一組輸入的開表時間、H、擷取、列數、擷取秒數、開表時的 S／D／E、自然講完都一樣（pytest 逐組比），沒告訴的 +120 秒只影響離席。 |
| 已驗 | `npm run check` 123 項全過，新的 `checks/ch4-briefing.ts` 7 項：停播的八句沒在播；016 到 008 在簡報桌、工作站一句都不播；21:06 之前沒有圖書室；每一窗各種結果播哪一句、台詞都在劇本裡；倫德站不看默契；三種離席順序、舊存檔沒有離席時間時用自然講完；R1、R2 解答等於頁尾（54.8%、22.2%、4.9%，上限 0.994%，1,497；60%、21:50，結果卡註記 30%、21:55），兩題每個錯的積木都不過、都有檢查訊息；TS 和 Python 的 sp4aRun 34 組逐欄一樣（含 L01～L12；腳本化 B5 的 log 兩邊本來寫法不同，比之前先統一）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 246 項、`verify_sp4.R`（578 列，ALL SP4 CHECKS PASSED，最大差 2.5e-14）、patch `--check` 全過。無頭 Edge：1920×1080 從 CH4 序幕一路打到船內開場，沒有跳段（讓少校先問、夫人的問題逾時、最晚離開沒動，留在預設 22:05）；1920×1080 另一輪從工作站打到船內，最晚離開設 21:50、告訴奧斯卡：遊戲裡的結果 自然講完 21:53、離席 21:50（線）、餘裕 2、6 窗，畫面上 21:47 夫人自己問、21:50 播 080_TIME、門、佩爾、簽到卡。1280×720 一場一場打過：每窗精準和不精準、AUC 四個選項、倫德站告訴和先不說、太早要表格、等問答、21:58 三種順序。簡報桌連續 21 句：每句一出完就推，45 秒；照正常閱讀速度估 2 分鐘到 2 分半。進圖書室一段（四張卡）點最快也要 14 秒左右，比單子寫的 6～8 秒長。 |
| 未驗或已知 | 英文欄位沒處理：改過的句子英文還是舊的，新句子是空的。舊存檔、重新整理沒驗（章節中途不存檔）。最晚離開的預設是 22:05（原本就這樣），玩家沒動那條線時新規則不會有作用。主資料夾：我把 `CH4_apply_patch.py` 帶錯參數跑了一次（它不認 `--help`，照套用跑），主資料夾兩份 `ch4_script.json` 的 035A 被換成定稿字；發現後當場換回舊字，兩個檔案現在跟 HEAD 一位元不差。上一段對話裡我關掉的無頭 Edge 有四個是另一個對話的（PID 43072、41720、38764、42028，用 8311 埠），那個對話的截圖可能被打斷。畫面上還有「舷梯」「遙測」的地方在別條線的檔案：船內那一幕、`ShipEscapeMap`、R4、`Ch4Summary.tsx:259`。080_DONE 在選「現在就走」之後也會播（照場四）。「不打斷擷取」我解讀成離席不早於擷取結束。船剖面小圖（A114／A113）照單子等船內線合回再做，這次沒做。 |
| 待審 | DOC-19 路況卡沒有入口，先不顯示。R 題目的提示和檢查訊息（下面那一段）。進圖書室的長度。簡報桌的長度。夫人的字幕標「范德堡夫人・無線電」。卷宗收在左邊緣，跨幕都在。029_SUSP 停播後工作站不再看夫人起疑。 |
| 下一棒 | 製作人看截圖、審「待審」。船內線合回主分支後，把主分支合進簡報線，做登船時的船剖面小圖（`ShipCutaway` 的 `cover`）。三條線合回後照總單做全章驗收。 |

**R 題目的提示和檢查訊息（待審）**
R1 目標「300 個一般旅客都沒被誤報，誤報率最高可能到多少？要驗幾個人才夠？」。概念提示「300 個人都沒被誤報，不代表誤報率是零。就算真正的誤報率是 1%，300 個人剛好都沒事的機會也還有 5% 左右。」語法提示「`1:2000` 是 1 到 2000 的一整排數字，算式會一次算完整排。`which()` 回答「哪幾個位置是 TRUE」，後面加 `[1]` 取第一個。」檢查訊息：次方放 600「600 是驗證名單全部的人數，裡面有 300 個是情報員。誤報只會發生在一般旅客身上，次方要放一般旅客的人數。」；次方放 claim「次方要放的是人數：有幾個人都沒被誤報，就乘幾次（1 − 誤報率）。」；「請把上限存進 p_upper。」；「p_upper 算出 X，跟小字對不上。上限是 1 − alpha^(1 / 一般旅客的人數)。」；n_need 是 NA「1 到 2000 人裡一個夠的都沒有。比的對象要是 5%（alpha）：誤報率真的只有 0.2% 時，n 個人都沒被誤報的機會掉到 5% 以下，才算驗夠了。」；用 sum「那是 1 到 2000 人裡一共有幾個夠，不是第一個夠的人數。要的是位置。」；用 max「max 只回答最大的那個值（TRUE），不回答它在第幾個位置。」；其他「n_need 算出 X，跟上限對不上。要的是第一個夠的人數。」
R2 目標「照今晚這三段，阿爾托博士在散會前趕到的機會有多大？他最早可能幾點到登船口？」。概念提示「同一個分布可以問兩個方向。給一個時間，問「比它早到的機率」用 `pnorm`。給一個機率，問「對應到幾點」用 `qnorm`。」語法提示「`pnorm(時間, mean = , sd = )` 回答機率。`qnorm(機率, mean = , sd = )` 回答時間。」檢查訊息：「請把機率存進 p_before。」；NaN「p_before 算不出來（NaN）：qnorm 要的是一個機率，65 是時間。給時間、問機率要用 pnorm。」；dnorm「p_before 是 X：那是曲線在 22:05 那一點的高度，不是機率。要的是比 22:05 早的機會。」；「p_before 算出 X，跟今晚這三段對不上。用 lib 和 sd_all，問比 65 早的機率。」；「請把最早的時間存進 earliest。」；給成機率「earliest 是 X：這是一個機率，不是時間。給機率、問幾點要用 qnorm。」；取 0.5「earliest 算出 X，就是平均（幾點）：一半的機會比它早。最早的時間要取只有 5% 的機會更早的那一點。」；取 0.95「earliest 算出 X，大約幾點：那是只有 5% 的機會比它更晚的時間。我們要的是最早，取 5% 那一端。」；其他「earliest 算出 X，跟今晚這三段對不上。用 gang 和 sd_all，取只有 5% 的機會比它更早的時間。」
R3 目標「照夫人協會的數字，門檻 0.5 和 0.8 一年差多少錢？最壞的情況下，被點名的船東有幾成真的有問題？」。概念提示「驗證名單一半是情報員，所以被點名的人看起來全都對。夫人的協會 200 個船東裡才 1 個有問題，同樣的誤報率會讓名單上大部分是沒問題的船東。」語法提示「c(diff_fn = …, max_fp = …) 把幾個結果排在一起，每個都有名字。round(x, 4) 取到小數第四位。」檢查訊息：「0.8 一年多放走的人要賠多少錢，要存進 diff_fn。」；乘錯「diff_fn 算出 X：乘的是錯擋一個少收的保費。多放走的是有問題的船東，要乘漏掉一個要賠的錢。」；「diff_fn 算出 X，跟夫人報的數字對不上。多放走的人數乘上漏掉一個要賠的錢。」；「最壞的情況下 0.5 錯擋的人少收多少保費，要存進 max_fp。」；用 0.2%「max_fp 算出 X：用的是簡報說的 0.2%。最壞的情況要用 R1 算出的上限：只驗了 300 個人，誤報率可能高到那裡。」（補修 4 換的字）；「max_fp 算出 X，跟上限對不上。沒問題的船東數乘上限，再乘少收的保費。」；「最壞的情況下被點名的船東有幾成真的有問題，要存進 ppv_worst。」；用簡報的誤報率「ppv_worst 算出 X：用的是簡報說的誤報率。最壞的情況下錯抓的人數是沒問題的船東數乘上限。」；其他「ppv_worst 算出 X，對不上。分母是「真的抓到的」加「錯抓的」，錯抓的人是沒問題的船東數乘上限。」

截圖在 `BUILD/qa/round2_ch4_briefing/`：`1280x720/` 65 張，一場一場打，檔名是順序和那一刻（01～11 場一，12～26 場二，30～42 場三，50～66 場四，`11_ws_2106_B0` 是 21:06 的工作站）；`1920x1080/` 38 張，01～69 是從序幕一路打到船內那一輪，70～74 是最晚離開 21:50 那一輪（夫人自己問、080_TIME、門、085_M1A、簽到卡）。

**補修（製作人 2026-12-19 看過上面的回報後決定，`CH4_LANE_briefing_Claude.md`〈補修〉七項加〈等船內線合回後補的一項〉）**

| 項目 | 目前狀態 |
| --- | --- |
| 合主分支（`432c6fa`） | 主資料夾的對話把船內線合進 `round2/batch1-tideline-replay`（`851be55`）後，我把它合進簡報線。衝突只有單子說的兩個檔：`ch4-art.ts` 留 `SHIP_WIRED` 和 `COMIC_WIRED`，`ONLY` 兩份都扣（還只匯入的圖一張都不剩，改成 `same(ONLY, [])` 驗），檢查名稱合成一句，可以讀 `ch4stage/` 的檔案五支都留（AaltoFile、LibraryCam、harbourGeo、shipGeo、Ch4Comics），`COMIC_WIRED` 那兩行留著；`index.ts` 船內和簡報兩組都留。其他檔自動合好。合完 131 項全過，船內線 8 項、簡報線 7 項都在。 |
| 字幕名字（`5c56579`） | 簡報桌開著時，字幕換成 CH4 自己的 `DeskSubtitles`（`Ch4BriefDesk.tsx`，樣子跟 2304 室那一份一樣），名字照 `briefFlow.DESK_SPEAKER`：夫人的 8 句（011、013、014、015、018、019、019A、019C）都寫「范德堡夫人（電話）」，其他人照舊（奧斯卡・無線電、艾達、米洛）。簡報桌關上以後回到共用的 `Subtitles`，進圖書室以後夫人的句子照舊。共用元件、兩份劇本檔都沒動。 |
| 當前目標（`5c56579`） | 走到簡報桌、還沒接通時照舊寫「走到簡報桌，接通奧斯卡」；按了擴音鍵就收掉（淡出）；008 播完出現「今晚的目標」照舊（`briefFlow.deskGoal`）。 |
| R3 檢查訊息（`5c56579`） | 換成「…最壞的情況要用 R1 算出的上限：只驗了 300 個人，誤報率可能高到那裡。」，`tasks.ts` 裡沒有「撐得住」了。 |
| 截圖 11（`5c56579`） | `1280x720/11_ws_2106_B0.jpg` 重拍成現在 21:06 的樣子（左欄是圖書室插畫、暖身的新詞塊）。另外加 `02c_desk_vdb_phone_name.jpg`（夫人第一句，字幕名字和電話上那一行對得上，左上的目標已收掉）。 |
| DOC-19 | 照現在，不顯示，沒動。 |
| 登船的船剖面小圖（`b1491bb`） | 009A 時左欄換到新的「船剖面」分頁（分頁依序：夜車時刻條、船剖面、檔案與議程），放船內線的 `ShipCutaway`，用 `cover`：整艘船蓋著 A114。022 起奧斯卡沿格子圖從登船口走大樓梯（4PM→5PM→6PM→7PM，023～025 走到圖書室門口 7PA），每格 0.62 秒，走到哪一格揭開哪一格。指到的手下在揭開的格子裡出現、閃一下、掛標籤：022 平頭的（登船口旁）、戴圍巾的（五層前段，賭場門口）、戴灰手套的（六層後段套房），022A 戴戒指的（七層圖書室門口再往船尾一點，跟著少校）。站的位置照船內線一開始的位置（`core` 的 START），手下的名字用船內線的 `PURSUER_ZH`。022B 羅許的人是四個灰色菱形（登船口兩個、賭場一個、七層樓梯口一個，跟船內格子圖的灰色菱形同一組格子），登船口那兩個旁邊寫一次「羅許的人」，同時袖扣鏡頭小畫面裡的人亮一下。台詞說完和走完都到了才往下一句。21:06 之前收掉，進圖書室後的分頁沒有船剖面。`ShipCutaway`、`shipGeo` 都沒改，位置都用 `shipGeo` 的算法（`cellPoint`、`standOf`、`fitCrop`）。量到的：1280×720 剖面 902×284 px（高度先滿，左右留海），每層約 32 px 高，人影 28 px，標籤 12 px；1920×1080 剖面 1389×466 px，人影 46 px，標籤 14 px。袖扣鏡頭小畫面照舊在右下，剖面不會被它蓋到。標籤原本放在頭頂，會蓋住上一層的人（門口時蓋到奧斯卡），改放在人影旁邊、同一層裡，往大樓梯的反方向。順手修了 `BriefingStage` S3 表格左上角那一格的樣式（`border` 簡寫跟 `borderTopColor` 混用，React 開發模式會警告，是我做圖書室鏡頭時留下的）。 |
| 已驗 | `npm run check` 133 項全過（131 加兩項：簡報桌字幕名字、目標、R3 換字；登船：三句的順序、每一步都相鄰、四個手下各指一次、被指之前那一格還蓋著、被指時揭開、羅許的人在揭開的格子裡、字不小於 12 px、21:06 之前收掉）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 246 項、`verify_sp4.R`（578 列，ALL SP4 CHECKS PASSED，最大差 2.5e-14）全過。兩份劇本檔、`components/`、`ShipCutaway.tsx`、`shipGeo.ts`、`ShipEscapeMap.tsx` 跟合併後一樣。無頭 Edge：1280×720 和 1920×1080 各一輪，從 CH4 序幕打到 21:58 之後進船內，沒有跳段（詞塊每窗選第一排、R1～R3 用「填入解答」、按放大註腳）；兩輪簡報桌都是 21 句，奧斯卡 8 句（・無線電）、范德堡夫人 8 句（（電話））、艾達 3 句、米洛 2 句。1280 那一輪有 S3 的樣式警告，修了以後 1920 那一輪主控台沒有錯誤也沒有警告。登船另外各拍一輪：`09_board_009A_cuff_covered`、`09b_board_022_gangway`、`09c_board_022_deck6`、`09d_board_022A_ring`、`10_board_022B_roche_cuff_glow`、`10b_board_023_library_door`（兩種尺寸都有）；舊的 `09_cuff_cam`、`10_cuff_glow`、`09_cuff_mini`、`10_ws_pre2106` 是時刻條上疊袖扣鏡頭的舊樣子，刪了。 |
| 未驗或已知 | 英文欄位沒處理（同上）。減少動態下的登船只看了程式（走路直接到格子、閃一下拿掉，是 `ShipCutaway` 原本的做法），沒拍。登船時切到別的分頁再切回來、舊存檔、重新整理沒驗。台詞推得很快時，下一句會等奧斯卡走完那一段（022 最多大約 4 秒）。1920×1080 剖面和袖扣鏡頭之間空著大約 180 px。戴戒指的人影顏色在圖書室暖色那一格比較淡。 |
| 待審 | 手下的標籤：場一的表寫「平頭、圍巾、灰手套、戒指，不動」，船內線照場五改成「平頭的、戴圍巾的、戴灰手套的、戴戒指的」，我用船內線現在的叫法，整章一致。灰色標記：場一寫「羅許的人」（也跟 022B 的台詞一樣），船內格子圖的圖例照場五寫「羅許的保全」，我照場一寫「羅許的人」，兩處不一樣。手下站的位置和誰先出現（照奧斯卡往上走的順序：平頭的、戴圍巾的、戴灰手套的、戴戒指的）。字幕名字的做法（簡報桌用自己的一份字幕）。 |
| 下一棒 | 製作人看登船那六張截圖、審「待審」。簡報線不再等別的線；三條線合回後照總單做全章驗收。 |

給製作人：`CH4_apply_patch.py` 只認 `--check` 和 `--root`，其他參數（包括 `--help`）一律照「套用」跑，請不要用別的參數試它。

<a id="ch4-ship-claude"></a>
### CH4 船內線回報（2026-12-19）

**Claude Code · 依 `CH4_ALL_Claude.md` 與 `CH4_LANE_ship_Claude.md`，在 worktree `D:\Projects\Statsoft_final_wt\ship`、分支 `round2/ch4-ship`（從 `1d0ad27` 開，含套台詞的 `980e2e0`）做，主資料夾一個檔案都沒碰。三個提交：`a2a01e1` 接線、`a51404a` R4 和旗標、`07d7b6f` 畫面；截圖另外兩個提交 `77acc1b`、`9ebf7d4`。HEAD `9ebf7d4`，沒合併、沒推遊戲。** 台詞一個字都沒動（兩份 `ch4_script.json` 沒改）。判定、計分、模擬沒動：54 種選法的被看見次數和延誤跟 `1d0ad27` 一樣，機率雲、路線風險、攝影機更新跟 `1d0ad27` 一樣（指紋 `533b46c1`，924 筆）；R4 七種拉法的答案跟 Python 的 `sp4_truth` 一樣（1e-12）。只改 CH4 的檔案，例外只有單子要的存檔欄位：`engine.tsx` 的 `Ch4State` 加一欄（共用檔，只加這一欄和預設值），`Ch4Summary.tsx`（港區線的檔）只在寫旗標的呼叫加一行。附件（`CH4_spec/`、patch、單子）沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 1 接線（`a2a01e1`） | 船內不再跳提示字（檢查會掃）。換成台詞的七句：089_ALLEY（走船員巷子）、089_STAND（在選項前停太久、原本的規則加一格延誤時，選完播）、094_WAIT、096_QUIET、099_PILOT（引水梯，接 099_SUPPLY）、098_CASINO、098_SIX（看賭場、六層走廊攝影機）。拆出來的七句緊接在原句後面：088A、089_SPOT2、092A、096_CALLOUT2（點破、不點破都播）、097A、099_SUPPLY2、099_GANGWAY2。選項照場五：備餐間「走船員巷子／艾達自己決定」「「那就第二條走廊。」／照奧斯卡的話回他」「側門出去，混進大樓梯散場的人」；船尾樓梯「往下，六層不停」「往上，躲進八層冷凍庫」「讓奧斯卡自己選／他會往下」；五層「巷子／艾達想走這邊」「賭場／奧斯卡想走這邊」；點評「他又開始評地毯了。」「「奧斯卡，你每次怕，就會開始點評。」」；出口「四層登船口」。攝影機按鈕「4 層登船口」，斷訊題目「二十秒斷訊：要米洛再拉哪幾條紀錄？」。被看見、延誤的加法抽成 `core.ts` 的 `shipTally`，結果跟原本一樣。 |
| 2 R4 和旗標（`a51404a`） | R4 第二格答案 `sum` → `prop.table`，範本第二行 `post <- ⟦norm⟧(raw_post)`，選項 prop.table「換成比例（加起來是 1）」、sum「加總」、max「最大值」；第一格的選項說明「沒有別的紀錄」「再乘一次聲音」「米洛拉出的紀錄」「不用別的紀錄」「雷達漣漪」。目標、紀錄標題、說明照場五。數字沒變：沒拉紀錄時艙壁 0.8926，拉雜訊底＋電池 0.9911。新欄位見下面那一列。 |
| 3 畫面（`07d7b6f`） | 新元件 `ShipCutaway.tsx`（位置、尺寸都在 `shipGeo.ts`）。左欄上方一條全船小圖：A113 當底，A114 只留外緣一圈疊上去當船殼邊（`A114r`，`BUILD/tools/ship_hull_rim.py` 從 A114 產生，只改透明度，不透明範圍在 A114 裡面；整張 A114 疊上去會蓋住艙房），下面格子圖照舊。小圖的位置全部從現有的格子、路線、機率雲算，沒有另外一套。每個行為見下一列。水密門：斷訊開始到選完原因，右側插畫格（奧斯卡肖像那一格，同樣的相紙框和高度）換成 A115，題字「梯井・水密門／斷訊中」；094_OK、094_MISS、094_WAIT 那一句換 A116「回線」，奧斯卡說話時右下角有聲波；094_OK_V 起回到肖像。畫面上的字：「四層 登船口」；圖例標題「上校的手下」，四個人「戴戒指的／跟在少校後面」「平頭的／登船口」「戴圍巾的／賭場門口」「戴灰手套的／六層套房」，灰菱形「羅許的保全」；「會經過」用同樣的名字；斷訊那條「22:01:10 斷訊・紀錄」，第一行「音訊」改「聲音」。 |
| 小圖每個行為 | ① 奧斯卡的人影沿選的路走：**做了**。選完那一刻從現在的格子沿 `ROUTES` 一格一格走（每格 0.62 秒，走路動作是換腳），台詞說完站到停點；格子圖的白點跟著走。② 走到哪一層哪一層亮：**做了**，他那一層暖光、其他層壓暗。③ 四個手下四色剪影站在最可能的那一層、越不確定越淡、顏色跟機率雲一樣：**做了**，層取機率加總最大的那層，左右取那層的加權平均，淡淡程度 0.28＋0.72×那層的機率。④ 米洛報到誰誰閃一下：**做了**，9 句（087、089_SPOT2、090、094_MISS、095、096_CASINO、098_CAM、098_CASINO、099_PILOT），有幾句是奧斯卡講的。⑤ 看攝影機時那一層亮出小鏡頭和小截圖：**做了**，按下去鏡頭和光錐先出來，等 20 秒那段結束跳出截圖（賭場 il_sp3_01_main_hall、登船口 il_sp4_05_gangway_guards），米洛那句說完再留 2.6 秒。⑥ 斷訊 20 秒蓋雜訊、人影變問號：**做了**，到選完原因為止。⑦ 滑過格子圖的層，小圖那一層亮；滑過選項畫虛線：**做了**。⑧ 寫 R 時收成一條：**做了**，只剩奧斯卡那一層（斷訊時寫「斷訊中」，平常寫層名）。⑨ 「整艘蓋著船殼、逐格揭開」：**做了**，`cover={{ revealed: ['7:3', …] }}`（層:0～5，每層切六格），用 A114 挖洞；只在獨立頁面看過畫得出來，簡報線還沒接。減少動態：走路直接到停點、雜訊停成一張、鏡頭紅燈不閃；閃一下整個拿掉，沒有替代。 |
| 量到的數字（1280×720） | 小圖 902×250，縮放 0.49，每一層 28～29 px（最上層 33 px），比單子估的 30 px 略小。奧斯卡的人影 28×25 px；剪影 6×25 px（米洛站姿的輪廓很瘦），靠顏色和腳下的光暈認，四色分得出來，看不出臉和配件（截圖 01、13）；問號約 23 px。攝影機小截圖 171×96，題字 10 px。圖例名字 11 px、小字 10.5 px，「會經過」12 px。寫 R 時收成的那一條高 40 px、層名 12 px。1920×1080：小圖 1389×415，縮放 0.81，每層 43～46 px，人影 47×42、剪影 10×41，小截圖 210×118；圖例名字 14 px、小字 13 px，「會經過」15 px。沒有看不清楚而拿掉的行為。 |
| R4 的提示和檢查訊息 | 概念提示：「三種原因都會讓聲音一下子斷掉，這條紀錄在三種原因下的機率幾乎一樣，乘進去等於沒乘。真正分得出來的是訊號怎麼掉：一層一層往下掉的是金屬艙壁。」語法提示：「prior * l_aud 會把三個數一個對一個相乘。prop.table() 把一排數字換成比例，三個數加起來等於 1。」範本註解「# 事前乘上每一條紀錄的機率，再換成加起來是 1 的比例」，setup 註解「# 每條紀錄長成這樣的機率：依序是艙壁、干擾、電池」，自由輸入「# 目標：post ＝ 看過紀錄之後，艙壁、干擾、電池三種原因各有多可能（加起來是 1）」。檢查訊息：「post 只剩一個數 X：加總或取最大值會把三個數併成一個。要的是三個加起來是 1 的比例，用 prop.table()。」（新加的，填 sum、max 會到這句）「請把三種原因各有多可能存進 post（三個數）。」「post 加起來是 X：還沒換成比例。三個數要加起來等於 1，用 prop.table()。」「post 艙壁 X：米洛拉出來的紀錄沒有乘進去。雷達漣漪三種原因都一樣，它分不出是哪一種。」「post 艙壁 X，跟紀錄對不上。」 |
| 新欄位 | 狀態 `Ch4State.p2By: 'ada' \| 'oscar'`，預設 `'ada'`；選「讓奧斯卡自己選」存 `'oscar'`。旗標 `ci_ch4_flags.stairDecidedBy: 'ADA' \| 'OSCAR'`，結算時寫入；讀用 `readStairDecidedBy(f)`（`start.ts`），沒有這一欄（舊存檔）或值不對一律 `'ADA'`。方向照舊：讓奧斯卡選還是往下。第五、六章沒讀它。 |
| 已驗 | `npm run check` 124 項全過（原本 116 項，加 `ch4-ship.ts` 8 項：七句換台詞的條件和船內沒有提示字；拆出來的七句、選項的字、沒有停播句；54 種選法和指紋；R4 七種拉法等於真值、sum／max 不過、說明；新欄位預設和舊存檔；奧斯卡每一步都沿通道、停在對的格子（12 段、60 步）；剪影的層和淡淡程度從機率雲算、點名的 9 句真的提到那個人、攝影機截圖；畫面上的字、水密門的順序、寫 R 收成一條；`ch4-art` 改成 A113～A116 算接上、`shipGeo` 可以讀 ch4stage）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 232 項、`verify_sp4.R`（ALL SP4 CHECKS PASSED）全過。無頭 Edge 打船內，1280×720 和 1920×1080 各兩輪，從 087 打到港區開場，沒有跳段，R4 在 R 實驗室選積木送出。第一輪：側門、往下（先合起來算）、拉雜訊底＋電池、艙壁、看賭場攝影機、賭場、點破、看登船口攝影機、登船口。第二輪：第二條走廊、看六層走廊攝影機、讓奧斯卡選、不拉紀錄、干擾或電池、巷子、引水梯轉補給門。1280×720 另外用減少動態打完第一輪。單子要的「從登船口第二位博士出現打到下船」：1280×720 從簡報工作站開頭打（詞塊每窗選第一排第一個、R1～R3 用「填入解答」、按放大註腳），經過 082～086 進船內，照第一輪的選法打到港區開場，沒有跳段（`full_log.txt`；087 有播，通話紀錄裡有，是我的擷取漏記）。083A、084_EMPTY、085_PELL 等簡報線的句子還沒接，所以沒播。每輪播過的句子在 `run*_log.txt`。 |
| 未驗或已知 | 英文欄位沒驗。舊存檔、重新整理沒驗（章節中途不存檔）。「整艘蓋著船殼」只在獨立頁面看過，奧斯卡和剪影畫在船殼底下，揭開的格子才看得到，簡報線要的樣子可能不一樣。台詞點得很快時人影走不到停點，台詞說完直接跳到停點。089_STAND 是原本的延誤規則：在選項前停太久就播，截圖那幾輪因為停下來拍照，在備餐間或出口播了。斷訊時地圖標題還是「22:00 船尾樓梯：往上還是往下？」，到 P3 才換（原本就這樣）。 |
| 待審 | 剪影：沒有專屬的圖，用現有 A28（米洛站姿）的輪廓染四色；奧斯卡用 A08 走路圖的輪廓。六層走廊攝影機沒有指定截圖，暫用 il_sp4_04_service_corridor。小鏡頭和光錐是程式畫的。閃一下也用在奧斯卡點名的句子（不只米洛）。A114 只留外緣當船殼邊（`A114r`）。P3、P4 的場景插畫（員工走廊、大賭廳、登船口守衛）原本疊在地圖右上角，小圖放上面之後會蓋住船尾，搬到右側插畫格，題字「五層・船員巷子」「五層・大賭廳」「四層・登船口」，這段時間看不到奧斯卡的肖像。斷訊那條第一行「音訊」改成「聲音」（場五的 092A 叫「聲音」）。R4 的提示和檢查訊息（上面那一列），新加的「只剩一個數」那句。094_OK_V 起回到肖像，A116 只在回線那一句。圖例在 1920×1080 放大到 14 px。剪影很瘦（6 px 寬），要不要另外畫四個手下的小剪影。攝影機小截圖題字 10 px。減少動態時沒有「閃一下」。 |
| 下一棒 | 製作人看截圖、審「待審」。合回主分支後，簡報線接 `ShipCutaway` 的 `cover` 用法；三條線合回後照總單做全章驗收。 |

截圖在 `BUILD/qa/round2_ch4_ship/`：`1280x720/`、`1920x1080/` 各 25 張（1280×720 另有減少動態 3 張、從簡報打過來的 `full_01` 登船口第二位博士、`full_15` 下船），檔名是輪次和時刻。run1：01 087 點名戴戒指的、02 備餐間滑過側門（虛線）、03 走路中、04 船尾樓梯、05 斷訊中（雜訊、問號、A115）、06 R4 填好（小圖收成一條）、07 R4 跑完、08 斷訊原因、09 回線（A116）、10 看賭場攝影機（鏡頭和光錐）、11 賭場截圖、12 五層、13 出口（登船口截圖）、14 走向登船口、15 下船。run2：01 備餐間、02 船尾樓梯（看過六層走廊）、03 斷訊、04、05 R4（沒拉紀錄）、06 094_MISS（A116）、07 五層、08 走巷子、09 出口、10 補給門下船。`1280x720/reduced_*` 是減少動態的三張。

<a id="ch5-all-claude"></a>
### CH5 全章回報（2026-12-19）

**Claude Code · 依 `CH5_ALL_Claude.md`，在 worktree `D:\Projects\Statsoft_final_wt\ch5`、分支 `round2/ch5-all`（從 `1d0ad27` 開）做，主資料夾一個檔案都沒碰。七個提交：`ffdd1be` 套台詞（只有兩份 `ch5_script.json`，照 `CH5_apply_patch.py`）、`e634ca9` 匯入 A120～A127、`aa35dd6` 場一到場八、`66ee5a2` 換字、`a9c0a4d` 檢查、`a316f02` QA 時的補修、`d4c6148` 截圖。HEAD `d4c6148`，沒合併、沒推遊戲。** 台詞一個字都沒動（檢查 1 對過 199 句的指紋）。判定、計分沒動：`gradeCh5` 對 240 組輸入的結果跟 `da0b7df` 一樣（指紋 `f68cf9db`）。統計數字只改單子明講的：場一列數，以及 R1、R2 改用抓到的列。`ci_ch5_flags` 的欄位沒變。共用元件、`core.ts`、其他章都沒動，例外只有單子允許的第三章 `askedNoor`（`start.ts` 加一個可省略的欄位，`Ch3Summary` 存檔時寫進去）。附件（`CH5_spec/`、patch、單子）沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 場一　序幕到開表 | 序幕一格不說話，接章名卡。入座後照第四章抓到幾列播 `CH5_005_FULL`／`_MID`／`_PARTIAL`，驗證表只顯示抓到的列。海爾簡報七張縮圖，翻到總結頁點小字「現場示範：以真實個案展示」，字會放大釘上情報牆。 |
| 場二　拆那張表 | R1（`table`＋`subset`）、R2（兩條 `lm` 比 R²）都用玩家抓到的列；不到 200 列時，照退路把第 N+1～200 列用斜體淡字補上，R1、R2 用前 200 列。附錄 B 的數字從 600 列算，附錄 C 七個開關，`CH5_X02_GV7OFF` 之後關 GV-7。`label_src` 在場二就能打開，提早打開的話場六播 `CH5_044_EARLY`。 |
| 場三　公文與賴納 | 灰鷗帳戶清單點 BUD-04X → 預算室函（A121）、迴紋針、附件二、收文章（A122d）；收文章的框中間有一條線，所以字分兩格：「9/22 收文」「歸檔」。擴音電話叫醒賴納，R3 從表上用名字取分母，推一疊紙給賴納（113、93%、119 三疊）取代原本的三個選項。 |
| 場四　示範名單與樓下的車 | 照格式拼出 cd9d78c4（錯了可以重拼，也可以讓米洛拼），生日顯示 19XX，程式照 1972 算。桌上的擴音電話：判斷前按播 `034_STAY_TOLD`，判斷後按、04:25 才知道，三種都跑過。窗外那台車：最多查三條線索，線索疊在窗外那台車的圖上，判斷〔來看著他〕／〔來抓他〕。兩個限時小選擇（門口、火柴），時間到照預設走。 |
| 場五　藍廳十二手 | 芬克進門、邀請卡、紀錄單（有圈的手排最上面）、袖扣鏡頭錄影 12 格可以調、R4、筆記本。沒有藍廳紀錄時改用訓練牌局，標「訓練用」，不列入評價。 |
| 場六　兩張證據卡 | 盤子四張卡（EV-1 沒紀錄時不能選），夾子放兩張，同來源時芬克的手（A123）把重的那張翻過去，三選一（只算剩下那張／換一張／堅持兩張都算）。R5、R5b（打開 `label_src`），在標準答案來源的表上指出 P 那一格（指錯 C 先播 `X09_POINT_C`）。 |
| 場七　提奧多與四點的會 | 克羅爾檔案、複製品散布圖、R6、三張訂位存根拖到檔案上（也可以直接點）。 |
| 場八　04:25 的電話到衣架 | 電話三選一（A／B／C），抽屜便條三選一，尾聲衣架，結算卡與匯出 R。`ci_ch5_flags` 照舊寫入，第六章讀得到。 |
| 已驗 | `npm run check` 126 項全過（新的 `ch5-all` 10 項，見下）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 241 項全過。無頭 Edge 從第五章開頭打到結算卡，三輪各在 1280×720、1920×1080 打一次，另外第二輪在減少動態下再打一次，一共 7 次都沒有錯誤，也沒有 console error。三輪的條件照第 9 節：run1 600 列、圈 2 手、問過努兒、判斷前按電話、113 那疊、EV-2＋EV-3（不同來源）；run2 266 列、沒有紀錄、電話一直沒按、93% 那疊、EV-2＋EV-4（同來源）堅持、兩個計時都跑完；run3 450 列、有紀錄沒圈、沒問努兒、判斷後按電話、119 那疊、EV-1＋EV-2 換 EV-3、場二就打開 `label_src`。同一輪兩種解析度播的句子和順序一樣；減少動態跟一般的一樣。run1 在三幕各重新整理一次（`CH5_025A`、`CH5_X07_KEPT_VERA`、`CH5_050`），都接回該幕開頭（每幕一個存檔）。遊戲匯出的 `sp5_session.R` 六份，用 `Rscript --vanilla`（R 4.3.1，Base R）都跑到「執行完畢」。第四章存檔帶 600／450／266 列進第五章開頭，三種都對（`005_FULL`／`_MID`／`_PARTIAL`）。三輪的 `ci_ch5_flags` 放進第六章：開頭正常，`loadCh6Flags` 讀到三種便條，前門暗語只在電話 C 那一輪出現。第一到第六章的開頭各截一張比對，都正常。 |
| `ch5-all` 檢查（第 8 節） | 1 兩份劇本與 `lines.ts` 等於定稿（199 句 `講者|中文` 的指紋）。2 停播的 21 句沒有任何程式碼叫得到；新增的 50 句叫得到；每一句沒停播的都有人叫。3 句子順序：照單子第 7 節排的兩串（工作站、辦公室），比對原始碼裡叫的先後，加上每個條件分支的判斷式（照退路，見下）。4 R1～R6（含 R5b）照標準答案算得出、常見錯誤給對的訊息：R4 用三種藍廳紀錄，R5 用所有兩張卡的組合。5 評價：240 組種子輸入，指紋跟 `da0b7df` 一樣。6 停用的字（薩賓娜、外勤、荷官、正例、負例、參考值、喊注路徑、仿製、假說、存查等）在畫面上看得到的字和台詞裡都沒有。7 畫面上生日是 19XX，編號是 cd9d78c4。8 `ci_ch5_flags` 欄位不變；舊存檔（沒有 `capturedRows`、`askedNoor`）讀得進來。另外改了一項舊檢查：`ch3-all` 的「ch3 全章 5」原本認第五章的舊句子，換成 `CH5_067C`／`CH5_067D`。 |
| 照退路做的 | ① 第 6 節要一場一個提交：八場都寫在同一支 `Ch5Workstation.tsx` 和 `Desk.tsx`，拆開會有提交編譯不過，所以場一到場八合成一個提交 `aa35dd6`。② 檢查 3 要跑出句子順序：序列是 React 裡的 async 流程，檢查環境跑不了，改成比對原始碼裡叫句子的先後和每個分支的條件式；真正的播放順序由 QA 的 7 次實打補上（`play_*.json`）。③ 不到 200 列：照單子的退路補到 200 列，補上的列用斜體淡字，左下寫「斜體淡字：第 N+1 到 200 列，米洛從投影機的檔案裡補回來的。」。④ 收文章 A122d 的框中間有一條橫線，一行字會被劃過去，所以分兩格寫。⑤ 附件二原本掀開後疊在公文上面，會蓋住主旨和收文章：改成從公文後面往右抽出一截，九條謄在左邊帳戶清單下面。⑥ 寫 R 的時候左欄會變窄（共用 `WorkstationShell` 的版面，不能改），驗證表和附錄改成上下排，表可以橫向捲動，窄的時候收起 oneway 欄。 |
| 沒做 | 英文欄位沒動也沒驗。拖曳只看了程式（存根和線索都可以拖，也都可以直接點），自動 QA 用的是點的。單子第 1 節「規格和單子不一致寫進回報」：實作時照「台詞和畫面上的字照規格、做法照單子」做，但我沒有逐條記下兩邊不一致的地方，這次列不出來。 |
| 未驗或已知 | 畫面上小於 12 px 的字都在共用元件：場景時鐘「距晚宴」、行動進度、無線電紀錄標題、R 終端分頁、說話人地點標籤、通訊視窗的「聆聽中」「冷靜」「緊繃」，照單子沒改（`measure.json` 有逐張紀錄）。1920×1080 有幾個畫面右下的無線電紀錄被行動進度擠到只剩標題（共用元件的版面）。DrawerNote 還是第一輪的 SVG 道具。QA 過程中發現並修好三個問題（`a316f02`）：海爾簡報縮圖連點太快會卡在舊頁、總結頁出不來（framer-motion 的 `mode="wait"`）；盤子裡的證據卡在 1280 寬擠成一團；寫 R 時驗證表只剩三欄。第六章的「外勤」「薩賓娜」照製作人決定留給第六章。 |
| 待審 | **換字**：步驟 11 和 QA 時換掉的 82 段字，逐條列在 `BUILD/qa/round2_ch5_all/wording_changes.md`（舊 → 新），主要是評價註記、總結頁、R4～R6 的目標、範本註解、概念提示和檢查訊息、匯出 R 的註解。**我自己寫的字**（規格沒有、我補上的）：三條線索的內容（街口攝影機、昨晚的紀錄、請奧斯卡自己看）；附件二九條和帳戶清單十四個單位；預算室函的主旨、說明（服務費 9.0% → 8.0%）、署名；三疊紙的標籤；區域圖的圖例；證據卡卡面四句（例如「示範名單 23:40 加上他」）和來源兩種（「羅許那邊的安排」「海爾自己改的名單」）、EV-3 註記「月台出事後 95 分鐘，示範名單才把他加上去」；R1～R6 的檢查訊息和提示；評價、總結、匯出 R 的改寫；「讓米洛照格式拼」；擴音電話的標籤「桌上的擴音電話」「賴納處長・家裡」「奧斯卡・白鴿洗衣店」；兩個限時小選擇的題目和選項（「照常下樓，讓他看你烘衣服」「關燈，假裝沒人」「從後門出去，沿著運河走」；「他起身時掉了一盒火柴：」「撿起來還他」「別動」）；筆記本上芬克記的縮寫（「柯倫：…」）；目標列和提示；驗證表補列的說明；場二提早打開 `label_src` 的提示。**樣子**：收文章分兩格、附件二抽出來加謄在左欄、盤子裡的卡改成可換行的小卡、R 題時驗證表上下排。附件二的條號還寫「第一條」到「第九條」（公文格式，沒改成阿拉伯數字），「十二手」照台詞的寫法留著。 |
| 下一棒 | 製作人看截圖、試玩、審「待審」，決定什麼時候合回主分支。合之前要先等第四章的分支收好，因為這條分支是從 `1d0ad27` 開的。 |

截圖在 worktree 的 `BUILD/qa/round2_ch5_all/`：`1280x720/` 110 張（三輪加減少動態）、`1920x1080/` 85 張，檔名是 `輪_編號_內容.jpg`；`openings_1280x720/` 是六章開頭和第五章接第六章。`README.md` 說明每一輪的條件和 `measure.json` 的讀法，`play_*.json` 是每一輪播過的句子，`sp5_session_*.R` 與 `rscript_*.out` 是匯出的 R 和 Base R 跑出來的結果，`driver/` 是自動打的腳本。

<a id="ch5-decision"></a>
### 製作人決定｜2026-12-19　CH5 全章台詞定稿

**Claude 對話版整理，製作人逐場批完。遊戲還沒動，交 Claude Code 一口氣做完。** 實作單是製作人本機專案根目錄的 `CH5_ALL_Claude.md`，附 `CH5_spec/`（八個分頁的匯出）、`CH5_dialogue_patch.json`（定稿）和 `CH5_apply_patch.py`（套用腳本），都未追蹤，不要跟遊戲一起提交。台詞稿是 Claude 文件[〈CH5 台詞工作稿〉](https://claude.ai/artifact/J1gEuumZZgvZMHD73svt4t)，只有製作人和 Claude 讀得到。在 worktree `Statsoft_final_wt\ch5`、分支 `round2/ch5-all` 做，不碰第四章。

- **台詞**　八場一共改字 127 句、換講者 2 句（`CH5_022` 換成賴納、`CH5_040` 換成芬克）、停播 21 句、新增 50 筆、不動 1 句。劇本檔從 82 筆變成 132 筆，`lines.ts` 67 筆的字也一起定稿。
- **分八場**　一、序幕到開表；二、拆那張表；三、公文與賴納；四、示範名單與樓下的車；五、藍廳十二手；六、兩張證據卡；七、提奧多與四點的會；八、04:25 的電話到衣架。
- **接第四章**　晚宴是今晚，全章的「明天」都改掉。第四章抓到幾列原樣帶進來（600、280 到 599、不到 280 三種說法），驗證表只顯示真的抓到的列。比米洛早一秒看攝影機的人，是從子午線號上連出來的。
- **整晚的調查有了起點**　玩家自己在海爾沒放出來的總結頁點到「現場示範：以真實個案展示」。要知道今晚會點誰，先弄懂紅隼靠什麼認人。
- **奧斯卡平常不在線上**　有事才打來，講完就掛。通訊鍵改成桌上的擴音電話，玩家什麼時候按，他就什麼時候知道自己在示範名單上；一直沒按，04:25 的電話才知道。
- **台詞不念畫面上的數字**　R 的結果、公文、證據卡、筆錄上的字都留在畫面上，台詞只留人物的反應。
- **新的互動**　場三把一疊紙推給賴納（取代三個選項）；場四線索疊在窗外那張車的圖上；場五玩家自己調袖扣鏡頭的錄影看努兒的拇指；場六在標籤來源的表上指出不對勁的那一格；場七把訂位存根一張一張拖到克羅爾的檔案上。
- **R 題目**　R1 改成 `table` 加 `subset`，R2 改成兩條 `lm` 比誰解釋得多，都用玩家自己抓到的列；R3 改成從表上用名字取分母；R4、R5 只改說明；R6 的順序改成先看散布圖、再算、最後拖存根。
- **八張新圖**　A120 到 A127，原檔在製作人本機 `D:\Downloads\part1`。
- **跟著定下來的設定**
  - 灰鷗商旅是一家替公司和政府訂機票飯店的旅行社，GV-7 是它的帳戶代碼，底下全是政府單位。第四處兩年前為了服務費便宜一點被併進去。
  - 賴納是艾達半夜打電話叫來的，02:35 進門；公文是他秘書收的，他沒看過。四點的會在 2304 室開，他下樓來。
  - 芬克是局裡的內部審查官，處長聽米洛照規定報了示範名單，派她來確認奧斯卡是不是已經在替對面做事。她第一次出場要自我介紹。她的標準：算出來低於一成，就不把他當對面的人。
  - 邀請卡是船東送的，船東就是卡西米爾・羅許（第二章 010、第三章的邀請卡），今晚在船上賣紅隼的也是他。
  - 港區兩年內用 GV-7 訂過票的 119 人，是從灰鷗的企業介面查來的，不是本局帳單。
  - 紅隼每天晚上八點從灰鷗抓一次訂位。補登一天最多五筆，每一筆有一成會來不及。三筆都進去大概七成。
  - 紅隼今晚要在船上當場打分數，所以主硬碟跟著上船。
  - 第三章「是我的七，還是妳的七？」在 04:25 的電話裡回答，每個玩家都聽得到。
  - 奧斯卡聽出事情嚴重的那一刻叫「柯倫小姐」，全章只有這一次，其他時候叫「艾達」。
  - 全章叫她「海爾」，不叫「薩賓娜」。
- **台詞規則補三處**
  - 規則 1 補：機關和公文的用語換成一般說法。寫「政府單位」「情報員」「歸檔」，不寫「部會」「外勤」「存查」。
  - 規則 12 補：角色說「貴不貴」「夠不夠」「值不值得」，要說是跟什麼比。
  - 規則 25 補：米洛被嚇到、不敢相信的時候用「！？」。
- **留給第六章的**　`CH6_036` 的「39 名外勤 14 天內全部輪調」和這一章的「39 個情報員兩個禮拜內輪調」是同一件事，第六章的「外勤」還沒改。第六章的「薩賓娜」也還沒改。`ci_ch5_flags` 的欄位沒變。
- **下一棒**
  1. Claude Code 照 `CH5_ALL_Claude.md` 一口氣做完，回報寫回本頁。
  2. 製作人起床後看截圖、試玩 CH5，決定什麼時候合回主分支。
  3. 第六章開新對話。

<a id="ch4-harbour-lane-claude"></a>
### CH4 港區線回報（2026-12-19）

**Claude Code · 依 `CH4_ALL_Claude.md` 與 `CH4_LANE_harbour_Claude.md`，在主資料夾、分支 `round2/batch1-tideline-replay` 做。先把 `round2/ch4-library` 合進來（`7cdbaef`，`src/checks/index.ts` 港區和圖書室兩組檢查都留下，合完 105 項全過），再照「套台詞」單獨提交 `980e2e0`（只有兩份 `ch4_script.json`，`--check` 前後都是改 134、停播 8、新增 115、換講者 5）。港區線分四個提交：`10d5680` 新底圖補修、`db6fb3f` 場六接線、`86eaab4` 開橋紙帶、`0c94349` 場七和結算卡，截圖另一個提交 `8dc3025`；製作人看過回報後的第 4 節補修 `5a85328`；第 5 節接上橋面打開的圖 `a1f2086`；第 6 節橋打開時車身不壓在水上 `1d0ad27`，HEAD `1d0ad27`，未推遊戲。** 台詞一個字都沒動。`core.ts` 的 `harborRun`、`SEGS`、`FIXED_DRAWS`，Python `sp4_model`、R 驗算、存檔格式、`ci_ch4_flags` 都沒動；判定、計分、模擬都沒動，同種子的結果跟 `da0b7df` 一樣（指紋 `65604c49`）。共用元件沒動，只改 CH4 的檔案。附件（`CH4_spec/`、patch、`CH4_LANE_*` 等）沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 第 0 節 新底圖補修 | 從魚市街（e5b）來時，舊城下的停點畫在路口北端 J (1135,410)；選港邊路（e6a）從 J 直接往東，選鐘樓街（e6b）從 J 開下去經過 H；從其他路來照舊停 H。只改畫法，路線、時間、判定都沒變。每一段路的接點用二次曲線圓角，車頭沿彎道轉，G、X、H 不再直接轉向（全部組合最大折角 25.7 度）。A52 只在 `bridge === 'scrape'` 播；順利通過和繞路由地圖自己演。橋面打開的圖第 5 節接上了（`a1f2086`，見下面那一列）：`bridge === 'open'` 和黑車被擋的局在開橋那幾分鐘疊上，scrape 的局在奧斯卡開過 e4 的六成之後才疊。纜車下站只有走運河堤的局車橫停（接 109_SKID），上坡巷的局順著 e7b 停。打滑：走運河堤每一局都在 e7a 坡上轉半圈再回來，AGENTS.md 舊回報那一句已更正（`26c33d3`）。 |
| 第 1 節 場六接線 | 009C 從 2304 室移到港區開場，接在 101 後面，每一局都播。提示字全部換成台詞：101_R3、101_R3V（選碼頭便道而且還沒有「第二條」的默契）、102_CUSTOMS、103_GO、105_TIMEOUT、106_CLEAN、107_RAIN2（按「雨天模型偏樂觀」）、109_SLIDE，四句攝影機 101_CAM、102_CAM、108_CAM、109_CAM。104A、106_CROSS2、109A 接在原句後面。電車廣場那一側到達播 107_T，機廠 107_DEPOT、平交道 107_CROSSING；魚市街 107_PUBLIC；喊「等等，鐘樓街」播 108_BELL。105_RAP 照舊只在有「第二條」的默契時播。右下攝影機小窗跟著台詞開關：107_ALLEY 配 A118，106_DETOUR、107_T 配 A119。選項、題目、地圖上的字照場六第 3 段改成灰車、黑車和「熄燈，裝成停著的空車」。另外修了一個新出現的問題：攝影機那幾句現在要時間播，原本台詞播的時候點路線會被吃掉，改成先記著，台詞播完照樣算。 |
| 第 2 節 開橋紙帶 | 新檔 `BridgeStrip.tsx`，放在開合橋（D3）決定面板的題目和倒數條下面、選項上面。一條固定的 22:30 開橋線（時間軸是抵達開合橋的時刻，22:25:48 出發），晴天和雨天兩條行車時間分布（R5 的參數）從左邊滑到定位，1.1 秒；超過開橋線的那一截塗斜紋，線的右邊寫「趕不上　雨天 31.1%　晴天 0.04%」。機率直接拿 R5 判題用的真值，紙帶自己不算。沒切雨天模型時雨天那一條是虛線、淡一點。減少動態時不滑。字用實際 px：1280×720 紙帶 290×108，位置 (968,314)，字 13 px，面板底在 617；1920×1080 紙帶 443×123，位置 (1455,356)，字 15 px，面板底在 674。15 秒倒數照舊。 |
| 第 3 節 場七和結算卡 | 新檔 `scene7Lines.ts`。纜車下站：`A_plat < B_plat`（灰車先到）播 112_GRAY，否則 112；`clean` 為真播 113_CLEAN、114_CLEAN，否則 113、113_ASK、113_BENNO、114；兩種都接 114A，選項題目改「幫他決定順序：」。115 之後接 115_VERA。23:10：船上查過兩支以上攝影機播 116_NOTICED，否則 116_ASK、116_SURE，兩邊都接 116A。R6 之後：280 列以上 118_CLIFF，否則 118_PARTIAL（`ch4-art.ts` 的條件一起改）。2304 室：119_COFFEE 之後 119_VERA；工作站提示照列數換字。結算卡：大字下面「奧斯卡，白鴿洗衣店」；頁尾全表「2304 室的咖啡機開始滴了。600 列驗證表都在。」，沒抓到全表「……驗證表只抓到前 N 列。」。 |
| 第 4 節 補修（`5a85328`） | R5 第三格 `S_rain` 的說明改「雨夜的幅度倍率」；小字改「想先看資料？切到「自由試跑」打 z_e1a、z_e2a（前兩段比估的慢了幾個標準差）；試跑不計分。」。沒抓到 280 列時三處換字（N 是實際列數，280 列以上照舊）：結算卡那一段「抓到的 N 列分數都在 0.6 以上，中間有沒有人，答案在沒抓到的那一半。」；R6 概念提示「一個真的在打分數的模型，分數會連續分布。抓到的這幾列全在 0.6 以上，還看不出中間有沒有人。」；R6 圖的標題「紅隼分數十區間：只抓到前 N 列」。門檻 `R6_CLIFF_ROWS` 放在 `tasks.ts`，檢查會對它等於 `Ch4Workstation` 的 `CLIFF_ROWS`。A152 當時照指示沒匯入，第 5 節收到同畫布的版本後接上。009C 照指示不處理。檢查加一項（R5 兩個詞；266 列三處換字、280 列和 600 列照舊），`npm run check` 111 項全過，`tsc -b`、正式建置過。266 列那一輪在 1280×720 和 1920×1080 重打到結算卡，截圖 18、20b 換成新的。 |
| 第 5 節 接上橋面打開的圖（`a1f2086`） | 新工具 `BUILD/tools/harbour_bridge_open.py`（原圖不改，可以重跑），從 `CH4_bridge_open_A152_1536x1024.png` 出兩張 1536×1024：`ch4_harbour_bridge_open_A152.png` 只改透明度，邊緣外面在 A149 上是水（亮度 64 以下）的往內 4 px 淡出，是石頭的約 1.3 px 柔邊，顏色、範圍都沒改（x 757～855、y 292～403，8521 像素，邊緣半透明 1363）；`ch4_harbour_occlusion_open_A149c.png` 是 A149a 在這個範圍裡挖掉，範圍外一個像素都沒動。兩張疊起來跟對照圖 05 比，480×320 裡每個像素差都不超過 1。A149a 在範圍內我數到 2891 個不透明像素（alpha 大於 0；單子寫 2548，計法可能不同），全部挖掉。`HARBOUR_BRIDGE_OPEN` 指向 A152，圖層照舊在路面光之上、車子之下；挖洞的 A149c 一直墊在底下，完整的 A149a 疊在上面，橋打開時 A149a 跟橋面一起淡出、淡入 600 ms，兩張都先載入；減少動態時直接換。路線、停點、時間、判定、`deckOpen` 的條件、欄杆和紅燈、紙帶都沒動。ASSET_MANIFEST 登錄 A152、A149c（122 → 124），media_manifest 重掃。檢查補三項（檔案在而且是 1536×1024；處理後的不透明範圍等於原圖，原檔在本機時逐像素對，顏色沒改；A149c 範圍內沒有不透明像素、範圍外跟 A149a 相同），讀 PNG 用 `src/checks/ch4-png.ts`（只用 node 內建的 fs、zlib，沒動 `run-checks.mjs`），`npm run check` 114 項全過，`tsc -b`、正式建置過。截圖 1280×720 和 1920×1080：22 開橋、奧斯卡往南，23 轉進 eXT 往南，24 晴天（雨天模式沒及時切的那一局），25 黑車被擋在西岸等橋、26 橋合回去之後遮擋層換回來（這兩張用減少動態的全圖鏡頭），27～29 壓到的三種情況，30 是開合橋附近的放大對照（1280）。 |
| 橋開著時車身壓到疊圖（第 5 節照單停下來回報；第 6 節已改，見下一列） | 全部 4608 組逐格（0.01 分鐘）算過車子的圖和疊圖的不透明範圍，有開橋的 384 局每一局都有車身壓到：① 擦車的局（64 局）：22:30:00 到約 22:31:16 奧斯卡還在原本的橋面上，橋已經換成水面，整台車停在水上（最多 2262 像素，幾乎整台；截圖 27）；黑車被擋時車頭伸過柵欄到水面約 0.87 分鐘（最多 224 像素；29）。② 開橋的局（320 局）：奧斯卡在 22:30 前後到柵欄、轉進 eXT 之前車頭伸到水面 0.09～0.81 分鐘（最多 154 像素；28）；黑車被擋在西岸時車頭壓到水面邊緣 0.73～1.41 分鐘（最多 34 像素）。原因：擦車的局是 `deckOpen` 用「開過 e4 的六成」，可是疊圖往東一直蓋到 x 855；西岸那兩種是停點（749,396）的車頭超過疊圖的西緣。照單子，停點和 `deckOpen` 的條件都沒動，改法請製作人決定（例如擦車的局等奧斯卡離開疊圖範圍才疊、西岸停點往後退，或疊圖西緣讓出橋頭）。 |
| 第 6 節 橋打開時車身不壓在水上（`1d0ad27`） | 三項都只改畫法，`core.ts`、路線、每一段的時間、判定、落後分鐘數都沒動，X 的座標沒動，疊圖範圍沒動。① 擦車的局：橋面等奧斯卡的車身（88×34 px 的長方形）完全離開 A152 的範圍才打開，用車身和範圍算（範圍取不透明像素的凸包 `DECK_OPEN_HULL`，工具會印出來，檢查對過每個不透明像素都在裡面），每 0.005 分鐘看一次；64 局都在 22:31:17 以前打開，之後照舊到 `bridgeOpenEnd`。欄杆、紅燈、黑車被擋的時間沒動。開橋的局、黑車被擋的局照舊 22:30 打開。② 欄杆放下時停在 X 的車（開橋的局奧斯卡猶豫那 0.5 分、被擋的黑車）畫在 e3 上欄杆後面的停點 `X_HOLD` (703.4, 422.2)，離畫出來的欄杆最近 15.2 px。到達、離開停點的時刻不變：轉 eXT 的局整條線的接點就在 X_HOLD；擦車、沒開橋的局（e3 接 e4）奧斯卡照舊開過 X，只有被擋的黑車那一段 e3 照比例壓到 X_HOLD，一路順著開，不瞬移（比照 J）。③ 奧斯卡從 X_HOLD 轉進 eXT：三次貝茲曲線，起點順著 e3、到 (763, 451) 時朝正南，之後照 eXT；這個接點不再圓角（曲線自己畫好）。轉彎時車頭離欄杆最近 4.4 px，車身不碰 A152。沒有做不到的地方。檢查補兩項，4608 組逐 0.01 分鐘：橋面打開的每一格（384 局、237600 格）三台車的車身和 A152 不透明像素的交集是 0；欄杆完全放下時，因為開橋停在橋頭的車不跨過欄杆、離欄杆 4 px 以上，奧斯卡轉進 eXT 不穿過欄杆。畫面和檢查用同一份位置算法（`stagePoses`、`bridgeAt`、`deckClearT` 從 `HarbourStage.tsx` 匯出）。`npm run check` 116 項全過，`tsc -b`、正式建置過。截圖（1280×720 和 1920×1080）：22～26 照新的畫法重拍；31 擦車的局奧斯卡在橋上、橋還合著，32 他離開後橋打開，33 開橋的局奧斯卡停在欄杆後面，34 轉進 eXT 的中途，35 擦車的局黑車被擋在欄杆後面，36 開橋的局黑車被擋在欄杆後面（全圖），37 放大對照（1280）。27～30 是第 5 節改之前的樣子，留著對照。另外照實記一件第 6 節以外的事：沒開橋的局（808 局）追車在 F 撞上奧斯卡之後，照「落後 1.5 分、離奧斯卡至少 100 px」畫在後面，剛好停在放下的欄杆上或從欄杆底下開過去（22:30 前後，約 0.3 分鐘）；擦車的局奧斯卡 22:30:00 起約 0.3 分鐘還在欄杆底下開過去（就是被擦到那一下）。這兩種都跟橋面無關，沒改，檢查把它們數出來但不算錯。 |
| R5 的提示和檢查訊息 | 目標、紀錄標題、說明標題、說明兩行照場六的表。空格、範本、setup 沒動。概念提示：「開車的時間不會是負的，塞起來又可能拖很久，慢的那一邊拖得比較長，所以用對數常態。前兩段都比晴天的估法慢了快三個標準差，是晴天的估法不適用今晚，不是我們運氣差。」檢查訊息：「請把晴天趕不上的機率存進 p_dry。」「p_dry 幾乎是 0：分鐘數直接套了常態分布。行車時間要先取對數，用對數常態。」「p_dry 算出 X，跟晴天的估法對不上。」「請把雨天趕不上的機率存進 p_rain。」「p_rain 算出 X：那是趕得上的機率。我們要的是趕不上的那一邊，lower.tail = FALSE。」「p_rain 算出 X，跟雨天的估法對不上。」（兩處）「p_rain 算出 X：時間沒乘上雨夜倍率，算的還是晴天。」（「沒乘上雨夜倍率」幾個字留著，`ch4-art` 的檢查認這句。） |
| 仍然跳提示字的地方 | 港區（22:12 到纜車下站）、23:10、2304 室一個都沒有了，檢查會掃。CH4 剩下的提示字都在簡報和船內那兩段（`Ch4Workstation.tsx` 第 191～886、1377 行附近），歸簡報線和船內線。 |
| 已驗 | `npm run check` 110 項全過：合併後 105 項，港區加 5 項（新底圖補修；場六每一句在對的條件下播、港區沒有提示字、改過的字；遊戲裡沒有甲車、乙車、R5 說明；開橋紙帶的參數等於 R5、斜紋面積等於 R5 的答案到 1e-6、只在 D3、倒數 15 秒；纜車下站四種組合在全部 4608 組裡都出現：黑車先到發車前 2588、灰車先到發車前 1112、灰車先到發車後 598、黑車先到發車後 310，23:10 兩條路，118 兩條路，2304 室與結算卡的字），`ch4-art` 的 107 和 118 兩項跟著改。`tsc -b`、正式建置、`BUILD/stats_py` pytest 232 項、`verify_sp4.R`（ALL SP4 CHECKS PASSED）全過。無頭 Edge 從九號碼頭閘門一路打到結算卡，沒有中途跳段，R5、R6 都在 R 實驗室填空送出，1280×720 和 1920×1080 各兩輪。第一輪：碼頭便道、熄燈、D3 不選（時間到）被柵欄敲到、魚市卸貨巷、港邊路、運河堤打滑、灰車先到但在發車後（乾淨上車）、船上查過兩支攝影機、全表 600 列。第二輪：海關路、直衝、繞電車廣場、機廠、喊鐘樓街、上坡巷、追兵發車前到、船上沒查攝影機、266 列。兩輪播的句子順序都跟單子一樣；之前另外幾輪也跑過黑車先到的 112、106_CLEAN、107_CROSSING、107_RAIN2、103_FAIL。截圖在 `BUILD/qa/round2_ch4_harbourC/`。 |
| 未驗或已知 | 「從下船」是用 QA 掛鉤從港區開場（22:12）開始打：船上的結果（被看見次數、船上攝影機、sp4a）是先放進存檔的狀態，266 列那一輪的 sp4a 是 `sp4aRun({ ask: 'wait', late_ask: 3380 })` 真的跑出來的（很晚才要表）。109_SLIDE 永遠不會播（照單）。橋面打開的圖第 5 節接上了，截圖 22～30。英文欄位沒驗（改過的句子英文是舊的，新句子是空的）。減少動態下的紙帶只看了程式。舊存檔、重新整理沒驗（這個遊戲沒有章節中途存檔）。009C 在 `Ch4Office.tsx` 的米洛選單裡還在，簡報線合回來之前，問「港區路況」的玩家會在 2304 室和港區各聽到一次。`sp4_model.py` 的兩行註解和 `contracts/SP4_BUILD_SPEC.md` 還寫甲車、乙車，不是遊戲裡的字，`harborRun` 照規定不動，所以沒改。 |
| 待審 | ~~橋開著時車身壓到疊圖的三種情況~~：已依第 6 節改（`1d0ad27`）。第 6 節的樣子：轉進 eXT 的彎道中段，車身有一截在轉角那棟房子的屋頂底下（遮擋層蓋住，截圖 34、22），彎道只有欄杆和房子中間那一點空間；停點離欄杆約 15 px，會不會太遠。沒開橋的局追車在 F 撞車後畫在欄杆上（第 6 節那一列最後），要不要處理。橋面淡入淡出 600 ms 的樣子。R5 的概念提示和檢查訊息（上面那一列）。開橋紙帶的樣子、位置、顏色、斜紋、字的寫法、滑進來的速度。107_RAIN2 在 D4 等選的時候按按鈕就播。台詞播時點的路線先記著、播完照算。A118 小窗只在 107_ALLEY 那句出現（原本是車開在卸貨巷那段時間）。~~只抓到 280 列以下時結算卡、R6 概念提示、R6 圖標題照全表寫~~：已依第 4 節改（`5a85328`）。第五章 CH5_002 還寫 600 列（場七頁尾已提）。 |
| 下一棒 | 製作人看截圖、審「待審」。簡報線、船內線做完後合回這個分支，照總單做全章驗收，並把總單附錄那一段寫進 AGENTS.md。橋開著時車身壓到疊圖已依第 6 節改。 |

截圖在 `BUILD/qa/round2_ch4_harbourC/`：`1280x720/`、`1920x1080/` 各 28 張。01～06 六個岔路（03 第一輪 D3 有雨天模型、03b 第二輪 D3 沒切雨天，04 魚市、04b 電車廣場），07 紙帶晴天、08 紙帶雨天，09 擦車 A52，10 卸貨巷 A118，11 電車廣場 107_T 與 A119，12、13 纜車下站乾淨上車，12b、13b 追兵發車前到，14 順序的選項，15 船上查過攝影機、16、16b 沒查過，17 R6 之後 600 列、18 R6 之後 266 列，19、19b 咖啡機 119_VERA，20 結算卡全表、20b 266 列，21 沒抓到全表時的工作站提示。兩輪播過的句子在 `play_*.json`。

<a id="ch4-library-claude"></a>
### CH4 圖書室鏡頭回報（2026-12-18）

**Claude Code · 依 `CH4_LIBRARY_Claude.md` 把圖書室鏡頭改成整張橫的圖書室，投影片投在畫裡的銀幕上，加上拉近拉遠。照製作人指示另開分支 `round2/ch4-library`，從 `da0b7df` 切出，worktree 在 `D:\Projects\Statsoft_final_wt\library`，跟港區那一批分開。本機分段提交：`eff82f0` 鏡頭與投影片、`57de520` 檢查、`0e98c9d` 截圖，HEAD `0e98c9d`，沒有合併，未推遊戲。** 台詞一個字都沒動，兩份 `ch4_script.json` 沒改；`say()` 的順序與時間、詞塊與選項的字、判定、sp4a 的計時、R 任務、存檔格式、`ci_ch4_flags` 都沒動，`Ch4Workstation.tsx` 只多傳一個 `prompting={!!compose}`。共用元件沒動，只改 CH4 的檔案。實作單沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 版面 | 「實景與投影片」分頁原本是左邊直格加右邊米白投影片兩欄，合成一個 16:9 的鏡頭，佔滿兩欄的寬，置中，上下留背景的深色（1280×720 鏡頭 926×521）。合成照舊：A108 底、A109 薩賓娜（`SABINE_BOX`、`CHAIR_TOP` 沒改）、A110 前景，椅背和酒杯完整。「袖扣鏡頭・七層圖書室」標籤留在左上。取景、座標換算、遠近切換規則、字級表抽成新檔 `libraryView.ts`，純邏輯，檢查直接驗。 |
| 投影片 | A108 的銀幕是正面的：上緣在 x 650～1500 都是 y 102，下緣都是 608～609，沒有透視，投影片直接放平在 `LIB_SCREEN` 裡（四邊各縮 2 px，不壓木框）。S1～S6 照銀幕比例重新排成橫的，字用實際的 px 排；遠景、近景、註腳三種距離等比，構圖一樣。沒有卡片、陰影或白框：銀幕上一層暖色的光（screen 混合，中間亮、四邊暗，銀幕的筆觸透得出來），字用 multiply 疊上去，格線和個案卡只是光暗一點的地方。S2、S4 的圖改用實際 px 畫，座標軸的字跟著字級表。字和數字沒改，只有寫 R 的窄鏡頭把 S3 的「判為間諜」「判為乾淨」拆兩行。換投影片改成在銀幕裡淡出淡入（0.28 秒）。薩賓娜在銀幕左邊，不蓋銀幕。 |
| 遠近兩種鏡頭 | 遠景是整個房間；近景是銀幕填滿鏡頭，四周留一圈外框（1280×720 約 30 px）。拉近拉遠是整個場景（底圖、光、投影片、人、前景）照新的取景重新排，再用 framer-motion 的 layout 動畫從原本的位置過去，0.6 秒；動畫結束沒有殘留的縮放，近景的字是重新排出來的，不是把遠景放大。系統的減少動態開著時直接切。提詞器的三排詞塊出現時自動拉近（B0 暖身也算），這一窗結束拉遠；小題和選項不拉近。平常點銀幕切換；鏡頭右下角按鈕「拉近銀幕／拉遠」是一般的按鈕，Tab、Enter 可以操作，用滑鼠按完會放掉焦點，免得之後按空白鍵跳台詞時又按到它。 |
| 註腳 | 「放大註腳」從投影片底下移到鏡頭右下角，跟拉近按鈕並排。出現的條件照舊（S6、還沒放大、有 `onFootnote`），所以 066 時就看得到，067 之後按才有用。按下去 `setFootnote` 和 068 照舊；註腳變清楚那一刻，鏡頭從現在的距離再拉近到銀幕最下面那一行，註腳 0.35 秒後從模糊變清楚。068 播完 B7 的詞塊出現，回到近景。`data-slide`、`s6-footnote`、`s6-zoom` 都留著。 |
| 寫 R | `wide` 為假時只放一個窄鏡頭，固定近景：欄寬，上下取整張（天花板到椅背和酒杯），銀幕左右各留一點外框，靠上。不再另外放投影片卡片。窄鏡頭也等比排字，但每一級不低於下限，最小 12 px；銀幕窄於 420 px 時（1280×720）間距改用最緊的那一組。R 編輯器的寬度沒動。這時薩賓娜在鏡頭外。 |
| 取表 | B8 時 `RawMirror` 佔滿鏡頭的範圍（寫 R 時整欄），左上角一個遠景子畫面：鏡頭寬的四分之一，16:9，銀幕上還是最後一張投影片，看得到薩賓娜站在台上。寬版的左欄是子畫面、標題、頁數與列數、進度條，最下面那行說明；右邊整欄是表格，字從 11.5 放到 13 px，最寬 52em。進度、列數、說明的字沒變。 |
| 量到的數字 | **1280×720**　鏡頭 926×521。遠景：銀幕 517×279，最小的字 8.5 px（右上角「紅隼 KESTREL ・ S1」那一級，註腳也是），標題 15.8 px，S1 三個數字 39 px，S6 的 0.968 是 63 px。近景：銀幕 850×459，最小 14 px，標題 26 px。寫 R：鏡頭 358×339，銀幕 336×182，最小 12 px，標題 15 px。註腳：近景 15 px（糊 3.6 px），拉到註腳 25.4 px。取表子畫面 232×131。**1920×1080**　鏡頭 1413×795。遠景：銀幕 790×426，最小 13 px，標題 24.1 px，數字 59／97 px。近景：銀幕 1297×700，最小 21.4 px。寫 R：鏡頭 550×521，銀幕 517×279，最小 12 px，標題 15.8 px。註腳 22.9 px，拉到註腳 38.8 px。子畫面 353×199。六張投影片在近景和寫 R 兩種版面、兩種尺寸都量過，沒有溢出。 |
| 已驗 | `npm run check` 99 項全過：原本 93 項；`ch4-art` 圖書室那一項被新規格推翻的三條（kenBurns 直格、銀幕空著）改成驗新的鏡頭，項目都留著；新增 ch4-library 6 項（銀幕範圍與三種取景都在原圖裡、詞塊拉近拉遠與按鈕、註腳取景與 067 → 按下 → 068 → B7 的順序、近景與寫 R 不小於 12 px、取表的子畫面、投影片 35 段字）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 232 項、`verify_sp4.R` 全過。sp4a 的計時和判定：`Ch4Workstation.tsx` 只差一行 prop，`core.ts` 沒動。無頭 Edge 跑正式建置，1280×720 和 1920×1080 各 11 張：S1 遠景、S1 近景加 B0 詞塊、寫 R1、S3 近景加詞塊、S4 遠景、S5 寫 R3、S6 遠景、註腳拉近前（近景，註腳是糊的）、拉近後、068 之後的 B7 詞塊、取表。自動流程裡看到：詞塊出現就拉近、送出就拉遠，點銀幕近遠切換，按放大註腳拉到註腳。CH1、CH2、CH3、CH5、CH6 的開場跟 `da0b7df` 的建置逐張比，灰階差超過 30 的像素都在 0.09% 以下（雨和慢推）。截圖在 `BUILD/qa/round2_ch4_libraryB/`，加上 `measure.json` 和 `other_chapters/`。 |
| 未驗或已知 | 簡報是用 QA 掛鉤跳到簡報工作站再自動推進，沒有從頭打。正常流程寫 R 時銀幕上只會是 S1、S5；其他四張在近景和寫 R 的量測，是在測試頁面裡直接換投影片量的，遊戲程式沒有這個入口。減少動態、舊存檔、重新整理、英文欄位沒驗。A108 載不到的退回只看了程式和檢查。拉到註腳時原圖放大約 1.5 倍（1920 約 2.4 倍；1920 的近景也有 1.4 倍），畫比較軟；投影片的字是重新排的，清楚。遠景最小的字在 1280×720 是 8.5 px（代號和註腳那一級），要讀就拉近。寫 R 時窄鏡頭下面空著（1280×720 約 215 px）。提交訊息 `eff82f0` 裡 cufflink 拼錯成 cuffling。 |
| 待審 | 投影的光的顏色與透明度；近景外框留多少；寫 R 窄鏡頭的取景（上下整張、看不到薩賓娜、下面空著）；「放大註腳」移到鏡頭右下角；取表改成左右兩欄、表格放大到 13 px。 |
| 下一棒 | 製作人看截圖、審「待審」。`round2/ch4-library` 要不要、什麼時候合回 `round2/batch1-tideline-replay` 由製作人決定：港區那一批（`19c037f`）也從 `da0b7df` 出發，兩邊都改了 `src/checks/index.ts` 的同一行（各加一組檢查），合併時要手動把兩組都留下，合起來應是 105 項；其他檔案沒有重疊。場三的台詞（067 後加艾達一句）等 Claude 對話定稿，另開實作單。 |

<a id="ch4-harbour-b-claude"></a>
### CH4 港區新底圖回報（2026-12-18）

**Claude Code · 依 `CH4_HARBOUR_Claude.md` 與上方〈CH4 第六場｜港區追逐〉，照道路對位、車輛辨識度、遮擋、動態事件、鏡頭的順序做。本機分段提交，接在 `da0b7df` 之後：`a308a5b` 素材、manifest 與遮罩工具，`c7253e1` 地圖程式，`a2555b0` 檢查，`19c037f` 截圖，HEAD `19c037f`，分支 `round2/batch1-tideline-replay`，未推遊戲。** `core.ts` 的 `harborRun`、`SEGS`、`FIXED_DRAWS`，Python `sp4_model.harbor_run`，R5 題目與判題，`ci_ch4_flags`，存檔格式，兩份 `ch4_script.json` 都沒動；沒有依路長改時間，也沒有重抽亂數。拓撲、節點順序、時間都沒變，三個停點不需要叫停。`CH4_HARBOUR_Claude.md`、`CH4_harbour_pretest/` 仍未追蹤，沒有提交。`.claude/launch.json` 本機多一組 5181 埠的設定，沒提交。

| 項目 | 目前狀態 |
| --- | --- |
| 素材 | A149 地圖、A150 電車、A151 零件從 `D:\Downloads\` 原樣複製進 `public/assets/ch4stage/`。A52、A118、A119 換成綠車版（檔名沿用舊的）。新增兩張由 A149 算出來的圖：A149a 遮擋層（A149 去掉路面，只留屋頂、牆、橋架，加上機廠和城門兩個多邊形），A149b 路面補光層。產生方法在 `BUILD/tools/harbour_masks.py`，逐格檢查用 `BUILD/tools/harbour_frames.py`。A151 只用欄杆，屋頂和城門照決定不用，改用 A149a 原位蓋回。ASSET_MANIFEST 117 → 122，media_manifest 重掃。A52 登錄寫 1920×1080，綠車版實際 1672×941，登錄的尺寸沒改。 |
| 道路對位 | 新檔 `harbourGeo.ts`：16 條中心線，鍵名等於 `SEGS`，兩端接 `SEGS` 的節點，平滑用向心 Catmull-Rom（TS 與 Python 同一套）。節點跟草案不同的三個：X (752,388)（停線移到西岸引道和 eXT 岔口），T (914,722)（貼廣場南緣的路），O (1302,418)（移進城門洞；草案的 (1301,445) 在城門西側的小巷，e6a 進門時會被屋頂切掉）。e3d 和 eXT 在 (790,690) 之後共用下橋到 T；e5b 和 e6a 共用 (1135,409) 到 H 那一段（試驗圖就是這樣，拓撲沒改，截圖 20）。 |
| 車輛辨識 | A117 按可見車長縮放：綠車 88、灰車 85、黑車 80（A149 的 px）。實際螢幕上：720×450 地圖 477×226，綠車全景 27 px、追逐 45 px；1280×720 地圖 902×496，52／85 px；1920×1080 地圖 1389×856，87／143 px。綠車：象牙定位角（畫在遮擋層上面，進機廠和城門也看得到）、車頭兩顆暖色頭燈、短暖光束、車下一圈暖色地光。灰車：寬白光束，停在已知位置時熄燈。黑車：冷藍光束和車頂冷反光。停車時有煞車紅光。灰階截圖在 `grayscale/`：綠車靠定位角和兩顆頭燈分辨，灰車亮、黑車暗。兩台追車同時跟在後面時（走海關），落後較多的那台排在後面一個車距，不疊在一起。 |
| 遮擋 | 車畫在 A149 和路面補光之上、A149a 之下。逐格看過：機廠 e5c 從中央暗門進、屋下全藏、從東側街道出（截圖 09～11）；城門 e6b 進門、e7a 出門、e7b 上坡（15～17、22）；兩橋（04～07）；卸貨巷 e5a（08）。沒有車畫在屋頂上：灰車三個已知位置原本有兩個落在屋頂上，已移到路面。 |
| 動態事件 | 新檔 `harbourTrace.ts` 照 `harborRun` 的順序一行一行重走，記下奧斯卡每段的開、停、等，黑車和灰車的落後時間，黑車失聯時刻、擦撞、等電車。檢查證明它跟 `harborRun` 在 4608 種組合下結果完全相同，同種子結果跟 `da0b7df` 一樣（摘要 `65604c49`）。追車的位置是「奧斯卡 t 減落後時間那一刻的位置」，至少隔一個車距。scrape：欄杆落下擦車，黑車被擋在西岸。open：奧斯卡留在西岸沿 eXT 南下過下橋，不穿開橋。none：黑車照常跟。黑車失聯即撤。灰車不在跟時只畫在攝影機或米洛報過的位置（Y'、T、O）。電車照 `tramWait` 的時刻表在平交道佔 0.75 分。纜車下站：沒在跟的追車從另一條上坡路開到，月台前停好（截圖 18 黑車在發車前到，19 灰車在發車後到）。欄杆放下時兩盞紅燈閃，減少動態時常亮。A118 在走卸貨巷時、A119 在到電車廣場時，以攝影機小窗出現在地圖右下。 |
| 鏡頭 | 開場全景先看到 G 與 L（地圖較窄時至少看到 x 100～1510）。追逐時底圖壓到 72%（暗 28%），放大 1.65 倍，往車頭方向看前 110 px，緩動跟上。決策時把奧斯卡和可選的路框進來，比追逐拉遠約兩成，只亮可選的路並標路名，選完光淡出。減少動態時固定全景，鏡頭不動、燈不閃。地圖動畫每模擬分鐘 0.9 秒，單段最多 9 秒。狀態框（時刻、黑車：落後約 N 分／甩掉了）移到地圖左下，720 寬時不再蓋住 G 的路名。 |
| 字 | 地圖自己畫的字改成灰車、黑車（標籤「灰車」、「黑車：甩掉了」、「黑車：落後約 N 分」），檢查會掃 `HarborChaseMap.tsx`、`HarbourStage.tsx` 不能再有甲車、乙車。`Ch4Workstation.tsx` 裡選項、提示、吐司的字沒動。 |
| 已驗 | `npm run check` 99 項全過（新增港區 6 項：16 條中心線等於 SEGS、端點與範圍；4608 組合跟 `harborRun` 相同；時間軸連續、節點時刻；橋、電車、黑車失聯的分布：擦車 64、開橋改道 320、搶過 1920、等電車 64、黑車失聯 384，不乾淨的局黑車先到 2516、灰車先到 1184；決策亮線、預設政策、車長；字與素材登錄）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 232 項、`verify_sp4.R`（ALL SP4 CHECKS PASSED）全過。`git diff` 對 `core.ts`、`stats_py`、`stats_r` 是空的。真實流程從 D1 選碼頭便道，地圖照時間軸開到 Y，黑車跟著，狀態跟著變；離開再進港區，地圖回到 G、全景、灰車清掉，沒有殘留動畫，主控台沒有錯誤。無頭 Edge 截圖：720×450、1280×720、1920×1080 各 23 張，減少動態 7 張，灰階 8 張。 |
| 未驗或已知 | 這個遊戲沒有章節中途存檔，重新整理回標題，所以「存讀後地圖正確」只驗了重新進入港區那一段；舊存檔不適用。除了 D1，其他場景是用 QA 掛鉤（`?qa=1` 的 `window.__harbour.scene`、`setT`）直接放政策和時刻截的，沒有從 D1 一路打到 L，R5 要 R 實驗室也沒跑。擦後照鏡（mirror）、攔截（intercept）在固定抽樣的組合裡找不到會發生的局，只有程式，沒有截圖。**更正（12/19）**：原本這裡也寫了 e7a 打滑，寫錯了。`u_skid` 固定是 0.18，小於 0.25，走運河堤的每一局都會打滑（全部組合 2304 局都打滑）；打滑的截圖補在 `BUILD/qa/round2_ch4_harbourB/` 的 `29_skid_spin`，提交 `10d5680`。擦撞閃光很小，截圖不明顯。CH1～CH3、CH5、CH6 沒重新比對（這批只改 CH4 檔案、檢查和登錄）。 |
| 待審 | 狀態框的黑車落後改看 `harborRun` 的時間軸：躲過之後如果黑車沒有失聯，地圖會寫「落後約 N 分」，原本工作站在這裡寫「甩掉了」。`syncHarbor('L')` 提前到最後那句之前，讓地圖在台詞播時開到纜車站。A52 漫畫格不論 scrape、open、none 都是擦車那張（原本就這樣，順序沒動）。開橋時沒有橋面抬起的圖，只有欄杆和紅燈。e5b 接 e6a 時奧斯卡沿同一條路折返（截圖 20），要不要改拓撲請製作人決定。灰車三個已知位置：Y' (330,533)、T (935,664)、O (1345,574)。欄杆位置：樞軸 (748,371)，放下時橫過 X 前的引道。車相對路面偏大（照決定）；1920×1080 追逐時 A149 放大約 1.6 倍，看得出底圖較軟。720 寬時車只有 27～45 px，灰階下主要靠定位角。 |
| 仍穿模的路段 | eXT：碼頭比車窄，車身一側壓到水面或倉庫邊（照決定允許）。e5a 卸貨巷：車比巷子寬，車側蓋到兩邊屋簷邊緣。e5b／e6a 共用段：折返時黑車可能貼近奧斯卡（截圖 20 兩車中心在 A149 上只差約 42 px）。灰車在 O 的位置：巷子比車窄，車側碰到南邊屋頂邊緣。G、X、H 急彎：車頭在路口直接轉向，沒有轉彎過程。纜車下站：奧斯卡停車時橫在月台門前。追車在 22:13 以前（還在棧橋上）的位置是用固定速度推的。 |
| 下一棒 | 製作人看截圖、審「待審」與「仍穿模」兩列，決定 e5b／e6a 折返要不要處理。之後 Claude Code 從 D1 一路打到 L 驗一次真實流程。 |

截圖在 `BUILD/qa/round2_ch4_harbourB/`：`720x450/`、`1280x720/`、`1920x1080/` 各 23 張（01 全景 D1、02 追逐、03 D3 決策、04 擦車、04b 欄杆放下等開橋、05 擦車後、06～07 開橋改走 eXT、08 卸貨巷與 A118、09～11 機廠進、藏、出、12 等電車、13 電車廣場與 A119、14 D4 決策、15 城門 D6 決策、16 e7a 出城門、17 e6b 進城門、18 纜車下站發車前黑車先到、19 發車後灰車才到、20 e5b 折返 e6a、21 海關路三車、22 e7b 上坡），`reduced_1280x720/` 7 張，`grayscale/` 8 張。

<a id="ch4-harbour-1218"></a>
### CH4 第六場｜港區追逐 100–109 · 2026-12-18 · ChatGPT 美術交接

**下一棒 Claude Code**　先在 `HarborChaseMap.tsx` 疊出 16 條中心線，試跑開橋改道與機廠穿越，再做鏡頭和切圖。沿用下方七場安排。核對時本機 `round2/batch1-tideline-replay` HEAD `da0b7df`（美術 A QA）。這次只更新文件，三張補畫已完成，尚未接入或實機驗收。**已完成（12/18），見 [CH4 港區新底圖回報](#ch4-harbour-b-claude)。** 交接包 `CH4_Harbour_Claude.zip` 在製作人工作區 `C:\Users\ACER\OneDrive\文件\ChatGPT\StatSoft-final`，含 PNG、`A149_routes.draft.json`、舊配置與試跑頁。以下原檔均在 `D:\Downloads\`，無須先下載交接包。

**製作人決定**　保留雨夜港城與微斜的建築立面。以一眼找到奧斯卡為先，車身可略寬於窄巷，車心貼路，彎道平滑。取消舊 40／51 px 建議。全景先看清 G 與 L，追逐才壓暗背景，決策前稍拉遠，僅提示可選道路，選後退光。以下數值為試調起點。

| 素材 | 接法 |
| --- | --- |
| A149 `雨夜北海港城地圖.png` | 1536×1024 RGB，無固定電車與橋欄。16:9 取 y=80–944，車、路、遮罩共用變換。舊圖 `港區四岔新路.png`、A92、試跑頁內嵌圖均勿當新底。 |
| A117 `CH4_harbour_map_pack\CH4_harbour_map_pack\ref_cars_A117.png` | 車頭朝上，按可見車長等比縮放。奧斯卡深綠 84–92、甲灰廂 82–88、乙黑轎 76–84 原圖 px。綠車加象牙定位角與短暖燈，甲燈較寬、乙冷反光。加接地影、煞車反光，路燈掠頂與水花後做。追逐背景先暗 28%（25–32%），保留路面亮度，鏡頭 1.5–1.8× 前看，減少動態模式用固定視野。 |
| A150 `酒紅復古電車精靈-1.png` | 原始 RGBA 2172×724，車頭向右。裁 [164,122,2013,632]，輪底貼軌，沿廣場橫向走。 |
| A151 `雨港三件建築元件-2.png` | 原始 RGBA 1536×1024。屋頂 [96,97,787,636]、城門 [905,100,1445,626]、欄杆 [213,767,1322,896]，樞軸約原圖 (274,831)。框為左上含、右下不含，依 alpha>15 外留 8 px，極淡雜邊勿當尺寸。只優先取欄杆，屋頂與城門角度不合，改用 A149 原位遮罩蓋回車身、燈與標記，避免雙影。 |
| 特寫已核可 | `ch4_drawbridge_green_A52.png`、`ch4_fishmarket_green_A118.png`、`ch4_tram_square_green_A119.png`。只用綠車版，勿採生圖包舊黑車。 |

**對位草案**　左上原點。G(179,504)、Y(404,333)、Y'(404,543)、S(638,465)、X(750,380)、F(953,333)、T(914,700)、H(1106,549)、O(1301,445)、L(1433,262)。原 JSON 僅供拓撲參考。現有 LINKS 少 e5b、e5d、e6b、e7b，依 core.ts 的 SEGS 分別描線。不要依路長改時間、重抽亂數或改 R 判題。

- **G→S**　e1a/e2a 走貨櫃場，e1b/e2b 走海關。左下仍像捷徑，壓暗，禁新增選項。
- **S→X**　X 是西岸停線，(816,351) 是橋面視覺中心。以 core.ts 結果驅動。scrape 才落欄擦車切 A52，通過走 e4 到 F。open 留在西岸沿 eXT 南下再過下橋到 T，勿穿越開橋。直接內陸 e3d 也過下橋。警燈由程式畫，乙車是否被阻看實際時差。
- **F/T→H**　e5a 斜穿卸貨巷配 A118，擦鏡只在 mirror 發生，e5b 繞魚市街。e5c 沿軌入中央暗門 (999,617)，屋下藏車約半秒，從東側街道約 (1075,594) 漸露，出口是視覺假設，須逐幀看。e5d 走外側平交道，A150 依 tramWait 走，A119 可作廣場建立鏡頭。勿硬演乙車必停。CH4_107 保留魚市條件。
- **H→O→L**　e6a 北繞、e6b 繞鐘樓，過門用局部遮罩。e7a 左上運河堤、e7b 右繞上坡巷，地標弱，決策時標路名。甲車只呈現已知位置，乙車失聯即撤，別用試跑頁三車常駐代替情報。
- **驗收**　舊 Playtest 只參考比例、光影、跟車。先驗 720 px 寬與正式 1280×720、1920×1080，同路辨車、兩橋、分岔、窄巷、機廠與城門遮擋。比對同種子時間、車損、追車差距與結局，驗存讀、減少動態及模擬點陣。回報仍有穿模的路段與截圖。

<a id="producer-1218-ch4"></a>
### 製作人決定｜2026-12-18　CH4 第二輪方向

**Claude 對話版整理，製作人逐項確認。** 台詞稿是 Claude 文件[〈CH4 台詞工作稿〉](https://claude.ai/artifact/R4EKYScCj75sZDFjwcJb19)，只有製作人和 Claude 讀得到。第一個分頁是現況：劇本檔 166 筆，沒有停播的句子，每一句什麼時候播。

- **可以加長，但一樣補因果和回應。** 每一處新增都要補上前因或回應。每一場檢查三件事：這句話的前因玩家看過了嗎、玩家剛做的事有人回應嗎、每一條路線都接得上嗎。
- **已經畫好的圖盡量用上。** A106 到 A119 共 14 張，原檔在製作人本機 `D:\Downloads\part1` 到 `part3`。
- **R 任務寫法太生硬的可以改寫。**
- **分場交給 Claude 排，分七場。一次談一場，先定節拍再寫台詞。** 一、序幕到登船（001 到 025）；二、暖身到倫德站（028 到 051）；三、混淆矩陣到開口要表格（052 到 070）；四、取表到第二位博士（071 到 086）；五、船內（087 到 099）；六、港區（100 到 109）；七、纜車到下班（110 到 119 與結算卡）。
- **兩份提案當素材用，這是 Claude 的評估，製作人沒有另外表示意見。** 專案根目錄的 `ROUND2_CH4_CREATIVE_PROPOSAL.md` 和 `ROUND2_CH3_CH6_DIAGNOSIS.md` 不照單做。診斷書列的五個程式問題都在程式裡確認過。
- **讀程式看到接不上的地方**　`CH4_107` 在電車廣場那一側也播；`CH4_108_TURN` 播完才讓玩家選；`CH4_103` 只在切換雨天模式時播；`CH4_118_CLIFF` 沒抓到第 280 列也播；B7 提詞精準時沒有台詞；`CH4_017_S1` 不看藍廳輸贏；`CH4_055_P` 的「少校一開始問的事前機率」沒有前因；R5 範本第二行洩漏第一格的答案；提詞不精準時大多只跳提示字。
- **下一棒**
  1. Claude Code 照製作人本機專案根目錄的 `CH4_ART_Claude.md` 匯入 14 張圖、接卷宗和圖書室鏡頭、修三處程式、量版面要用的數字。
  2. 同時 Claude 對話跟製作人談場一。

<a id="producer-1218-ch4-library"></a>
### 製作人決定｜2026-12-18　CH4 圖書室鏡頭

**Claude 對話版整理，製作人選定。** 美術 A 接上的圖書室鏡頭被裁成直幅、投影片是旁邊一張米白卡片，製作人覺得整體很醜。

- **鏡頭改成整張橫的圖書室，投影片投在畫裡的銀幕上。** 大字在遠景就讀得到。
- **要讀細節時，袖扣鏡頭拉近銀幕。** 拼詞塊時自動拉近，平常可以點銀幕切換。「放大註腳」就是把鏡頭再拉近到註腳，場三的台詞會在註腳前加一句艾達的話接上。
- **下一棒**　Claude Code 照製作人本機專案根目錄的 `CH4_LIBRARY_Claude.md` 改版；Claude 對話繼續跟製作人改場三的台詞。

<a id="ch4-art-claude"></a>
### CH4 美術 A 回報（2026-12-18）

**Claude Code · 依 `CH4_ART_Claude.md` 匯入 A106～A119、接卷宗和圖書室鏡頭、修三處程式、量版面要用的數字。本機分段提交，接在 `280e861` 之後：`256af2e` 素材與 manifest、`b0fd561` 卷宗與圖書室鏡頭、`5b64324` 三處修正、`1e365cf` 檢查、`da0b7df` 截圖，HEAD `da0b7df`，分支 `round2/batch1-tideline-replay`，未推遊戲。** 台詞一個字都沒動，兩份 `ch4_script.json` 沒改；`say()` 的順序與時間、選項、R 任務編號、存檔格式、`ci_ch4_flags` 除了下面三處修正都沒動。只改 CH4 的檔案，共用元件沒動。`CH4_ART_Claude.md` 和其他實作單、提案仍未追蹤，沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 素材 | 14 張從 `D:\Downloads\part1`～`part3` 原樣複製進 `public/assets/ch4stage/`，檔名照原檔，原檔沒動；A116 用 `part3` 那張。開工時核過 A106～A119 都是空號。登錄 ASSET_MANIFEST，新 wave 叫 `round2_ch4`（共 117），media_manifest 重掃。A111～A119 九張只匯入：畫面的程式沒有引用，`ch4stage` 裡只有卷宗和圖書室鏡頭兩個檔案會讀圖（檢查會看）。 |
| 卷宗 | 情報牆的熱點和簡報「檔案與議程」分頁，原本的 `PaperDoc` 都換成 A107 攤開的卷宗（新檔 `AaltoFile.tsx`），打開、關掉照舊，DOC-19 沒動。相角、標籤、右頁紙的範圍量自 A107（1536×1024：相角圍出 310×308，標籤 332×80，右頁紙 505×656）。A106 放進四個相角，相角用 A107 自己的圖蓋在照片上。標籤寫「彼得・阿爾托博士」。右頁紙上是 DOC-15 原本的三行字，論文摘要只在原本會出現時出現（照 `withAbstract`），右上角 DOC-15。字是遊戲的明體，字級跟著紙寬算，最小 13 px、最大 17 px。夠寬時兩頁攤開；寫程式時文件欄只剩 358 寬，兩頁改成上下疊放。A107 載不進來時退回原本的紙卡，字相同。 |
| 圖書室鏡頭 | 簡報「實景與投影片」分頁的鏡頭改成三層（新檔 `LibraryCam.tsx`）。A108 當底，銀幕空著，投影片照舊在右邊。A109 薩賓娜站在銀幕左邊、窗戶和壁燈之間，縮成 0.38 倍、亮度壓到 0.9，腿被前排椅背擋住（照 A108 椅背的上緣裁），手停在銀幕左緣之前，不蓋銀幕。A110 的桌沿和雪莉酒杯蓋在最上面。直的那一格取 A108 左邊 44%，正好是窗、壁燈和她；寫程式時鏡頭變成 16:9 的小格。「袖扣鏡頭・七層圖書室」標籤留著。A108 載不進來時退回 `il_sp4_01_library`，序幕第 4 格沒動。 |
| 三處修正 | R5：範本第二行原本直接寫 `plnorm`，等於把第 1 格的答案印在下一行。改成新的一格，選項跟第 1 格一樣是 plnorm、pnorm、dlnorm，答案 plnorm；後面兩格從第 2、3 格變成第 3、4 格。數字沒變：解答 p_dry 0.000383、p_rain 0.310634。新的一格選 pnorm 時 p_rain 幾乎是 0，原本會落到「中位數沒乘上雨夜倍率」那句，對不上；加一條小於 0.001 時回「p_rain 算出 X，跟雨天模型對不上。」，字沿用原本最後一句。D4：`CH4_107` 只在魚市那一側播，電車廣場那一側不播，這一批沒補台詞。結算：`CH4_118_CLIFF` 只在抓到 280 列以上播；沒抓到時 R6 照跑，之後沒有台詞。實作單列為等台詞的 `CH4_108_TURN`、`CH4_103`、B7 提詞精準、`CH4_017_S1`、`CH4_055_P`、提詞不精準的提示都沒動。 |
| 量到的數字 | **卷宗**　1280×720：情報牆 888×597，右頁紙 294×380，內文 16.2 px，不溢出，照片 180×179；文件分頁 723×482 攤開，紙 238×309，內文 13.3 px，加上摘要後字的底在 468、紙底在 487；寫程式時疊放，紙 280×363，內文 15.7 px。1920×1080：情報牆 1108×745、文件分頁 1263×842，內文都是 17 px。**圖書室**　1280×720：直格 408×554，薩賓娜的圖框 231×346，看得到的身體約 305 px 高、臉約 50 px；寫程式時鏡頭 358×202，薩賓娜 85×127；投影片欄 511×554。1920×1080：直格 622×914，薩賓娜 380×571。**船剖面**　A113（1672×941）的甲板分界在 y 302、369、426、484、542、602、661、720、795。由上到下：餐廳和廚房對八層 廚房；左邊儲藏室、右邊圖書室對七層 圖書室；客艙對六層 套房；牌桌和酒廊對五層 賭場；大樓梯、大廳、櫃台對四層 舷梯，大致合；船員餐廳和洗衣房對三層（程式沒有名字）；貨箱和中間的補給門對二層 補給門；最下面一層是機房，程式裡沒有。船身左右邊界 A113／A114：二層 123～1586／127～1587，三層 156～1556／159～1557，四層 179～1544／178～1546，五層 193～1541／193～1540，六層 206～1536／205～1536，七層 216～1528／216～1528，機房 231～1489／232～1487。A114 是不透明的整片船殼，二層到七層的邊緣差 1～4 px，船頭 y 385～396 和船底弧線 y 800～805 差到 16 px，最上層的欄杆、上層建築和煙囪 A114 沒蓋到。放進現在的左欄（1280×720 地圖 902×480）：整張等比放入每層 29～31 px（最上層 34、機房 38）；只取船身（x 80～1600、y 290～812）每層 34～36 px（最上層 40、機房 44）；現在的格子每層 62 px；寫程式時左欄約 360 寬，每層約 13 px。**圖書室銀幕**　鏡頭放大到 800×450 時銀幕約 449×243。現在的投影片欄等比縮進去是 0.44 倍：最小的字（程式碼標籤 10.5 px）剩 4.6 px，S6 註腳 11 px 剩 4.8 px，圖上的字約 6.4 px，都讀不到；要上銀幕得另外排版（沒量）。**三台車**　A117（1536×1024）：深綠轎車 x 121～459、y 101～967（含後照鏡）；灰色廂型車 x 582～953、y 57～975；黑色轎車 x 1089～1415、y 65～977。三台都是車頭朝上、尾燈朝下。**A92 十個節點**（1672×941）：G 棧橋根部 (930, 490)、Y 南邊貨櫃碼頭 (1000, 700)、Y' 北邊碼頭 (880, 330)、S 路口 (860, 605)、T 圓環 (645, 600)、F 小漁船碼頭邊 (990, 575)、H 舊城下段 (700, 520)、O 星形路口 (700, 295)、L 上坡路口 (725, 215)。X 鹽倉開合橋找不到：圖上沒有跨水道的橋，只有棧橋根部旁一個小水池（約 900, 470），跟 G 太近。A92 的左右跟 `HarborChaseMap` 相反（G 在東邊）。 |
| 已驗 | `npm run check` 93 項全過：原本 85 項，新增 ch4-art 8 項（14 張檔案與兩份 manifest；九張只匯入的沒被畫面引用；DOC-15 的字跟 `280e861` 相同；1280×720 字不小於 12 px 的版面算式；圖書室三層的位置、退回圖、序幕沒動；`CH4_107` 的條件與 D4 的字；斷崖的條件與第 279、280 列的分數 0.613、0.136；R5 沒有洩漏、兩格選項相同、格子順序、解答等於真值到 1e-12、第二行選 pnorm 或 dlnorm 判錯且不提倍率、倍率填 1 回原本那句、tail 填 TRUE 回 lower.tail 那句）。`tsc -b`、正式建置、`BUILD/stats_py` pytest 232 項、`verify_sp4.R` 全過。R5 解答在 R 4.3.1 跑出 p_dry 0.00038310357676、p_rain 0.31063432264880，等於真值。無頭 Edge 跑正式建置，1280×720 和 1920×1080 各 18 張：情報牆卷宗；B1 圖書室；文件分頁卷宗、加摘要；寫程式時的小鏡頭和疊放卷宗；B7 註腳與放大；取表（257 列）；R5 範本與新一格的選項；D4 魚市和電車廣場兩側各一張畫面、一張通話紀錄（魚市有 `CH4_107`，電車廣場沒有，繞路那句和選項照舊）；結算 600 列（R6 之後有斷崖那句）與 230 列（R6 照跑，沒有斷崖那句）。CH1、CH2、CH3、CH5、CH6 的開場畫面跟 `280e861` 的建置在兩種尺寸逐張比對，差異只有雨和緩慢推近（灰階差超過 30 的像素都在 0.05% 以下），CH5、CH6 看過圖。截圖在 `BUILD/qa/round2_ch4_artA/`，加上 `measure.json` 和 `other_chapters/`。 |
| 未驗或已知 | 簡報是用 QA 掛鉤直接跳到簡報工作站，港區和結算是改 phase、塞港區存檔直接跳到那一段，沒有從頭打。減少動態、舊存檔、重新整理沒重跑。A107、A108 載不進來的退回只看了程式和檢查，沒截圖。1280×720 文件分頁的卷宗佔滿一列，DOC-16、DOC-17 的標題露在下面，要捲動才看得到。寫程式時鏡頭裡的薩賓娜只有 85×127。S6 註腳 11 px 是原本投影片的字，這一批沒動。英文欄位沒驗。 |
| 待審 | 照片：實作單說裁成直幅，但 A107 四個相角圍出來接近正方形（310×308），直幅會在左右留空，所以 A106 整張放成正方形，臉完整。卷宗標題的字級（內文的 1.1 倍、字距 0.12em）和標籤的字；兩頁攤開和上下疊放的切換寬度（660 px）；情報牆卷宗的大小（寬最多 1100、畫面的九成）；文件分頁卷宗佔滿一列。薩賓娜的大小、位置、亮度；直格只取 A108 左邊 44%。R5 新的一格、後面兩格的格號往後移一號、新加的判錯分支。電車廣場那一側和沒抓到 280 列時沒有台詞（等場六、場七）。 |
| 下一棒 | 製作人看截圖、審上面「待審」那一列；Claude 對話照下一棒第 2 項跟製作人談場一。船剖面、圖書室銀幕、三台車、A92 節點的數字留給之後排版用；A111～A119 等場次定了再接。X 鹽倉開合橋在 A92 上沒有位置，要製作人決定。 |

<a id="producer-1217-ch3"></a>
### 製作人決定｜2026-12-17　CH3 全章台詞定稿

**Claude 對話版整理，製作人逐場批完。遊戲還沒動，交 Claude Code。** 實作單是製作人本機專案根目錄的 `CH3_ALL_Claude.md`，附 `CH3_dialogue_patch.json`（定稿）和 `CH3_apply_patch.py`（套用腳本），三個檔案都未追蹤，不要跟遊戲一起提交。台詞稿在 Claude 文件[〈CH3 台詞工作稿〉](https://claude.ai/artifact/34rertycccUexP5SkyJm8Q)場一到場六。

- **台詞**　六場一共改字 87 句，停播 7 句（001、024、032R、078A、078B、078C、091），新增 14 筆，`CH3_051` 換成奧斯卡說。劇本檔從 149 筆變成 163 筆。
- **賭桌版面**　袖扣鏡頭放大，玩家仍然是艾達。下注在絨布上做：點退、平潮、漲三塊選方向，點四疊籌碼選大小，按通訊鍵。她的程式算出來的機率和平均寫在絨布上，不印變數名稱，不標建議。只有寫程式時終端才拉回來。
- **示範兩手玩家自己按開牌**，發牌員和奧斯卡跟著每一張牌說話。
- **第 4 手玩家自己報一個數字**（1 到 9），接提奧多卡片上「請他報一個數字」。程式把潮寫死的話，米洛會說出來。
- **第 8 手和第 20 手不再跳選單。** 第 8 手用押哪邊、押多少表示聽不聽奧斯卡。第 20 手不給提示，押漲以後玩家在畫面上指給奧斯卡看理由。
- **「我的程式」第三段取代 R 實作 2。** 教的是平均賺最多的那一檔撐不久，用「押到最後一手籌碼變成幾倍」來看，不用 log。
- **藍廳**　玩家照說明卡喊勝率低的那一邊卻一直贏的時候，奧斯卡和夫人會有反應（060W、062S、062T，068 提早）。打平有自己的收局（074E）。
- **洗手間到下班**　「我的七，還是妳的七？」問完就有人敲門，這一章不回答，CH5_068_A 才回。邀請卡在洗手間門口交。收桌改成一張十二手紀錄單，玩家圈想之後再問的手。091 停播，092 只出在手機的簡訊泡泡。
- **跟著定下來的設定**
  - 紅隼在星期天的船長晚宴上賣。奧斯卡要先在大賭廳把五千贏到兩萬，藍廳才會請他進去。
  - 三號桌的發牌員就是 CH1 月台上圍綠圍巾的喬里・法爾克，在桌上穿制服。
  - 登船口認出奧斯卡的是「行李員」，不用「門房」。
  - 奧斯卡上牌桌會戴戒指，寫在提奧多的卡片上。
  - 判讀卡的「他很緊張」不能說成他看得準。
  - 韋斯特霍姆先生被請自己下注以後沒有離開，一路坐在奧斯卡旁邊。
  - 范德堡夫人是「很可能是買家之一」。她丈夫「以前喊潮喊得很差」，墓園那半句刪掉。
  - 邀請卡是船東送的，不是夫人。艾達說出這件事，不下結論，留給 CH5。
  - 奧斯卡最後那則簡訊是「艾達，今晚合作不錯。」
- **台詞規則補到十四條**
  - 規則 1 補：職業和地點用大家都懂的說法，寫「行李員」「登船口」，不寫「門房」「舷梯口」。
  - 規則 9 補：角色說出口的金額用中文（五千、兩萬、一百、四塊三）。一句話裡有好幾個數字，例如時間加金額，照舊全用阿拉伯數字。畫面上的數字一律用阿拉伯數字。
  - 13. 人物的穿著和動作要合場合。發牌員在桌上穿制服，不會圍圍巾。
  - 14. 奧斯卡對外人說話時，不提局裡、任務或任何會洩露身分的詞。
- **下一棒**
  1. Claude Code 照 `CH3_ALL_Claude.md` 做，回報寫回本頁。
  2. 製作人從頭試玩 CH3。
  3. 下一章開新對話。

<a id="producer-1217-ch3-layout"></a>
### 製作人決定｜2026-12-17　CH3 版面與全章回報後的決定

**Claude 對話版整理，製作人逐項確認。交 Claude Code。** 實作單是製作人本機專案根目錄的 `CH3_LAYOUT_Claude.md`，附示意圖 `CH3_layout_mock_720.png`，兩者都未追蹤，不要跟遊戲一起提交。

- **版面定案**　A70 的絨布空位不夠，「數字寫在絨布上」作廢。改成鏡頭放大到大約 800×450，下注列貼在鏡頭正下方：押退、押平潮、押漲三塊各寫機率、中了和沒中、平均，旁邊是四疊籌碼和通訊鍵。牌格和她的程式收在右邊。不換圖。藍廳同一個骨架。
- **允許動一個共用元件的地方**　`WorkstationShell` 加一個選填的欄寬屬性，沒傳時跟現在一樣。
- **第 6 手輸了的路線**　不演多推的那一枚，036 到 038 不播。
- **多推的那一枚**　那一刻鏡頭推近，不畫新圖。
- **三處字**　藍廳目標改「照說明卡喊，讓夫人贏；哪一手想問，就留著」。快轉改「快轉：奧斯卡照妳的程式押」。手數寫「第 3 手，共 24 手」，下令提示寫「第 8 手：押什麼、押多少？」。
- **還沒看的**　全章回報「待審」那一列新加的字，製作人試玩時再審。
- **下一棒**　Claude Code 照 `CH3_LAYOUT_Claude.md` 做，回報寫回本頁。之後製作人從頭試玩 CH3。

<a id="ch3-layout-claude"></a>
### CH3 版面回報（2026-12-17）

**Claude Code · 依 `CH3_LAYOUT_Claude.md` 做 CH3 的版面和收尾。本機分段提交，接在 `a83b2f6` 之後：`02bac71` 共用元件的欄寬屬性、`f0e6399` 版面與收尾（第 6 手推近、規則卡、幾處字）、`3454cff` 檢查、`280e861` 截圖，HEAD `280e861`，分支 `round2/batch1-tideline-replay`，未推遊戲。** 1280×720 排得下，沒有退回兩欄。台詞沒動，兩份 `ch3_script.json` 沒改。`CH3_LAYOUT_Claude.md`、`CH3_layout_mock_720.png` 和上一批的附件都未追蹤，沒有提交。共用元件只動了 `WorkstationShell`：多一個選填的 `wideCols`，只在 `hideCenter` 時用，沒傳就是原本的 76:24；拿掉這個屬性以後檔案跟 `a83b2f6` 一字不差（檢查會比對）。CH3 只在看桌時傳 66:34，寫程式、洗手間、走廊照舊。

| 項目 | 目前狀態 |
| --- | --- |
| 量到的大小 | 1280×720：鏡頭 803×452（16:9），下注列 803×92 貼在鏡頭正下方，三塊各 164 寬，四疊籌碼各 48 寬，通訊鍵 84 寬；右側 412 寬、530 高，頭像 112×128，牌格 195 高，她的程式 187 高。藍廳鏡頭 804×452、下注列 804×92。洗手間、邀請卡、紀錄單的鏡頭 804×452。1920×1080：鏡頭 1226×690，下注列 1226×92，右側 630 寬，她的程式 544 高。兩種尺寸 28 張截圖都量過：頁面不捲動，沒有東西蓋到絨布上的牌、籌碼塔或手，沒有被切掉的字。 |
| 主賭廳（第 1 節） | 照示意圖。下注列三塊是押退、押平潮、押漲，每塊三行：名稱和機率、「中了 +X　沒中 −Y」、「平均 ±Z」。機率和平均只來自她的程式，她沒算的那一行空著；程式出錯時三行都空，錯誤寫在右邊程式那一塊。中了和沒中只來自 settle。四疊籌碼是最低、小、中、大，金額照 `betAmount`，滑過或選了哪一疊，三塊的數字就換成那個注額，沒選時用 100。舊的「＋100／＋500／＋1,000／拿回一枚／全收」都拿掉了。通訊鍵在最右邊，選了方向和籌碼才亮。下令後整列鎖住，直到這手結算。第三段寫完後滑過一塊，那一塊上方浮出「照這樣押到最後一手：× n.nn」，蓋到鏡頭下緣但不蓋牌。右側是奧斯卡的小頭像和狀態（第幾手、當前潮、籌碼和兩萬的進度條、上局、提奧多的卡片），下面是牌格，再下面是她的程式（唯讀，右上角「改程式」和「第幾手・已重跑」）；滑過一塊，程式裡算那個方向的行和牌格裡對應的格子會亮。看桌時行動進度和通話紀錄的面板收起來，舊的「我的程式」表格拿掉了。 |
| 各個時刻 | 示範兩手：三塊空白，「開牌」在下注列裡。第 4 手的 1 到 9 留在鏡頭左下角。快轉：下注列顯示奧斯卡押的注，不能點。第 14 手敲杯：粗花呢蓋在鏡頭上，1 到 9 和重播在下注列裡。第 20 手的三個目標是牌格裡的 9、押漲那一塊的「中了」、和通訊鍵。選單照原本的樣子放在右側；第 11 手老先生的選單出現時她的程式先收起來，選單不蓋鏡頭。 |
| 寫程式與鍵盤 | 寫程式的畫面沒動。第一段寫完第一次回到牌桌時，鏡頭從左上角放大回來：量到 0.42 倍到 1 倍，約 0.8 秒；系統開了減少動態時直接切（只看了程式，無頭瀏覽器沒開減少動態）。鍵盤：方向鍵選方向和籌碼、Enter 是通訊鍵、第 4 手可以直接按數字鍵，Tab 照舊開提奧多的便條。 |
| 藍廳（第 2 節） | 同一個骨架。下注列是喊退、喊漲兩塊，標〔想輸〕〔掩護〕〔同率〕；按了右側牌格的「查勝率」才出現「勝率 n%」那一行。注額固定，旁邊是「把這手留著」「發牌員？」「夫人？」和倒數。右側是頭像和狀態、懷疑計、牌格、手牌紀錄（羅許那一行在最上面）。洗手間、邀請卡、紀錄單的鏡頭一樣大，其他沒動；紀錄單每一行的上下留白收窄，720p 十二手不用捲動就放得下。 |
| 第 6 手多推的那一枚（第 3 節） | 發牌員推出來時鏡頭推近到那一枚（焦點在它正下方的桌緣，放大 2.5 倍，那一枚整個在畫面裡），奧斯卡的手推回去，鏡頭拉回，再播 036。第 6 手輸了的路線不演，036 到 038 不播（檢查會看）。 |
| 規則卡與字（第 4、5 節） | 規則卡第 2 條換成實作單的字。藍廳目標「照說明卡喊，讓夫人贏；哪一手想問，就留著」。快轉「快轉：奧斯卡照妳的程式押」。手數「第 3 手，共 24 手」。下令提示「第 8 手：押什麼、押多少？」（第 8、11、13、14、15、18、20 手，以及第 20 手鎖住時）。藍廳「第 2 手，共 12 手」「第 1 手」。匯出的 R 腳本和存檔欄位沒改。 |
| 已驗 | `npm run check` 85 項全過。原本 81 項都留著：第 13 項改看 `betrow.ts`，並比對第三段的平均淨利表；第 14 項改成驗下注列（分母寫成 36 的程式照樣顯示錯的數字、只寫第一段時押退的機率和平均是空的、程式出錯三行全空、中了和沒中在潮 2 到 8、注額 100／300／1800／5000 都等於 settle、下注列裡沒有建議或自己算機率的程式）。新增 4 項：沒傳屬性時欄寬沒變、沒有加籌碼鈕的殘留、畫面上沒有「弱邊」「常規」「H3」「R2」這類字、第 6 手推近的順序和輸了不演。`tsc -b`、正式建置、`BUILD/stats_py` pytest 232 項。無頭 Edge：從頭打一條到結算卡（第 20 手指牌格的 9），匯出的 `sp3_session.R` 在 Base R 用 `options(warn = 2)` 跑完；第 6 手推近、推回、拉回各一張；分支 21 條各跑一次並用通話紀錄比對台詞，包括第 20 手指「中了」（051P2）、不解釋（051P3）、沒押漲（051D），敲杯聽錯改帳和不改帳（050M），第 3 手押退和押平潮、第 4 手潮寫死、第 8 手兩種押退、老先生 B 和 C、藍廳收局贏、打平、輸、倒數到 064、沒在第 22 手前到兩萬，全部沒有錯誤；藍廳一手（喊、查勝率、留著、夫人的選單）；鍵盤從第 3 手打到第 5 手，按鍵 23 次，滑鼠 0 次。CH1（FIRST_CONTACT）、CH2（凱斯特雷爾工作站）、CH4（簡報工作站）、CH5（主工作站）跟 `a83b2f6` 的建置在兩種尺寸逐一比對欄寬和每個面板的位置，完全相同。截圖在 `BUILD/qa/round2_ch3_layout/`，兩種尺寸各 28 張，加上 `measure.json` 和 `other_chapters/` 的對照圖。 |
| 未驗或已知 | 720p 下她的程式寫到第二、三段以後比右側那一塊長，那一塊自己捲動（第二段 216 px 的內容放在 146 px 裡，第三段 360 px 放在約 145 px 裡），滑過一塊會自動捲到亮起的那幾行；第 8 手搭檔判讀卡出現在下面時，程式那一塊只剩兩行高。1080p 不捲動。小於 12 px 的只剩小張潮牌角落的花色記號（8 px）和還沒拍到的潮牌上的「?」，是原本的牌面元件；其他放進右側和下注列的字都調到 12 px 以上（牌格的花色、藍廳牌格的分割列、查勝率、表頭數字、手牌紀錄的格子、上局的標籤）。減少動態、舊存檔、重新整理點這一輪沒重跑。看桌時提奧多的卡片從左緣的標籤改成狀態裡的連結；洗手間仍是左緣標籤。 |
| 待審 | 這一輪新加或換了位置的字（實作單給的也照列）：規則卡第 2 條；藍廳「第 N 手，共 12 手」「第 N 手」；主賭廳狀態的「第 N 手」（下面一行「當前潮 N」是原本的字）；下注列的「中了 +X」「沒中 −Y」「平均 ±Z」（原本是「中了賺」「百元淨利」「平均淨利」）；通訊鍵下面的小字「先選方向」「再選籌碼」「押漲 200」（原本是「先選方向，再疊籌碼」「疊上籌碼（最低 100）」「通訊鍵：押漲 200」）；藍廳下注列的「勝率 n%」；藍廳狀態的「今晚 −1,000」；第 11 手的提示原本有「潮 6」，現在跟其他手一樣是「第 11 手：押什麼、押多少？」；結算卡的「藍廳照說明卡喊 N 次」和「第 8 手…；第 20 手…」（原本是「藍廳弱邊」「H8」「H20」，匯出腳本裡的同一段沒改）；狀態裡的「提奧多的卡片」連結；下注列裡的快轉字樣；第 20 手鎖住時的提示。 |
| 下一棒 | 製作人看截圖、試玩 CH3，審上面「待審」那一列。Claude Code 依決定再改。 |

<a id="ch3-all-claude"></a>
### CH3 全章回報（2026-12-17）

**Claude Code · 依 `CH3_ALL_Claude.md` 做 CH3 全章。本機分段提交，接在 `44d04fb` 之後：`8fd04d6` 台詞與停播、`319a613` 場一到場四的流程（版面那一節做不到，見下）、`99fa495` 第三段與 Python 和 R、`d8c94c5` 藍廳、`5983d76` 洗手間到下班、`995b371` 檢查、`c938270` 第三段的圖補修（拍截圖時發現按「繼續」就回牌桌、圖從沒出現在畫面上）、`a83b2f6` 截圖，HEAD `a83b2f6`，分支 `round2/batch1-tideline-replay`，未推遊戲。** 台詞用 `CH3_apply_patch.py` 套，一個字都沒改，兩份 `ch3_script.json` 從 149 筆變 163 筆、內容相同。`CH3_ALL_Claude.md`、`CH3_dialogue_patch.json`、`CH3_apply_patch.py`、`CH3_ART_Claude.md`、CH2 的實作檔與 `ROUND2_CH3_CH6_DIAGNOSIS.md` 仍未追蹤，沒有提交。CH3 以外只動了實作單點名的地方：`engine.tsx` 只加 Ch3State 的欄位，`checks/index.ts` 接上新檢查，`ch3-art.ts` 檢查改名、`ch2-desk.ts` 一行註解、`ASSET_MANIFEST.json` A43 一行說明照第 2 節改；RLab、CH5 的重播格式、牌組、賠率、`gradeCh3` 都沒動。

| 項目 | 目前狀態 |
| --- | --- |
| 台詞與停播 | 87 句改字、7 句停播、14 筆新增、`CH3_051` 改奧斯卡。程式裡寫死的舊句子照第 2 節改（桌名、規則四、卡片文字收成一個來源、手機簡訊讀 `CH3_092`、咖啡機提示）。第 8 手和洗手間的選單拿掉，`r2` 不再寫入。序幕第 1 格沒有台詞，停 2.4 秒，點一下就跳過。 |
| 賭桌版面（第 4 節） | **做不到，停下來，維持現在的版面。** 720p 下鏡頭放到最大以後，A70 的絨布上不蓋到牌、籌碼塔和推注路線的空位只有左下約 197×109 px，牌下方能排一列的帶子高約 33 px。三塊各三行 13 px 的字再加四疊籌碼放不下，硬放就小到讀不了。所以鏡頭和右側欄仍是 56:44，下注仍在右側的下令面板（退、平潮、漲三個方向鈕，下面是籌碼和最低、小、中、大四檔），數字仍在「我的程式」欄（不印變數名稱，不標建議）。暫代的位置：第 4 手的 1 到 9 在鏡頭左下角；第 20 手可以指的是牌格裡剩下的 9、下令面板的「中 +X」、或再按一次通訊鍵；第 4 行（押到最後一手的倍數）在滑鼠停在方向鈕上時出現在「我的程式」欄。方向的順序改成退、平潮、漲，方向鍵選方向和注額、Enter 是通訊鍵。 |
| 場一 | 提奧多的卡片落在鍵盤上，點開讀完、按「收起來」才播 005，之後收在螢幕左緣，整章隨時能再打開。坐下時規則卡跳出來，看完才播 017～021。示範兩手是玩家按四次「開牌」，022／022a、022b、022c 跟著每一張牌，最後停在潮 7。 |
| 場二 | 第 3 手照實作單。第 4 手程式重跑，`up_cards` 有沒有跟著潮換決定 028 或 028W，潮寫死時「改程式」亮起來、播 031R；玩家點 1 到 9（存進 `conf4`），033R 在下注前。第 5 手 035Q／035N。快轉的手看得到推注、翻牌、收付。第 6 手贏了才演多推的那一枚：發牌員推出來、畫面停住、奧斯卡的手推回去，再播 036～038。 |
| 場三 | 第 8 手沒有選單，看玩家押什麼、押多少：押漲或平潮記 A，押退未滿一千記 B，押退一千以上記 C，照那個注額結算；鏡頭推近見習發牌員的手。027H 只播一次，用手牌紀錄判斷。第 11 手 047 一定播，老先生的選擇在開牌後接著問。 |
| 第三段（第 8 節） | 第 11 手打開「我的程式」第三段，取代 R 實作 2，考卷字樣拿掉。範本照實作單，`stakes` 那一行是註解，三個空格 `⟦1 - stakes / bank⟧`、`⟦p_down⟧`、`⟦which.max(up_times)⟧`，積木、挖空、自由都能寫，通過條件照 `tool.ts`：跑得動、`up_times` 跟 `stakes` 一樣長、`best` 是一個數字。範本最後多一行 `best`，讓 `best` 印在她的終端（見待審）。寫完自動接上押退、押平潮的倍數、`^hands_left`、三個方向的每檔平均淨利，和一張圖。每一手多餵 `bank`、`stakes`、`hands_left`。答對停住時圖就畫好、輸出區直接翻到圖表，按「繼續」才回牌桌。第三段寫完以後，籌碼疊在其中一檔注額上時，「我的程式」欄第 3 欄改用第三段算的那一檔平均淨利，跟圖對得上。 |
| 場四 | 第 14 手敲杯時，粗花呢上跟著兩下敲杯聲各浮出一個「叮」和杯子的波紋，重播敲杯聲時字也再出一次。第 15 手鏡頭回來時，填錯的路線播 050M。第 20 手不給提示，押漲以後等玩家指理由（三個目標見版面那一列），播 051Q；第 20 手沒押漲播 051D。沒在第 22 手前到兩萬的路線：027H、051F、051G、055B。 |
| 場五 | 羅許門口選加註，手牌紀錄最上面寫「22:45 羅許，藍廳門口」，重新整理後還在，也寫進 `ci_ch3_replay`（選填的 `blueNote`，舊重播照樣讀得到，CH5 沒動）和匯出腳本。066 鏡頭切到努兒的拇指（A81）再切回來。060W、062S、062T、第三次喊弱邊卻贏提早 068／069，以及 061、062、065、073，都由回合紀錄決定，重新整理不會重播。收局贏 074、輸 074B、打平 074E。 |
| 場六 | 藍廳收桌後鏡頭換成洗手間（A105），時鐘 00:20，075 系列、076、077。077 問完有人敲門：畫面浮出「叩、叩」，木門聲兩下，078 選單不再出現。079 時畫面變暗，邀請卡放大從中間滑進來，時鐘 00:30。收桌改成一張紙：十二手一手一行，有加註就把羅許那一行寫在最上面，鉛筆圈住想之後再問的手（存進 CH5 讀的同一份 `kept`），一手都不圈也可以，按「收進卷宗」。之後 080、087，2304 室的手機泡泡、結算卡照舊。074 之後每一個停點都存進 beats，重新整理回到同一個停點，不重播台詞。 |
| 存檔與鍵盤 | 每個等玩家的地方都記進 Ch3State 的 `beats`，重新整理從同一拍接著走。`44d04fb` 的舊存檔照常讀：主賭廳第 1 手後停住的會從第二次發牌接著走。第 4 手的 1 到 9 可以直接按數字鍵。 |
| 匯出的 R 腳本 | 結算卡匯出的 `sp3_session.R` 多一段「我的程式第三段」：把她的程式包成函式，第 11 手以後每一手換上當時的 `tide`、`remain`、`bank`、`stakes`、`hands_left` 重跑，印出 `best` 和三個方向押到最後一手的倍數。 |
| 已驗 | `npm run check` 81 項全過，新增 ch3-all 十四項（第 12 節）：兩份劇本相同且是 163 筆、停播的 7 句沒有被叫到、禁用字、接點、不再有選單、第 8 手與第 20 手的對應和 `gradeCh3` 在 180 組輸入上跟 `44d04fb` 一字不差、潮寫死的判斷、用組出來的回合紀錄驗藍廳每一句的觸發、第三段參考表 Python、TypeScript、Base R 三邊一致（28 個數字）、絨布數字只來自她的程式、匯出的第三段帶著每一手的 `bank`、`stakes`、`hands_left`。`tsc -b`、正式建置、`BUILD/stats_py` pytest 232（新增三項：參考表、平均最高的那一檔撐不久、注額跟著籌碼換）。`verify_sp3.R` 加第三段的 Base R 對照，437 列，最大誤差 2.3e-13，全過。無頭 Edge 從頭打一條：五號桌、四次開牌、第 3 手押漲輸、第 4 手點 7、第 6 手看到多推的那一枚、第 8 手不聽他、第三段、老先生跟、第 13 手押漲、敲杯點 2、第 20 手指牌格的 9、破兩萬、門口加註、藍廳照說明卡喊、洗手間、敲門、邀請卡、紀錄單圈第 3 和第 8 手、2304 室、結算卡；匯出的 `sp3_session.R` 在 Base R 用 `options(warn = 2)` 跑完。分支各跑一次，用通話紀錄比對播出的台詞：二號桌、三號桌、第 3 手押退和押平潮、第 4 手潮寫死、第 8 手押退未滿一千和一千以上、老先生 B 和 C、敲杯聽錯改帳和不改帳、第 20 手指賠付和不解釋和沒押漲、沒在第 22 手前到兩萬（027H、051F、051G、055B）、門口另外兩個選項、藍廳收局贏、打平、輸、藍廳倒數到 064、深藍領帶（056B、056B2）。`44d04fb` 舊存檔：主賭廳第 2、5、12 手（沒有第 4 行、不會再問一次）、走廊、藍廳第 6 手、藍廳收桌、2304。十個重新整理點（卡片還沒讀、示範第 2 和第 3 張之間、第 4 手點數字前後、第 8 手下注前、第三段寫到一半、等敲杯、第 20 手等理由、藍廳第 3 手、紀錄單）都回到同一拍且沒有重播；2304 室用舊存檔那一項驗過。鍵盤從第 3 手打到第 5 手，滑鼠 0 次。截圖在 `BUILD/qa/round2_ch3_all/`，1280×720 和 1920×1080 各一套（各 25 張：卡片落在鍵盤上與讀卡、規則卡、示範翻到第 3 張、第 3 手滑過押漲、押退、押平潮各一張、第 4 手的 1 到 9、第二段寫完後的「我的程式」欄、第 6 手多推的那一枚與推回去、第 8 手推近、第三段的終端與圖、第 13 手滑鼠停住的第 4 行、敲杯的「叮」、第 20 手等理由、藍廳大鏡頭、門口加註後的手牌紀錄、努兒的拇指、洗手間、邀請卡、紀錄單圈兩手、手機泡泡、結算卡）。第 6 手那一枚只停 1.6 秒，拍照時把頁面裡這一拍拉長，遊戲本身的節奏沒改。 |
| 未驗或已知 | 版面那一節沒做（見上）。第 6 手輸了的路線：多推那一枚和 036～038 都不演，第 7 手照打，等製作人決定。內建的 R 畫不了上下兩格，第三段的圖是一格：橫軸注額，縱軸押到最後一手的倍數，每一點標「平均 +淨利」。老先生的小筆記本（045、048C）沒有圖，這一批沒畫。同一回合同時達到 062S 和 062T 的門檻時兩句都播。英文欄位、其他比例、減少動態、六章完整回歸沒驗。結算卡上原有的「本局 R 腳本：4 段，內嵌妳自己的程式、每次重跑用的 tide／remain…」沒算進新加的第三段那一段，也沒提 bank、stakes、hands_left（原有的字，沒改）。實作單要的截圖「滑過三疊籌碼各一張」，因為版面沒改，拍的是滑過三個方向鈕。 |
| 待審 | 這一輪新加的字（原本就有的沒列）：下令提示「H8：押什麼、押多少？」「H20：押什麼、押多少？」；「我的程式」欄第 3 欄的標題在第三段寫完、籌碼疊在某一檔時從「百元淨利」換成「平均淨利」；第 4 行「照這樣押到最後一手：× n.nn」；第三段的目標「老先生連押多少都照抄：押多少，撐得最久？」、說明（stakes、bank、hands_left 每一手換成當時的數字）、概念提示「平均淨利最高的那一檔，押下去不一定撐得最久…大於 1 才是越押越多」、語法提示、三個空格的選項（整注賠掉，剩下的比例／賠掉半注，剩下的比例／押中了，變成的比例；開出比潮小／比潮大／平潮的機率；倍數最大的是第幾檔／倍數最小的是第幾檔／一共有幾檔）、檢查訊息、少了 `p_down`、`p_tie` 時的提示、範本最後多的那一行 `best`；圖的標題「押漲：照這樣押到最後一手，籌碼變成幾倍」、橫軸「注額」、縱軸「押到最後一手的倍數」、點上的「平均 +」；匯出腳本第三段的標題和每一手印出的那一行；紀錄單每一行「潮 X，喊漲／喊退，開出 Y」加「奧斯卡贏／夫人贏」、標題「想之後再問的那幾手，圈起來」、按鈕「收進卷宗」、洗手間那一段的目標「藍廳收桌」、標題列「子午線號・洗手間」、鏡頭標籤「洗手間」；敲門的「叩、叩」與敲杯的「叮」；卡片邊緣的標籤「提奧多的卡片」、關閉鈕「收起來」。其中「藍廳收桌」「想之後再問的那幾手，圈起來」「收進卷宗」「叩、叩」「叮」「提奧多的卡片」「收起來」是實作單給的，照單列進來。第 6 手多推的那一枚在 720p 只有約 64×15 px，落在兩張牌前面、鏡頭下緣，停 1.6 秒，請看截圖判斷夠不夠明顯（沒有加框或標字）。另外：規則卡第 2 條「分析欄一開始是空的」照留，因為版面沒改，「我的程式」那一欄還在；版面若改成絨布，這句要跟著改。 |
| 提案（沒改） | 藍廳目標「喊弱邊，但別低得離譜」：建議「照說明卡喊，讓夫人贏」，跟頁尾的「讓夫人贏，而且不能被看穿」同一個說法，不用玩家沒學過的「弱邊」。快轉字樣「常規進行中：照妳的程式押」：建議「快轉：奧斯卡照妳的程式押」，讓玩家知道是奧斯卡在押、她的程式在算。「H3 / 24」「H11」這類手數標記：建議畫面上一律寫「第 3 手／共 24 手」，下令提示也寫「第 11 手」，跟台詞的「第三手」一致；要改的話只動程式裡的字，劇本不用動。 |
| 下一棒 | 製作人看截圖、試玩 CH3，審上面兩列，決定版面那一節（接受現在的兩欄，或給絨布更大的空間，例如換一張桌面空得多的鏡頭圖）和第 6 手輸了的路線。Claude Code 依決定再改。 |

<a id="producer-1216-ch3"></a>
### 製作人決定｜2026-12-16　CH3 第二輪方向

**Claude 對話版整理，製作人逐項確認。** 台詞稿是 Claude 文件[〈CH3 台詞工作稿〉](https://claude.ai/artifact/34rertycccUexP5SkyJm8Q)，只有製作人和 Claude 讀得到。

- **補因果和回應，不補長度。** CH3 的問題是接點沒有前因、玩家做的事沒人回應，不是句子太少。V2 的 CH3 劇本只當素材。每一場檢查三件事：這句話的前因玩家看過了嗎、玩家剛做的事有人回應嗎、每一條路線都接得上嗎。
- **後半場不加新的 R。** 「照牌面該贏幾手、實際贏幾手」留給 CH5，CH5 的 R 任務就是拿玩家這十二手算這件事。
- **會動到程式的地方以敘事流暢為主。** 不流暢或有 bug 就改程式。
- **敲杯留戒指。** 奧斯卡上牌桌時右手戴一枚素面金戒指（V2 角色設定）。推注的手已重畫成戴戒指的版本（A73）。
- **新圖**　洗手間新畫一張（A105）。香檳杯特寫、賭廳平面圖不畫。銀托盤、第 8 手發牌員的手，談到那一場再決定。
- **怎麼談**　一次談一場，先定節拍再寫台詞。全章分六場：一、序幕到前兩手；二、第 3～7 手；三、第 8 手與第 11～13 手；四、敲杯、第 20 手、進藍廳的邀請；五、羅許門口與藍廳 12 回合；六、洗手間到下班。
- **下一棒**　Claude Code 照製作人本機專案根目錄的 `CH3_ART_Claude.md` 把 Wave12 接進主賭廳，只換畫面。同時 Claude 對話跟製作人談場一。

<a id="ch3-art-claude"></a>
### CH3 主賭廳換圖回報（2026-12-16）

**Claude Code · 依 `CH3_ART_Claude.md` 把 Wave12 接進主賭廳，只換畫面。本機提交 `85380bb`（素材與 manifest）、`d699021`（程式）、`44d04fb`（截圖），接在 `b46385c` 之後，HEAD `44d04fb`，未推遊戲。** 台詞、`say()` 的順序與時間、玩法、R 任務、牌組、賠率、存檔格式都沒動。`CH3_ART_Claude.md`、CH2 的實作檔與 `ROUND2_CH3_CH6_DIAGNOSIS.md` 仍未追蹤，沒有提交。

| 項目 | 目前狀態 |
| --- | --- |
| 素材 | 13 張複製進 `public/assets/ch3table/`，原檔沒動。A73 由 webp 轉成 PNG `ch3_cuff_push_ring.png`，不透明度 192 以上改成全不透明，顏色不變；A105 改名 `il_sp3_07_washroom.png`；`ch3_cuff_push.png` 與 `il_sp1_01_arrival_*` 沒用。A70～A81、A105 開工時核過都是空號，登錄 ASSET_MANIFEST，新 wave 叫 `round2_ch3_wave12`（共 103），media_manifest 重掃。A81、A105 只登錄，沒有畫面用到。 |
| 牌桌與牌 | 寬、窄兩種版面的主賭廳都以 A70 為底，序幕與 A70 載不進來時仍用 A37。牌用 A71、A74～A76 牌面與 A77 牌背，點數由程式用遊戲的明體寫在左上角。牌的透視用 A37 兩張牌的位置算出來，兩格共用一組，誤差最大 6.4px。桌上永遠兩格：平常左格是當前潮、右格是背面的下一張；開牌時右格翻面，停一下後滑到左格，右格補一張背面。被擋住時兩格都是背面，不會出現真牌。窄版只取 A70 中間 40% 的寬度，兩張牌都在畫面內。 |
| 翻牌順序 | 照核心 `revealed` 的順序一張一張翻。第 2 手先開鷗 1，兩張死潮鑰 1、鐘 7 各自翻，每張之後的等待跟原本相同。死潮翻的時候，「當前潮」和牌格跟著一張一張走，原本是一次跳到最後一張。翻牌的掛鉤：每翻一張發一次 `window` 事件 `ch3-flip`（第幾手、開牌或死潮、哪張牌、前一張、是否看得到），工作站另有可以 await 的 `onFlip`，目前是空的，之後要掛音效或台詞節拍可以接在這裡。 |
| 籌碼與推注 | `CHIP_CROPS` 拿掉，改用 A72、A78、A79 三種塔，不寫字，接觸陰影由程式畫。級距：300 以下一座矮塔，1,000 以下一座中塔，2,500 以下中塔加矮塔，再多是紅色高塔加中塔加矮塔。A73 只在推注時出現：從右下進來，指尖碰到最前面那座塔的近側，連籌碼一起推進去，再退出，戒指看得見。黑霧手臂拿掉。手、籌碼、牌、桌在同一個鏡頭裡，緩慢推近與推注時的輕震一起動，減少動態時不震。 |
| 西裝擋鏡頭 | 條紋改成 A80，完全不透明，「畫面被西裝擋住」留著。西裝從第 14 手開牌擋到填錯後第 15 手下單那一刻。原本只擋到等敲杯，現在跟桌上的牌一起，到第 15 手下單才拿開；牌格的行為沒改。窄版的西裝在資訊列底下。 |
| 藍廳夫人籌碼 | 漫畫上的紅圈 `ch3-chip-spin` 拿掉，推近與分步的節奏不變。沒有檢查用到這個 testid。 |
| 已驗 | `npm run check` 67 項全過，新增 ch3-art 五項：13 張檔案與兩份 manifest；透視誤差小於 8px、左格中心落在 A37 的位置；翻牌順序等於核心的開牌順序，第 2 手是鷗 1、鑰 1、鐘 7；桌上兩格在開牌、死潮、被擋住時的內容；籌碼級距，以及原始碼裡沒有舊裁切、舊條紋、紅圈，畫面沒用到 A81、A105。`tsc -b`、正式建置、`BUILD/stats_py` pytest 229。素材那筆只加檔案與 manifest，程式等於 `b46385c`；程式那筆的程式等於 HEAD。無頭 Edge 跑正式建置，1280×720 與 1920×1080 各 41 張：示範兩手（第 1 手翻牌與停定，第 2 手開牌、兩張死潮各一張、停定）；一號桌規則、第一張死潮與示範後；第 3 手押 300、2,000、5,000，每種都有手前、手進、碰到、推完、退出、開牌；第 8 手選項與開牌；第 14 手下單、擋住時開牌、等敲杯、等敲杯時重新整理、填錯、第 15 手鏡頭回來與開牌；窄版；夫人籌碼漫畫三張。牌桌的每張截圖都用程式讀出桌上兩格、鏡頭狀態與「當前潮」比對，全部一致，牌格逐張看過。截圖在 `BUILD/qa/round2_ch3_artA`。 |
| 未驗或已知 | 第 3 手以後是用接續存檔直接跳到那一手，不是從開頭打。手碰到籌碼是從錄影逐格挑出來看的，沒有寫成檢查。級距只截了三種，「1,000 以下一座中塔」沒截圖。減少動態、A70 載不進來改用 A37、序幕畫面都沒看。推注前奧斯卡說 CH3_026 那句時，手邊那疊籌碼會先消失（既有，沒動）。夫人籌碼的選項框蓋住畫上轉動的籌碼（既有版面，沒動）。英文欄位、其他比例、六章完整回歸沒驗。 |
| 待審 | 死潮時資訊列一張一張走；西裝擋到第 15 手下單；開牌時左格是前一張、右格是新牌；點數的字型、深墨色與牌面壓暗的程度；籌碼四個級距的切點；窄版取中間 40%；`ch3-flip` 事件帶的內容。 |
| 下一棒 | 製作人看截圖或試玩主賭廳，審上面幾項；Claude 對話繼續跟製作人談場一。努兒拇指（A81）與洗手間（A105）等場五、場六定稿再接。 |

<a id="producer-1215"></a>
### 製作人決定｜2026-12-15（與下方舊計畫衝突時，以本段為準）

**Claude 對話版整理，製作人逐項確認，尚未動遊戲程式。** 下方 3.0～3.2 的回報仍是事實紀錄，原定的 3.3、3.4 計畫由本段取代。

- **期限**　老師更正，最終期限是 12/24。`DESIGN_LOCK.md` 與第一輪看板寫的 12/18 不再適用。
- **全文字**　不配音，看板 T-17 取消。聲音線索一律寫成看得見的字。
- **CH2 取兩版的中間值，不再加長。** 製作人重做 CH2 的原因是第一輪太跳：提奧多突然來電，艾達沒有理由就開始測奧斯卡準不準。3.2 已補上前因（安布拉改口、奧斯卡說他在說謊、艾達自己撥 408），所以 3.0～3.2 保留現有實作，其餘照下列做。
  - **3.3 只做一場短的「回電決定」。** 插在 CH2_069 與 CH2_070 之間，新增 23 句（劇本檔 25 筆，其中一句有四個數字變體），另改口 CH2_053、054、068 三句。玩家先在判讀卡上選自己原本有幾成懷疑（10、20、30、50，乘四倍後是 31、50、63、80），再用動作決定：點擴音電話是打，把接送單收起來是不打。奧斯卡在校準全程都在線上。兩條路都接回 CH2_070，後面四章不受影響。
  - **3.4 沿用第一輪的骰子與領帶**（CH2_070～084），停播 CH2_073、074：米洛不問骰子，艾達也不解釋，放骰子只用畫面交代。校準開頭的選項 B 與 CH2_055B 因為接舊的 054，一併停用。
  - **不做**　先表態的選單、可調機率表的擴寫、通話中遞詞、女侍故事加長。
  - **字幕**　顯示時去掉每句最後的句號，問號與驚嘆號保留，劇本檔不逐句改。
  - **美術**　A97～A99 仍在設計內（藍本、抽屜、節目單都保留），交件後照常替換，不擋進度。
- **CH2 全章台詞已定稿（12/15 晚）。** 製作人把實際會播的 252 句分四段逐句批完：改字 200 句，停播 B030b、055B、073、074，新增回電決定 25 筆，另改 9 個玩家點的選項。跟著定下來的設定：
  - **那通電話是奧斯卡打過去的。** 安布拉飯店夜班禮賓改口的那一通（N001、K152、K153）由奧斯卡撥出，不是對方打來。這樣回電決定裡禮賓說「飯店不准再打電話確認」才講得通。
  - **「一週查 14 份」有來源。** 簡報第五頁新增賣方宣稱「每週名單，兩名調查人員可核對完畢」，米洛一個人一週查七個，所以是 14 份。R 題目與數字不動。誤報率改成 1% 後名單查不完，等於這個宣稱也不成立。
  - **稱呼**　奧斯卡在 CH2 一路叫「柯倫小姐」，選完領帶（CH2_081）才第一次叫「艾達」。舊稿的「分析師」不再用。
  - **用詞**　「女侍」改叫「女服務生」，牆統一叫「情報牆」，「禮賓」維持。奧斯卡和夜班禮賓下棋改成星期一人在城裡才去。
  - **畫面與選項**　十四份檔案的目標文字改成「回報處長星期五能派誰出勤」。078A 每次都播。「5 倍能不能直接用」的選項不再把答案寫在按鈕上。
- **台詞規則**　十二條，來自製作人對草稿的逐句批改。與創作指南的「值得保留的節奏」或 V2 風格文件衝突時，以這十二條為準。V2「通訊台詞 4～15 字」只適用奔跑中的無線電，不適用辦公室對話。
  1. 用最普通的詞。寫「有多準確」，不寫「該讓我多信幾成」。講統計也一樣，寫「可能差多少」，不寫「有多穩」「撐得起」。
  2. 人和東西講清楚。寫「你的朋友」「打給他」「車子」「安布拉飯店」，不寫「安布拉那位」「打吧」「車」「安布拉」。
  3. 不用「短句＋句號」開頭或收尾。不寫「不是打分數。」「是我。」「……，四倍。」說不出話的時刻可以例外，但要製作人同意。CH2 已同意的有「你別去。」「抱歉。」「……有我嗎？」「有。」「……沒了。」「他在說謊。」「你聽錯了。」
  4. 熟人之間有口氣。「早就」「實話跟你說吧」「吧」「啦」「耶」。奧斯卡對老朋友比對處長隨便。
  5. 一句只做一件事。不在台詞裡替玩家把理由講完。
  6. 先想兩個人的關係。認識 22 年的朋友不會說「你不用管」。
  7. 角色不預告道具之後的用途。不寫「這張卡我留著，今晚還會用到」。
  8. 用台灣的說法。寫「我們」「那裡」「開船」「名單」「上次」「女服務生」，不寫「咱們」「那兒」「離港」「名冊」「上回」「女侍」。
  9. 數字看情況選寫法。兩位數以上、百分比和統計數字用阿拉伯數字（10 分鐘前、22 年、93%、1000 個裡認錯 2 個、21 點 10 分），個位數的日常說法照中文（七個、三次、四年）。拿不準就問製作人。
  10. 稱呼不要每句都叫。同一場戲叫一次就夠。
  11. 台詞不念螢幕上已經有的數字和結論，按鈕也不能把答案寫出來。數字留在卡片和圖上，台詞只留人物的反應。
  12. 角色下判斷要有根據。不寫「先當作對方跟我們一樣」這種沒有來源的假設。數字要來自畫面上看得到的資料，或是有人說過的話。
- **台詞稿在哪裡**　製作人在 Claude 文件批改。CH2 的稿是[〈CH2 台詞工作稿〉](https://claude.ai/artifact/WHWtwyVd1a6tmgecru4Phq)，分成回電決定和四段台詞共五個分頁，只有製作人和 Claude 讀得到。定稿已匯出成製作人本機專案根目錄的 `CH2_dialogue_patch.json`，ChatGPT 需要時由製作人貼給它。
- **一章一個對話**　製作人每章另開一個 Claude 對話。CH3 起每章先跟製作人談定「那一刻」的玩法，她想像得出來、想玩，才寫台詞和訂圖。製作人仍希望玩法與美術盡量做到沉浸，不因期限自動縮減。
- **下一棒**
  1. **Claude Code 接手 CH2 全章。** 實作單是製作人本機專案根目錄的 `CH2_ALL_Claude.md`，附 `CH2_dialogue_patch.json`（定稿台詞）和 `CH2_apply_patch.py`（套用腳本）。三個檔案都未追蹤，不要跟遊戲一起提交。先前的 `CH2_33_Claude.md` 已作廢。**已完成（12/16），見 [CH2 全章整合回報](#ch2-all-claude)。**
  2. 製作人從頭試玩 CH2，只砍她想跳過的段落。**已試玩（12/16），結果見下方 [CH2 試玩後的決定](#producer-1216)。**
  3. CH3 開新對話。
- **候選，未拍板**　同一章同一時間只讓一個 AI 動筆，另一個只審。把第二輪分支推上 GitHub 備份（目前 29 筆提交只在製作人本機）。精簡本頁已結案的 3.0-A～3.1 紀錄。CH1 劇本裡奧斯卡還有 10 處叫「分析師」，要不要照 CH2 的稱呼規則一起換。中文改過的句子英文欄位對不上，留到全劇收尾。

> 開新對話時可以直接說：「接續《信賴區間》CH_ 的台詞。讀 GitHub main 的 AGENTS.md『製作人決定』一段和這一章的 Claude 文件，照十二條台詞規則工作。先列出這章目前實際會播的台詞給我看，不要直接改。」

<a id="producer-1216"></a>
### 製作人決定｜2026-12-16　CH2 試玩後第二輪精修

**Claude 對話版整理，製作人逐項確認。遊戲還沒動，交 Claude Code。** 實作單是製作人本機專案根目錄的 `CH2_R2_Claude.md`，圖在 `CH2_R2_art/`，兩者都未追蹤，不要跟遊戲一起提交。

- **紅隼是賣方包裝成 AI 的產品。** 賣方自稱「旅客行為辨識 AI」，不解釋怎麼判斷，簡報也不寫測過多少人。這跟 CH4 薩賓的「七個特徵，一個判斷」「它很少猶豫」、CH5 查出它只背了一個帳戶代碼一致。CH2 的簡報改成產品發表會那種圖文簡報，第 3、4 頁直接借薩賓的話。文字定稿在 Claude 文件〈CH2 台詞工作稿〉的「紅隼簡報的文字」分頁。除了 93% 和 0.2%，簡報上沒有其他數字。
- **簡報內頁五張新圖已由 GPT 生成**（第 1～4 頁各一張、第 5 頁徽章），都沒有文字，字由程式排。封面沿用 A85a。
- **台詞只改一句。** CH2_K015 賴納改叫「艾達」。
- **拿掉兩樣東西。** 檔案籠的「鑰匙對準鎖孔」（點門就開，鎖特寫與去背鑰匙不用再等）。十四份檔案裡處長伸進來的手。
- **判讀卡重新排版。** 留在三螢幕，不做機率尺。上半頁三行，每行只有說法、倍數、一句白話。下半頁到回電決定才翻出來，玩家圈自己原本的數字，鉛筆寫出勝算怎麼乘 4。
- **接送單改成手抄便條。** 沒有欄位線，路線那一行最大。參考圖有 A、B、C 三版，製作人還沒選定，先照 B 做。
- **紙本畫面的四條規則**　一張紙最多一兩條線。不用「／」當分隔。不要每行都是「左標籤、右數值」。層次靠字的大小和留白。這一輪新做或改到的畫面適用。
- **玩家的瀏覽器翻譯外掛會把畫面弄壞**（R 積木多一行中文、數字重複）。遊戲加上不翻譯的標記。
- **還沒決定**　回電時擴音電話和接送單那一塊的版面。第 1 頁要不要換成有紅線的備用圖。封面兩行字和判讀卡上的字，製作人看過但沒有逐句確認。
- **下一棒**　Claude Code 照 `CH2_R2_Claude.md` 做十件事，回報寫回本頁。之後製作人再試玩一次 CH2。**已完成（12/16），見 [CH2 試玩後第二輪精修回報](#ch2-r2-claude)。**

<a id="ch2-r2-claude"></a>
### CH2 試玩後第二輪精修回報（2026-12-16）

**Claude Code · 依 `CH2_R2_Claude.md` 十件事完成，本機提交 `e04f095`（防翻譯與 K015）、`00dc2a5`（拿掉鎖孔與處長的手）、`4bdaad4`（檔案桌）、`96adfab`（簡報）、`43ff961`（接送單）、`c35414c`（判讀卡）、`727f178`（小問題與 R2 檢查）、`b46385c`（截圖），接在 `fa22b81` 之後，HEAD `b46385c`，未推遊戲。** `CH2_R2_Claude.md`、`CH2_R2_art/` 與上一批的四個實作檔仍未追蹤，沒有提交。`ROUND2_CH3_CH6_DIAGNOSIS.md` 不是本批的檔，沒動。

| 項目 | 目前狀態 |
| --- | --- |
| 防翻譯與台詞 | `index.html` 的 `<html>` 與 `#root` 加 `translate="no"` 和 `notranslate`，另加 `<meta name="google" content="notranslate">`。CH2_K015 改成「艾達，如果妳是星期天那幾位客人，妳會買紅隼嗎？」，兩份劇本一致。其他台詞一字未動。`CH2_apply_patch.py --check` 會把 K015 報成跟舊定稿不同，這是預期的。 |
| 拿掉的兩樣 | 檔案籠：拿到鑰匙後點籠門就開，鎖特寫、鎖孔與轉鑰匙那一步拿掉，相關樣式一起刪。R2 之前停在鎖孔或已轉過鑰匙的存檔，讀進來回到「拿著鑰匙、籠門關著」。十四份檔案：處長的手拿掉，K111 前那一疊、K142 前簡報改成紙自己掀起一角再落下（0.55 秒，減少動態時不動）。 |
| 檔案桌 | 對照時，檔案照片旁出現同大小的淡色空位（四個相角），米洛那張核對照改停在左頁外、艾達手邊，「拖過去對照」貼在照片上方跟著走。點檔案照片、點空位、拖到左頁或空位 170 內都算對照完成。選項清單（簡報桌、情報牆、檔案桌共用）改成實的深底 `rgba(8,13,18,.9)`，四邊用陰影退開，不畫框；選項出現時兩疊的數字標籤收掉，選完回來。右頁改成小字在上、內容在下，只留編號底下一條雙線，720p 與 1080p 都落在紙面內，「安布拉大飯店　前禮賓主任」不折行；文字整塊下移 12px，讓開迴紋針。 |
| 紅隼簡報 | 字照定稿表一字不差：封面「旅客行為辨識 AI」「只看差旅紀錄，就能認出情報員」，第 1～4 頁標題、內文與五張新圖（A100～A103 插圖、A104 徽章），第 2 頁三條線起點的小字「入境紀錄」「飯店訂房」「付款紀錄」，第 5 頁大標「港區試行成績」、兩個圓環 93% 與 0.2%、賣方宣稱、徽章旁「經嚴格驗證」，頁尾「僅供受邀買家閱覽」與頁碼。圖已複製進 `public/assets/ch2desk/` 並登錄 ASSET_MANIFEST（共 90）與 media_manifest；`p1_arrivals_b_redlines` 沒用。字由一個共用元件 `KestrelDeck` 排印，簡報桌（含翻頁與封面）、十四份檔案的第五頁近讀、初判時拿起來看、工作站左螢幕四處都用它，舊的排印與樣式刪掉。加試時的鉛筆「試 1%」移到「一般旅客誤報率」底下。 |
| 接送單 | 照 B 版做成手抄便條，沒有欄位線：飯店、日期、時間、路線（最大，鉛筆圈起來，「九號碼頭」紅字）、「房號」與空白的房號、米洛簽名。時間改成「17:30」不留空格。手寫字型用 Iansui（ButTaiwan，OFL-1.1），只取用到的 142 字做成 39 KB 子集，授權檔跟著字型放在 `src/chapters/ch2/fonts/`。簡報桌三張抄件（安布拉那張的日期、時間、接客、九號碼頭、房號照樣可以點，存檔的 fields、solved 不變，滑過用淡金底色加深，不畫框）、情報牆小張與放大、3.2 牆前原單與手上那張、回電時中間那張，全部換成同一個元件。3.2 的兩處實作單沒列，我照「全部一起換」一起改了，請審。鉛筆字（「夜班改口　車不用去？」等）沿用原句，改用手寫字型。 |
| 判讀卡 | 上半頁：標題、副標、三行（說法、倍數、一句白話），由 `sp2().calibration` 算，倍數取一位、整數不帶小數點，「他在說謊」那行最大最重，三行之間沒有線；720p 說法 21～25px、倍數 29～38px；字級跟著視窗高度放大，720p 維持這個大小，1080p 填滿左欄。小標籤、95% 區間、右上角說明、底下說明、章、× 都拿掉。R5 前不顯示倍數照舊。下半頁：C002b 播完往下翻出來（0.5 秒，減少動態時直接出現），鉛筆字「夜班禮賓在說謊嗎」「我原本覺得」，後面 10%、20%、30%、50% 可以圈，滑過或方向鍵先預覽三行，點下去或 Enter 才算數；選定後寫出勝算（例 20%：「勝算 1 比 4，乘 4，變成 4 比 4」「現在 50%」「保守算 25%」），「他在說謊」那行有一道鉛筆線連下來。原本卡片底部的刻度、問句與鉛筆數字拿掉。存檔時機不變，重整回到同一拍時下半頁是翻開的、已選的數字圈著。 |
| 小問題 | 1. 回電中途重整，中欄 R4～R6 的標準解靜默重跑一次，森林圖回來（不寫進匯出腳本）。2. CH2～CH5 結算卡的引言改走 `subtitleText`，句尾句號拿掉。3. 通話中目標維持「安布拉飯店的接送單：要不要請奧斯卡打回去」。4. 格點圖與說明改用玩家選的數字（10% 約 308 次、20% 約 500 次、30% 約 632 次、50% 約 800 次），還沒選照舊三成。 |
| 已驗 | `npm run check` 62 項全過（新增 ch2-r2 九項：簡報字等於定稿表、簡報沒有「／」且只有 93% 與 0.2% 兩個數字、四個畫面都用共用元件且沒有舊字、K015、判讀卡三行、四種選擇的算式且「現在」與 C003 四個變體相同、格點圖跟著事前、手寫的字全在字型子集裡、`index.html` 的防翻譯；ch2-n32 加舊存檔一項，路徑裡拿掉轉鑰匙），`tsc -b`、正式建置（字型以相對路徑打包）、`BUILD/stats_py` pytest 229。這次八筆提交每一筆都在乾淨工作樹各自做過型別檢查。無頭 Edge：簡報從封面翻到第五頁（簡報桌、拿近、十四份檔案第五頁近讀、工作站左螢幕加試）；安布拉抄件逐欄點日期、時間、接客、房號到想通（這一步抓到並修好一個問題：日期、時間、房號三格原本點不到，只有路線那一行點得到，已併進接送單那筆提交）；情報牆小張與放大；檔案桌點空位、拖到左頁都完成對照，選項出現時兩疊的數字收掉；從檔案室接續 R2 之前停在鎖孔和已轉過鑰匙的兩種存檔，前者回到拿著鑰匙，點籠門一次直接到第三格，後者在第三格；判讀卡翻開、滑過 30% 預覽、四個數字各選一次，勝算句與 31／13、50／25、63／37、80／57 都對；選 50% 後從檔案室接續，下半頁翻開、50% 圈著、連線在、森林圖在、千次網格是「事前五成⋯約 800 次」；打電話途中接續，森林圖在，目標維持回電那一拍；CH2 結算卡的引言沒有句號。 截圖 `BUILD/qa/round2_ch2_r2`（720p、1080p 各 19 張：封面與第 1～5 頁拿近、安布拉抄件滑過欄位、情報牆小張與放大、3.2 牆前原單、檔案桌空位與選項、十四份檔案第五頁近讀、工作站左螢幕加試、判讀卡翻開前、翻開並預覽 30%、選定 20%、回電時的接送單與通話中）。 |
| 未驗或已知 | 簡報桌這一輪沒走到會出選項的那一拍，共用的選項樣式只在情報牆和檔案桌看過。3.2 艾達手上那張接送單沒截圖。紙掀一角與下半頁翻開在減少動態時的樣子沒看。新加的檢查只驗字與算式，欄位點不點得到靠無頭瀏覽器，沒有寫成檢查。結算卡判讀卡那格的「他在說謊。」帶句號、R 腳本那行有「／」，是既有內容，不在這一輪改的畫面裡，沒動。 回電時電話和接送單那一塊的版面照實作單沒動。校準的 R 題沒有純鍵盤路線、結算卡日期「十一月二十日」與接送單「11 月 22 日」兩件事都是既有的，沒動。CH2 結算卡引言下方署名前的破折號是既有的，沒動。英文欄位、其他比例、六章完整回歸沒驗。 |
| 待審 | 我補的字：檔案桌提示「拖過去對照」的新位置與空位的讀屏說明「檔案照片旁的空位：把核對照放在這裡對照」；格點圖說明的一成、兩成、五成三種寫法（「事前兩成，他說『他在說謊』之後：每 1,000 次約 500 次是真的」）。實作單給的、製作人沒逐句確認的：簡報封面兩行；判讀卡上下半頁全部的字。手寫字型用 Iansui。接送單照 B 版做，3.2 的兩處也換了。 |
| 下一棒 | 製作人再試玩一次 CH2，選定接送單版本、確認封面兩行與判讀卡的字；CH3 開新對話。 |

<a id="ch2-all-claude"></a>
### CH2 全章整合回報（2026-12-16）

**Claude Code · 依 `CH2_ALL_Claude.md` 八件事完成，本機提交 `716233f`（台詞與引用台詞的選項）、`e983ea4`（停播與小改）、`febe34d`（回電決定）、`1bdbbe7`（結算卡與字幕）、`fa22b81`（截圖），接在 3.2 的 `8031407` 之後，HEAD `fa22b81`，未推遊戲。** `CH2_ALL_Claude.md`、`CH2_dialogue_patch.json`、`CH2_apply_patch.py`、`CH2_33_Claude.md` 仍未追蹤，沒有提交。根目錄另有 `ROUND2_CH3_CH6_DIAGNOSIS.md`，不是本批的檔，沒動。

| 項目 | 目前狀態 |
| --- | --- |
| 台詞 | 用 `CH2_apply_patch.py` 套定稿，一字未改，`--check` 回報 200 句改字與 25 筆新增都是定稿、兩份劇本一致（各 404 句）。新講者 CONCIERGE 顯示「夜班禮賓」。voice_cast.OSCAR.direction 改成 CH2 一路叫「柯倫小姐」，CH2_081 之後才叫艾達。程式和檢查裡寫死的舊句全部換新，檢查沒有刪也沒有放寬，另加 B036、071、B039e 的連戲檢查。九個選項改字。 |
| 回電決定 | CH2_069 之後、20:35 之前。C001～C002b 後判讀卡下出現「妳原本有幾成懷疑他？」和 10／20／30／50 四個鉛筆刻度。選完播對應的 C003，卡上鉛筆寫原本與更新後的數字和保守估計（31／13、50／25、63／37、80／57，取自 sp2_truth 的 lr 4.0 與下限 1.3432）。C005 後接送單和擴音電話一起出現，沒有選單，滑過電話出「請他打」、滑過單子出「收起來」，方向鍵加 Enter 也能選。打：C006～C019，C018 之後單子上鉛筆寫「車子照常出發。有人不准飯店確認。」。不打：C020～C023，單子收到一旁，畫一個問號。兩條路都接 CH2_070。選完刻度、選完打不打各存一次，重整回到同一拍，不會再問一次。 |
| 停播與小改 | B030b、055B、073、074 不播，舊存檔選過 B 照常讀進 CH2_053。簡報第五頁加第三行，桌上、近讀、工作站左螢幕三處都有。十四份檔案目標文字改「回報處長星期五能派誰出勤」。078A 每次都播。K152 改撥號音。 |
| 「來電」 | 只有一處會出現在畫面上：3.2 接送單邊的鉛筆「夜班來電　車不用去？」，改成「夜班改口　車不用去？」。實作單舉例是「安布拉飯店改口」，單子邊上放不下，所以縮短，請審。HarbourBoard 只有註解裡有，已改。 |
| 結算卡與字幕 | 第三格改成玩家自己的紀錄，例如「原本 10% → 31%　把單子收起來了」，沒有回電紀錄的舊存檔仍顯示 30% → 63.2%。字幕共用一個函式去掉句尾句號、「。〕」變「〕」，問號和句中句號保留，用在通話字幕、工作站最後一句、最近收發和完整紀錄，六章一起生效。 |
| 順手修 | 工作站左螢幕的第五頁從 3.1-A 起就被共用樣式往下推，只看得到上半張，第三行看不到。改回置中。加試時的鉛筆「試 1%」原本會壓在新的第三行上，移到「一般旅客誤報率」和 0.2% 之間。 |
| 已驗 | `npm run check` 52 項（新增 ch2-c33 八項：句子與順序、卡上數字對 sp2_truth、讀檔、結算格、停播、選項、奧斯卡在 081 前不叫艾達或分析師、字幕），`tsc -b`、正式建置、`BUILD/stats_py` pytest 229。無頭 Edge：四個刻度的數字與 C003 變體都對；選完刻度後、等打不打時、打電話途中各重整一次；兩條路的單子；骰子漫畫前後沒有字幕；三種領帶；結算卡三種組合；3.2 舊存檔；牆前 B030→B030a→B031→B033；接送單問完四題與只問 cost；十四份檔案示範週走完（三種裁定、配對、委託米洛、處長的七個人、第五頁問處長）與第 1 週加試 1%（34 標記、查 14、找到 3／7，加試選項不再出現）；CH1 與 CH3 字幕抽看。截圖 `BUILD/qa/round2_batch3_3`（720p、1080p 各 8 張：第五頁桌上與左螢幕、刻度、選完 20%、選打不打、打完、收起來、結算卡）。 |
| 未驗或已知 | 只驗了最後一筆提交，中間幾筆沒有各自建置。校準裡的 R 題（共用的 R 終端）沒有純鍵盤路線，Tab 留給提奧多的便條，R 題用滑鼠解；要改得動共用元件。回電中途重整後，中間欄 R6 的森林圖不見（實驗台的圖沒有存）。房間入口走到牆前這段只用跳狀態驗。720p 桌面的選項清單蓋到右邊「一般旅客」那疊的字（既有，沒動）。結算卡截圖的「R 腳本：0 段」是跳狀態造成的。配音（已取消）、英文欄位、其他比例、六章完整回歸沒驗。 |
| 待審 | 我補的佔位文字：回電時中間欄的目標「判讀卡：原本有幾成懷疑夜班禮賓」「安布拉飯店的接送單：要不要請奧斯卡打回去」；接送單鉛筆「夜班改口」；「試 1%」的新位置。滑過時的「請他打」「收起來」照實作單。 |
| 下一棒 | 製作人從頭試玩 CH2，只砍想跳過的段落；CH3 開新對話。 |

<a id="ch2-32"></a>
### CH2 3.2《兩個座位》｜2026-12-15 · ChatGPT 創作交接，尚未接入

- **並行**　以本機 `round2/batch1-tideline-replay` 的 `2d9b38d` 開包。交付前已見 3.0-E.1 本機 `a9b444b`、QA `ba1b241`，3.1-A 仍有未提交變更。各自回報為準。3.2 未寫入遊戲。Studio 讀工作區 `CH2_32_Studio.zip`，Claude Code 讀 `CH2_32_Claude.zip` 或 `work/b32/Claude/CLAUDE_START.md`。先做獨立檔，共用檔交出後依最新版本接線。
- **試演**　K158 後沿用原單，只有安布拉來電聲稱車不用去。追問前讓人知道週一棋局與二十二年交情。親撥 408。信沒拆，抽屜卡住，這時才聽見「先往上抬」。打開後才問有沒有考上。節目單留兩個座位，無人解說。A97 藍本空白跨頁、A98 A25 去匙、A99 四件透明配件均待製作。讀本允許直接找米洛、先翻核對頁或打給奧斯卡。表態及回電決策留 3.3，鞋與領帶回聲須查實際聽過哪句。
- **已驗／待驗**　中文試演 N001～050。獨立 TS 嚴格檢查與 784 條路徑通過，快線含聲音共 28 拍。隔離副本試併兩份劇本一致。第 6 筆白楊修為音樂學院的信，緊張核對涉案，保留 FALSE。副本重生資料僅 verify_by 改變，三份 CSV 位元一致。Base R 核 40 筆。沒有月日欄，不沿用試擬日期或新增案件。原始遊戲仍待同步。正式存讀、兩尺寸、R 匯出、新圖合成與真人手感未驗。

<a id="ch2-32-claude"></a>
### 3.2《兩個座位》整合回報（2026-12-15）

**Claude Code · 依 CH2_32_Claude.zip 接進正式遊戲並自測，本機提交 `e4382c9`（遊戲）、`8031407`（截圖），接在 3.1-A 的 `77c7ef1` 之後，HEAD `8031407`，未推遊戲。** 在獨立工作樹從 `ba1b241` 開工，交出前移到 `77c7ef1` 上，Files31 依 3.1-A 版重新接線。主工作樹只剩本機設定 `.claude/launch.json`。

| 項目 | 目前狀態 |
| --- | --- |
| 接法 | n32 的 step32／permit32 驅動整段，每個事件與每次 ack 後存檔，只播 pending[0]，重整回到同一句與同一鏡頭。K158「先別收」後直接進 CH2_HUB_NOTEBOOK，開發黑幕已拿掉。舊存檔聽過 keep 直接從 N001 開始，沒聽過照 3.1 走。辦公室筆記本段改由 Seats32 接手，原醫院電話、抽屜、檔案籠舊流程移除。N001～N050 併入兩份劇本（379 句，兩份一致）。sp2_model 第 6 筆 verify_by 改「音樂學院的信。還沒拆。」，sp2_truth 同步。藍本兩跨頁各 20 筆，墨水原話加鉛筆事後。第 3 頁另摺，攤開見 15、10／3、17 與「在場，事後查得到。」校準橋：沒問鞋就在校準右欄出「接回奧斯卡」，CH2_078A 依 foldSeen32。 |
| 美術代用 | A97～A99 未交、未登錄。電話用 A17 聽筒，提奧多不畫肖像。抽屜用 A25，拿走鑰匙後以同圖乾淨木紋遮補。節目單與未寄信封用 A87 摺紙，信封只露一角。鎖用 A26 左側門框鉸鏈片放大裁切，鑰匙取自 A25。抽屜正中與右側迴紋針留給 3.4。第 3 頁上半目前空白，等 A97。 |
| 鍵盤 | 房間選項出現即取焦點，上下鍵換、Enter 或空白鍵說出口、Esc 回到走路。節目單、稅單、近讀開啟時取焦點。焦點停在按鈕上時空白鍵照樣推字幕。 |
| 已驗 | `tsc -b`、`npm run check` 44 項（含 n32 七項）、正式建置、`BUILD/stats_py` pytest 229、check32 `--live`（784 路徑、50964 次存讀、50 句、40 筆、第 6 筆）。匯出 sp2_session.R 以 Base R 4.3.1 跑完。無頭 Edge：滑鼠全程到校準。鍵盤依包內第二條路線走完（交情、另兩家、道歉、回電、米洛、撥號、先翻節目單、報修、綠再藍、留話、先看折角、鞋、翻回去、請米洛整理）。在 N014、N026、抽屜卡住、取鑰匙後、攤開後、交接後各重整一次，都回原句原鏡頭。抽屜把手連點六下只算一次，近讀中 Esc、翻頁途中重整、兩種舊存檔、沒問鞋時的接回與 CH2_053 都看過。截圖 `BUILD/qa/round2_batch3_2`（720p、1080p 各 9 張）。 |
| 未驗或阻斷 | 取鑰匙後再看抽屜只開讀物、取鑰匙後重開節目單未定向驗。辦公室走位沿用 CH1 的 Office25D 走道，鍵盤下樓只能走中段窄道（既有，未動）。校準頁首「十一月二十日」與便條 11 月 22 日不一致（既有，未動）。配音、英文字幕、真人手感、其他比例、六章回歸未驗。 |
| 待審 | 我補的選項與動詞是佔位：「聽筒先別放」「再問他一句」「往上抬」「攤開」「問奧斯卡」「請米洛整理」等，請 ChatGPT 審定。 |
| 下一棒 | ChatGPT 驗收 3.2 並審佔位文字；Studio 交 A97～A99、鎖特寫、去背鑰匙、摺起的節目單後由 Claude 登錄替換；3.3 接表態與回電決策。 |

**2026-12-15 · 製作人授權 Claude Code 收完本輪提交，接著直接開工 [Batch 3.0-E.1](#ch2-30e)，不用再等製作人確認。** ChatGPT 已核實本機 `round2/batch1-tideline-replay` 完成本輪四筆提交。3.0-E 程式 `54d9088`、QA `a5b2435`，3.1 程式 `605e3d5`、QA `2d9b38d`。兩份劇本已提交且內容一致，核對時工作樹乾淨。**E.1 已由 Claude Code 完成並本機提交 `a9b444b`（程式）、`ba1b241`（QA），HEAD `ba1b241`，未推遊戲，見[E.1 回報](#ch2-30e1-claude)。** 3.1 另在做 3.1-A 精修，工作樹裡未提交的是它的檔案。

1. **3.0 工作階段現在接手 E.1。** 共用劇本已由 3.1 提交。先核對 HEAD 與新增變更，僅處理本批，保留並行工作。下方連戲、快線、讀檔、講者小肖像、牆上提問與手動查看價目表、檔案室簡介一輪完成。3.1 保留獨立驗收，勿重做其他玩法或原畫。
2. **交付。** 核兩份劇本、check、型別與建置，正式版定向驗下方分支。附 720p／1080p 肖像、提問、放大價目表代表圖，列出未驗項。本輪與 E.1 分開本機提交，不推遊戲。回報各階段 SHA、工作樹與測試結果。更新 main 僅限本頁，寫入前重讀最新版，保留另一階段進度，勿沿用過期草稿覆蓋。

<a id="ch2-31a"></a>
### 3.1-A《十四份檔案》精修回報（2026-12-15）

**Claude Code · 依 CH2_31A_Claude.md 修訂單完成，本機提交 `debc47f`（台詞）、`44c28d4`（演出與 A94～A96b）、`48a4628`（結算卡）、`302ca40`（截圖），接在 E.1 的 `a9b444b`、`ba1b241` 之後，HEAD `302ca40`，未推遊戲。** 3.2 若從 `2d9b38d` 開包，接線前請先併這四筆。

| 項目 | 目前狀態 |
| --- | --- |
| 台詞 | 52 句 K 句改寫，兩份劇本與 SAID 同步，選項只說一次。60 句停播保留行號，drain 跳過不進字幕與紀錄，整段停播仍出隊並記 heard。未動 B 句與 K005a。 |
| 演出 | 時鐘只往前（19:20、19:55、20:00），目標改「八點前回報星期五能派誰出勤」。平均算完即攤推演紙「共 3,500 人，含己方 7 人」。第一份往來只寫每月兩趟，第二份隱藏往來欄，配對後才亮章再播 K088。第十三份 K092 前停 0.7 秒、選項上方只標「奧斯卡・電話」、K095 前 1.4 秒，未留 holdAuto。賴納翻完那疊才問 K111，翻完簡報才說「沒寫」。回報第四項改「翻到第五頁，問處長測過多少人」。 |
| 美術 | A94 展卷、A95 套 A93 相紙、A96 四欄五列，A96b 01～07 換第 05、10、12、13、14、17、19 格，08 備用，畫面上逐格裁，核對照複用同格。原檔位元組不改，已登錄 ASSET_MANIFEST。 |
| 結算卡 | 取最後完成週：0.2%＋同週 1%，沒加試用該週首次盲查。第 2 週加試報 5／7 與 2／7（16 查 14、45 查 14），第 4 週報 12。刪信賴區間那句，第三格「30% → 63.2%」，重玩鈕改「重玩本章」。 |
| 已驗 | check 36 項、tsc、build、pytest 229；中間兩筆提交各自 tsc 與 check 通過。無頭 Edge：第二份配對前後、委託與親翻、三答與重載、第 1 週加試、第 2 週才加試、處長等建議時點紙尾、第 4 週 12 份、撤回與問處長回牆。匯出 sp2_session.R 以 Base R `warn=2` 跑完。截圖 `BUILD/qa/round2_batch3_1A`（720p、1080p）。 |
| 未驗 | 場景沒有配樂可收，只留雨聲。真人手感、其他比例、六章回歸未驗。Ch2Office 入座目標仍寫「二十分鐘」（3.0 檔案，未動）。 |
| 下一棒 | ChatGPT 抽查 3.1-A；製作人試玩。 |

<a id="ch2-31"></a>
### 3.1《十四份檔案》整合回報（2026-12-15）

**2026-12-15 · Claude Code · CH2 3.1《十四份檔案》已接進正式遊戲並自測，本機提交 `605e3d5`（遊戲）、`2d9b38d`（截圖），接在 3.0-E 的 `54d9088`、`a5b2435` 之後，HEAD `2d9b38d`，未推遊戲。** 兩份 ch2_script.json 已交出（含 3.0-E B 句），E.1 可接著改劇本與交界。下一棒由 ChatGPT 對 3.1 獨立驗收，Studio 交 A94～A96 後由 Claude 登錄替換。

| 項目 | 目前狀態 |
| --- | --- |
| 版本 | 本機 `round2/batch1-tideline-replay`。`54d9088` 3.0-E（另一工作階段），`605e3d5` 3.1 遊戲，`2d9b38d` QA 截圖。兩份 ch2_script.json 同時含 3.0-E 的 B 句與 3.1 的 K001～K158（共 328 句，一字不差）。 |
| 接法 | 新局 B040 後不掛斷，牆邊直接接 K001；初判時可翻第五頁（按鈕在選項框左側）。舊存檔 desk 已 done 但沒有初判：辦公室原地補問；已坐在工作站：原地補問且不播離牆句。米洛三明治、處長算人數各一次，不擋椅子。工作站三屏：左第五頁、中 R、右十二週或局內推演，擴音常駐。R 四題 size／blind／mark／take 三種難度同一套輸入，答錯保留可改的程式、不推劇情；每題用真實 Interp 結果對 expected31 逐列、順序核對，再換旅客、換抽數、打亂列重驗，拒絕固定答案與只填加總。檔案桌照 1280×720 版位；可親手拖照片對照或交給米洛，委託遇到奧斯卡停在合卷。三路回報、加試 1%、換週、doubtLater、紙尾對照都接上，收尾翻回第五頁才播 probe，只有 view.copy 才播 copy，回 A92 牆點原單播 keep，停在「先別收」，黑幕開發鈕接 CH2_HUB_NOTEBOOK。結算重建每次盲抽程式（replay31），接回 calib 環境與 sp2_session.R；結算卡前兩格改放 3.1 實查結果。 |
| 已驗 | `npm run check` 33 項（含 9 項 k31）、`tsc -b`、正式建置、`BUILD/stats_py` pytest 229 項皆通過。交接包 verify31（rmini 36 週 × 2，Base R 4 週 × 2）與 checkFolders（864 路徑、19404 檢查）對正式檔通過。瀏覽器下載的 sp2_session.R 以 `options(warn = 2)` 在 Base R 4.3.1 跑完（127 個 stopifnot，第二週 16／14／5）。無頭 Edge 實際操作：CH1 結算接第二章（旗標帶入、舊進度清除）、檔案室直入、牆上三種初判、舊 done 存檔、坐著的舊存檔、積木／挖空／自由三種 R（含錯答、等價寫法、改寫後重送）、親手拖對照與委託、檔案桌 250 次混合連按（第二週仍 16／14／5）、奧斯卡待答中重整、紙尾對照中重整、「問處長」直接收尾、加試 → 換週 → 撤回、換週後 doubtLater、紙尾即時點擊、安布拉原單、黑幕接筆記本與校準到結算。示範數字：第一週 0.2% 標 14 查 14 中 7、第 13 份見舊照；1% 標 34 查 14 中 3、以下 20 行未查；第二週 16／14／5；第四週 12／12／7（邏輯檢查）。截圖 35 張在 `BUILD/qa/round2_batch3_1`（1280×720 三十一張、1920×1080 四張）。 |
| 自測中修正 | 盲查原本也拿「不到十四份」重驗，會擋掉 `queue[1:14]`；盲查佇列永遠是整週，已只留在 take。收尾「翻到第五頁」「等他回來」兩個動詞在檔案桌收工後被鎖住看不到，已改成只看有沒有人在說話。近讀第五頁開著時錯過自動等待，收起後要能自己接回，已改成每 4.5 秒再看一次。初判時的第五頁按鈕原本被選項框蓋住。處長等建議時點紙尾，原本台詞播在未收起的選項底下推不動，已改成先收起選項、播完再問。閒置的手指會露出畫面底緣、「看燈下」壓到電話，已移開。米洛按鈕焦點吃掉空白鍵由 3.0-E 端修在 OfficeNpc。 |
| 未驗或阻斷 | A94 展卷、A95 舊照、A96 旅客照未交，舊照與旅客照用佔位，ASSET_MANIFEST 未登錄。筆記本段的辦公室走動未重走（直接跳到校準）。無配音，英文字幕空白。重抽次數不設上限，重抽一百多次時匯出腳本約 2 MB（每次盲抽都重建）。旅客職業以雜湊取自清單，同一疊偶有兩份同職業。辦公室畫面沒有第五頁按鈕（只在牆上與工作站）。檔案室第二章簡介仍寫 t.test 與 qt，已不對應 3.1 的 R 題。真人手感、其他尺寸、全六章回歸未驗。 |
| 下一棒 | ChatGPT 獨立驗收 3.1 並審 K 句與結算卡兩格文字；製作人試玩；Studio 交 A94～A96 後 Claude 登錄替換。 |

**3.1《十四份檔案》開工包紀錄**

- **交付**　製作人工作區 `CH2_31_Studio.zip` 內有八張參考與 A94 展卷、A95 奧斯卡人事照、A96 旅客照需求。編號供本批製作用，尚未登錄。`CH2_31_Claude.zip` 內有 CLAUDE_START.md、ch2_31.json（158 句、57 組觸發，中文試演）、兩個 TS 模組與兩支檢查。未解壓可直接讀工作區 `work/b31_release/`。製作稿保留試讀分支，補接句不增正式設定。
- **接場**　以 3.0-D 的 B040 登船承接，停用舊 B041 與掛斷。若 3.0-E 改離牆台詞，按位置對齊，笑話只播一次。盲查與紅隼用同週旅客。取滿可查人選後才調示範週紙夾順序。委託遇到奧斯卡停在合卷，親揭後才問「……有我嗎？」。沒查到就留相背。末尾取回既有安布拉原單，停在「先別收」。
- **已驗**　交接包對本機 rmini 跑 36 週 × 2 種率，前四週與 Base R 一致。翻卷純邏輯 864 條路徑含狀態序列化，TS 嚴格檢查通過。示範週 0.2% 標 14 查 14 中 7，第 13 份見舊照。改 1% 標 34 查 14 中 3，奧斯卡排第 27。米洛只答「我查的這十四份裡，沒有你。」第二週 0.2% 標 16 查 14 中 5。
- **下一棒**　Studio 出圖，Claude Code 依包內指示用既有素材並行接入。尚未驗正式 UI、存檔、三種 R 模式、遊戲匯出與兩尺寸合成。集中回報後由製作人試玩，ChatGPT 獨立抽查。

<a id="ch2-30e1-claude"></a>
### 3.0-E.1 · Claude Code 回報（2026-12-15，本機）

**依下方 E.1 指令一輪做完，A84～A93 原畫、共用字幕、雙路讀單、整疊一釘與 B040 → K001 都保留。** 本機 `round2/batch1-tideline-replay`，`a9b444b` 程式、`ba1b241` 截圖 `BUILD/qa/round2_batch3_0E1`（11 張），未推送。3.1 同時在改 K 句與 A94～A96，提交時只放 E.1 的段落，它的檔案沒動。

| 項目 | 狀態 |
| --- | --- |
| 連戲 | B036「星期天晚上九點，船長晚宴。只收邀請卡。」，B019 保留六點半。B039e「我得先贏進藍廳，跟能帶我去的人坐上同一桌。」，B039d 不變。CH2_071 與工作站任務卡改「進藍廳，設法拿到週日船長晚宴的邀請卡」。新增 CH2_K005a（K005 去掉「又」），沒聽過 B013 的路線播 `hotelDry`，存檔鍵仍是 hotel。兩份劇本同步，共 329 句。CH3 牌局、CH3_002 未動。 |
| 快線 | 拿船照或價目表接通：B008，價目表段，B009、B009a，B016，B015a，B017。不播 B010a，也不播 B013。 |
| 讀檔 | 車錢、誰知道兩題答完才記問過，回答中重整還能再問；答完重整就不再出現。晚宴照舊選了就記，重整重播 B036。新增 `priceRead`，舊檔聽過邀請卡或已回座位即算讀過。 |
| 講者小肖像 | 只在 2304 室簡報桌與情報牆的 DeskHud 開（`portrait`），3.1 檔案桌的 DeskHud 沒開。艾達、米洛、賴納用辦公室半身像裁頭肩，奧斯卡用通話頭像 `portrait_oscar_calm`（不用 A95）。720p 高 96px、1080p 144px，無框，四邊暗下去，字幕中心不動，不擋點擊。同人續句不閃；LINE、選項、沒台詞時收起。 |
| 情報牆 | 提問改成字幕同系明體、淡暗部、細分隔、琥珀選中，沒有方框（3.1 用的同一個選項框也跟著換）。B036 後釘晚宴便箋，價目表釘到旁邊；沒問的旁問留著，不強迫問完。點價目表（或方向鍵加 Enter、旁問問完後按 Space）拿近，讀清「本週日於私人場合說明。」後播 B039，念完自動放回，接 B039a～B040 → K001，不掛斷、不重播。停 7 秒價目表會輕亮，旁問問完後顯示「把價目表拿近看」。 |
| 檔案室 | 第二章簡介改為「一份《紅隼》簡報，還有一張價目表。」，不再說沒有價格。 |
| 測試 | `npm run check` 34 項全過（新增 E.1 連戲檢查一項；ch2-k31 台詞數改成去重後 159），`tsc -b`、正式建置通過，兩份劇本一致。3.1 的 Files31 改到一半時型別不過，所以另開「HEAD 加 E.1」的工作樹建置驗證，提交內容與驗證版本相同。無頭 Edge 實際操作：拿船照接通的快線、空手接通（有蒸氣聲，K005 有「又」）、問車錢時回答中重整與答完重整、先問晚宴、晚宴後旁問仍可問、拿近前重整、拿近後重整（從 B039 接）、方向鍵加 Enter 與 Space 拿近、3.0-D 舊存檔、B040 → K001 不掛斷、肖像在 720p／1080p 的尺寸與點擊穿透、檔案室簡介。 |
| 未驗 | Firefox 與其他尺寸本輪沒重跑。真人手感、真的全螢幕、全六章回歸。3.1 檔案桌的選項框換樣式後，第五頁按鈕的位置沒驗。舊的 CH2_017（停用，不播）仍寫「邀請卡只發給藍廳賭桌上的贏家」，未改。 |

<a id="ch2-30e"></a>
### 3.0-E.1 精修指令與 3.0-E 定向複驗（2026-12-15）

**操作通過，跨章連戲待修。** 對的是本機 `7b819ec` 上尚未提交的 3.0-E／3.1 合作版本。Claude 的舊草稿若與本頁衝突，請保留這段結論，再補實際提交。原畫 A84～A93、共用字幕、雙路讀單、整疊一釘、B040 → K001 保留。3.1 可並行。

- **獨立複驗**　33 項邏輯檢查全過，兩份劇本與 dist 雜湊相同。Firefox 無頭 1280×765 從檔案室載入隔離存檔，以 DOM 點擊、座標命中與模擬按鍵抽查。空手、持船照接通，房號／送往都接到 B029。點碼頭字、長堤、船照或題字都出三線，先錯點機場再改點船照也通過。可放大抄件。直接問晚宴和先問車錢都接到 K001。未獨驗真全螢幕、真人手感、其餘尺寸操作及完整跨章存讀。
- **連戲修訂，優先於原返工單**　試讀稿和 `CH2_30E_Claude.md` 的 B036 誤用了熟客平日吃飯時間。保留 B019 的六點半。B036 奧斯卡「星期天晚上九點，船長晚宴。只收邀請卡。」依 CH3_079、DOC-13、CH6 Act6B。B039d 手氣保留。B039e 改為「我得先贏進藍廳，跟能帶我去的人坐上同一桌。」CH3_058 他想輸給買家，贏牌不能寫成唯一取卡資格。CH2_071 及 Ch2Workstation 任務卡同步改為「進藍廳，設法拿到週日船長晚宴的邀請卡」。CH3 整合時一併收掉 CH3_002 的排他說法。兩份劇本與 ch2-desk 檢查同步，勿改 CH3 牌局或提前透露船東安排。
- **局部修正**　船照／價目表快線 B016 前若尚未知船東，先接 B009、B009a，後面免播 B010a，保留 B015a 接 B017。未播 B013 的路線到 K005 去掉「又」。實測 B037 回答顯示中重載，車錢已記作問過，答案消失也不能重問。B037／038 在答完再記完成，或存待答項。驗回答中與答完後各重載一次，保留 B036 的續接。
- **講者小肖像**　只在 CH2 簡報桌和情報牆共用 DeskHud 啟用。字幕左側固定一位當下講者，沿用艾達、米洛、賴納半身像與當代奧斯卡電話肖像。720p 先試高 96px，無框暗邊，保留姓名與「電話」。不擋紙張、點擊或改字幕中心。同人續句不閃，LINE、選項與無台詞時隱去。先驗 B039a～K001。3.1 翻卷另驗，A95 舊照不作通話肖像。
- **情報牆與檔案室**　提問用字幕同系字體、淡暗部、細分隔與琥珀選中，去厚重矩形框。B036 後釘晚宴便箋，保留未問的旁問，不強迫全問。讓玩家點價目表放大讀清「本週日於私人場合說明」，再接 B039。保留鍵盤替代與停留提示。驗先問晚宴、先問車錢、放大前後重載、舊存檔及 B040 → K001 不掛斷不重播。檔案室簡介藏起空白價格，留給玩家發現。

<a id="ch2-30e-claude"></a>
### 3.0-E 返工 · Claude Code 回報（2026-12-15，本機，E.1 前的版本）

**依 `CH2_30E_Claude.md` 修完簡報桌、擴音通話、三張抄件與情報牆，A84～A93 原畫不動。B040 之後直接交給 3.1 的 K001，不掛斷、不重播笑話。** 本機 `round2/batch1-tideline-replay`，3.0-E 遊戲 `54d9088`、QA 截圖 `a5b2435`，未推送。3.1 的檔案與兩份 ch2_script.json 由 3.1 提交（`605e3d5`、`2d9b38d`）。

| 項目 | 狀態 |
| --- | --- |
| 介面 | 桌面與牆面改用全遊戲共用字幕，沒有大頭像，擴音講者顯示「奧斯卡・電話」。字幕與選項由 `DeskHud` 掛一次，背後房間設 `inert`。桌面按鈕的字型覆寫已修，正文實測 19.5px。取消底部工具列：拿起物件、翻頁（右下角往後、左緣往前、紅色第五頁頁籤、滾輪）、滑過發光，空閒時目標旁才出現一個動詞。Space、Esc、方向鍵、Enter 皆可替代，點擊不吞台詞。頂列新增「全螢幕」，瀏覽器拒絕或一秒半內沒進入時提示按 F11。非 16:9 以模糊延伸底圖補滿。 |
| 時間與招呼 | 開場不再出現 22:14，章卡與房間時鐘 18:57，咖啡館標「11 月 19 日・咖啡館」。刪除重複的 CH2_002，進門播 002b～d；在寒暄中直接走向簡報桌時，之後點米洛會補播。 |
| 通話 | 價目表從簡報下露出一條可點，B006a～f；沒看就由賴納推過來並翻到第五頁。接通一律先 B008，再依艾達手上拿的東西接話：拿羅許照片走 B009b/B010/B010a，拿船照或價目表走快路並補 B010a/B015a，什麼都沒拿走 B009/B009a。報紙段可點照片上的報紙（B011/B012），不點則 B012a。煙囪只在第一張抄件時可點，B007 播一次。 |
| 抄件 | 「送往」（B025～026）與「房號」（B024/a/b，播完點亮送往）兩條推理同樣成立。讀過與想通分開存（`fields`、`solved`）。B030～B033 後有「帶到牆前」提示。 |
| 情報牆 | 「釘上」顯示圖釘。點九號碼頭地名、長堤、船照或其說明都能連線，地名可用方向鍵聚焦。抄件可放大，B044 提示一次。點錯機場或舊城各回一次 B042/B043。提問一次一題，問過的記在 `asked`，真正說出口的另記在 `said`，點船照可直接回答晚宴。B036、價目便箋、B039～B040，之後 `k31AtWall` 接 3.1。B036 時間與 B039e 依上方 E.1 連戲修訂另改，本表為提交時狀態。 |
| 存讀 | `ci_ch2_checkpoint` 新增 `solved`、`said`；舊存檔依節點推回，3.0-D 舊存檔讀進來會在房間接續 3.1 的判斷。已驗接通後、想通後、已釘未連、晚宴問到一半、牆面完成五個點，重新整理後從檔案室接續都不重播已說過的台詞。 |
| 台詞 | 兩份 `ch2_script.json` 同步。改寫 CH2_001、002b～d、B005、B007～B012a、B015a、B016、B018、B024～B024b、B030～B031、B033、B036、B039～B039e、B044，新增 B006a～f，停用 B006，均照返工單。新 ID 都是空號，沒有改號。EN 留空、未錄音。 |
| 測試 | `npm run check` 33 項全過（原 ch2 desk 4 項，加返工單台詞與講者、舊存檔相容、牆面熱區 3 項）。`tsc -b`、正式建置通過。無頭 Edge 跑正式 dist：滑鼠全程、早接通、拿船照接通、拿價目表接通、只用鍵盤全程、五個存讀點、開場時間、通話紀錄、五種視窗（1280×720、1920×1080、1280×1000、1600×720、1280×765）以 DOM 中心點命中與字型大小核對。Firefox 139 無頭 1280×765 以真實指標重跑 3.0-E 不連線的四點，四點都連線，抄件可放大。 |
| 截圖 | `BUILD/qa/round2_batch3_0E`，22 張。返工前對照 `BUILD/qa/round2_batch3_0`。 |
| 未驗 | 真的進全螢幕（無頭與內嵌瀏覽器都不給全螢幕，只驗到 F11 提示）。真人手感與節奏、低規裝置。全六章回歸，CH1 只驗時間與直入、外套旗標沿用 3.0-D。Safari。系統字型觀感。 |

- **3.1 接點**　`HarbourBoard` 在 B040 後 `await k31AtWall(s, eng)`；`K31_HANDOFF = true` 時不播 B041 與掛斷。`Ch2Office` 在牆面完成且 `k31NeedsVerdict` 時呼叫 `k31Resume`，點米洛或賴納先走 `k31Talk`。`HarbourBoard keep` 模式供 3.1 取回安布拉原單。`DeskHud`、`DeskStage` 的 props 已定，z 為 39，通話紀錄 40 在上。
- **踩到的坑**　Chromium 對「旋轉＋drop-shadow」圖層裡 multiply 的字不上色，簡報要把陰影掛在紙張圖上。Tab 是全域便條快捷鍵，鍵盤導覽改用方向鍵。

### 3.0-C／D 原始自測紀錄

**2026-12-14 · Claude Code · CH2 Batch 3.0-C、3.0-D 已在本機完成並自測，3.0-E 結論見上方。A84～A93 已匯入登錄，A92、A93 經 Claude 驗收可用，偏差見下方回報。第一段「入室、簡報桌、擴音通話、三筆接送、情報牆、回工作站」已接進正式遊戲，可從 CH1 結算接續或從檔案室直入，每個節點都能存讀。暫無配音，對話預設手動推進。**

| 項目 | 目前狀態 |
| --- | --- |
| 版本 | 本機 `round2/batch1-tideline-replay`，HEAD `7b819ec`，未推送。`0683a16` 3.0-C 素材匯入，`959c9da` 3.0-D 簡報桌與情報牆，`7b819ec` QA 截圖。CH1 結案點 `6371a87`，2.1.1 已由 ChatGPT 複驗結案。main 只更新本頁。 |
| Claude 自測 | `npm run check` 21 項（新增 4 項 ch2 desk）、`tsc -b`、正式建置、`BUILD/stats_py` pytest 229 項皆通過。以正式建置在無頭 Edge 實際操作：CH1 結算接第二章（帶入外套旗標、清掉舊進度）、檔案室直入、寒暄中直接走向簡報桌、拿起簡報連翻並跳第五頁、開場對白中提前接通、通話中自動拿起羅許照片、點錯欄位再點目的地、三張抄件帶上牆、牆上點錯機場與舊城、14 秒提示、連到碼頭、三個提問換順序、回座位進紅隼工作站。開自動播放時拿著物件 9 秒字幕不前進，放回後續播。通話紀錄可在桌面上開啟。在「安布拉的抄件」「情報牆已釘未連」「情報牆已連」「紅隼工作站」重新整理後從檔案室接續，都回到該節點開頭，已看過的頁與物件、已點欄位、釘上與連線都保留。截圖 20 張在 `BUILD/qa/round2_batch3_0`（1280×720 十二張、1920×1080 八張）。 |
| 自測中修正 | 寒暄時走到簡報桌原本會被「等這段話說完」擋住，改為直接收掉寒暄開桌。在「他會去哪裡？」連按空白鍵原本會替玩家點中目的地，改成焦點只停在抄件，Tab 才進欄位。牆上第二張抄件壓進字幕帶 4px，已上移。存檔改為進度一變動就寫，避免讀檔丟掉已釘的抄件。擴音講者統一標「奧斯卡・電話」。 |
| 未驗 | 字型仍用系統字，未內嵌 Noto Serif TC，各機器的明體觀感可能不同。手部是單姿勢分層，真人手感、連續操作節奏與低規裝置幀率未驗。無配音，英文字幕空白。未做全六章回歸，CH2 只驗到紅隼工作站正常開場。安布拉來電取回牆上原單屬後續批次，目前只把 `ch2.desk` 進度留著供日後讀取。 |
| 下一棒 | 以頁首 3.0-E 定向複驗為準。 |

**CH1 沿用決定。** 保留 020c、031R、034B、046R、047R 等新試讀稿，舊對應停用，暫不錄音。保底只補真實操作時間。進站把查詢與行動分開。共用終端保留一行必要欄位與單位、查閱資料、圖表放大與返回，維持 1280 免捲動和 1920 留白。

### Batch 3.0-C、3.0-D · Claude Code 回報（本機，原版）

- A92 可用。1672×941 不透明 RGB，無地名、圖釘、連線或照片。左上兩條跑道，左中舊城與圓形廣場，長堤約在寬 53～80%、高 51%，底部自然轉暗可放字幕。缺陷：交件是 1672×941，不是指定的 1920×1080；比照其他第二輪底圖以原檔等比縮放，1920×1080 時放大約 1.15 倍，細節略軟。
- A93 可用。1536×1024 RGBA，四件之間以透明隔開，拆成相紙 919×679、圖釘 264×273、便箋 896×148、彩鉛線 462×60。圖釘縮到 14px 仍可辨。偏差：相紙約 1.32:1，帶毛邊與一絲纖維；便箋約 6:1；透明處殘留 RGB 色，套 alpha 後看不到。皆不阻斷。牆上船照用 A18 疊在 A93 相紙上，晚宴便箋寫「週日　船長晚宴」與「只收邀請卡」，鉛筆底線用 A93 彩鉛線。
- A84～A91 與工作區試閱內嵌的十二張圖逐一比對 MD5 相同。A89 以 v2「琥珀冷影中的垂落手勢.png」為準，舊檔不匯入。全部放在 `BUILD/game/public/assets/ch2desk/`，登錄於 `contracts/ASSET_MANIFEST.json`（A84～A93，wave `round2_ch2_batch3`）。A70～A83 仍未登錄。
- 架構：`chapters/ch2/desk.ts` 管進度節點（enter、open、call、note1、notes、wall、done，只往前）、台詞 id 與牆面座標；`DeskStage.tsx` 是 1280×720 等比舞台、字幕與底部導引；`BriefDesk.tsx` 是簡報桌；`HarbourBoard.tsx` 是情報牆。`Ch2Office.tsx` 依節點進出兩個畫面，舊的三張釘照流程與 CH2_003～018、020 停用，台詞仍留在劇本。存檔鍵 `ci_ch2_checkpoint`，從檔案室「接著上次的簡報桌」接續，進筆記本段時清除。
- 操作：空白鍵在沒人說話時做這一步最自然的事（接通、攤開抄件、帶上牆、釘上），但不替玩家答目的地或點地圖。Esc 放回物件。查物件的旁白（價目表、船照、抄件欄位、點錯地點）只在等玩家動手時出現，不推主線。提問一次換一個話題，問過的變灰；船長晚宴一定要問到，其餘可略。
- 待審台詞：B001～B005、B010～B029 照工作區試讀稿。B006、B007、B030～B033、B035～B044 是 Claude 的佔位或改寫（B034 未用），每句 voice_direction 已標來源，EN 留空。新增講者 `LINE`，字幕顯示「電話另一端」，只用於 B013 的蒸氣聲。
- 與 3.0-B 的取捨：翻第五頁與看價目表不是接通的前提，只記錄看過與否。牆上不逐張釘，三張一次釘上，連到碼頭即過。玩家的註記目前只有碼頭連線與提問紀錄，還沒有自由註記；若安布拉來電需要更多原單資訊，下一批再加。

### Claude Code 本次執行範圍（原版範圍）

- 3.0-C 核對 A84～A93、A85 分層及 A89 v2。原始 PNG 在製作人本機下載資料夾。A92 為「復古港灣城市地圖燈影.png」，A93 為檔名尾碼「11_02_39.png」。核對尺寸、透明度、四件附件拆分與接觸位置，按專案規範匯入並登錄。A92、A93 由 Claude 驗收，勿預設已通過。若某件不可用，列明具體缺陷並繼續可做項目。
- 3.0-D 直接在 BUILD 正式架構整合第一段。以製作人工作區 CH2_Hands_Desk.html 對照畫面、台詞和素材，實作入室、簡報桌、翻第五頁與查看價目表、擴音通話、逐步發現三筆接送、情報牆推理至回工作站。保留已查資訊，接通原有後續流程。依下方 3.0-B 和 C 交接處理，勿把試閱 HTML 嵌入遊戲。未配音，對話可手動推進。後續統計重構依批次另處理。
- 自測正式建置、既有測試、CH1 接續與 CH2 直入、快翻／打斷、存讀檔、從牆回工作站及後續可繼續。核 1280×720、1920×1080 字幕與點選，留下截圖、提交與未驗項。遊戲只做本機提交，不推送或合併；main 只更新本頁。3.0-E 留給獨立驗收。

### Batch 3.0-B · 桌面調查與情報牆（C 已通過，操作細節待試玩）

- 本輪讀本機 Ch2Opening、Ch2Office，檢視辦公室底圖、A19 與 A24。原版收起紙本後先播 CH2_007 至 017 共 11 句，情報牆須釘滿三張才可入座。只核對原始碼和原畫，尚未做遊戲內操作測試。
- 候選做法為入室即能走動，保留昨夜籌碼的短回顧。翻第五頁找價目，擴音中可直接拿起船照或羅許照片，依動作改變台詞，不要求看完所有細節。首次只給安布拉一張，讓玩家依熟客習慣判斷去哪裡等人。米洛說「還有兩張」作第一次試玩停點。之後把抄件與船照連起來，取代逐張釘滿的過關條件。快讀、跳過、不同查看順序都要留住必要前情。
- 桌上先讀出行程異常，三張抄件可一起帶走。牆上把接送行程與船長晚宴連起來，保留玩家的註記讓安布拉來電時能取回原單。避免重答已判讀的欄位。
- 製作人確認目前無配音。桌面通話要有可讀的「奧斯卡・電話」及完整中文，重要聲音也有文字線索。建議預設手動，查物件不推字幕，放大照片、翻紙不遮字幕，展開檢視時暫停自動播放。主動提問才換話題，記錄可回看。已檢視現有字幕、Space 與自動播放路徑，詳情待遊戲內驗證。

### Batch 3.0-C · 第一批收尾 A92、A93（已匯入並整合，保留原畫）

- 製作人確認第一批剩 A92 港區情報牆和 A93 互動配件。沿用 2304 室樓梯下方原有立式板的頂燈與框架。A92 為正視近景，保留低對比的機場、舊城和碼頭地形。地名、船照、抄件和連線分層，避免預先揭露走向，後續安布拉來電可改回同一件證物。
- A93 試以單張透明 PNG 分區製作橫向相紙、酒紅圓頭圖釘、窄便箋和彩鉛線。另疊 A18 船照、A87 三筆抄件與文字。附件拆分及落點待看原圖。牆上沿用已讀的目的地，重點是把這批行程與船長晚宴連起來，避免重做查單或逐張釘滿。
- 已核對辦公室底圖及 Ch2Office 現行三張釘照流程。ZIP 內指示及六張參考圖已讀回核對。1280×720 用矩形試排三張抄件、船照、晚宴紙條與地點，底部 144px 留字幕。尚未驗收新圖、疊圖或遊戲互動。

### Batch 3.0-C · 安布拉抄件、電話與手部（試閱待製作人確認）

- A87 抄件 1086×1448、A88 電話 1448×1086，已核透明 PNG、桌面光向和指示燈。三筆預約共用底紙。試閱先接通奧斯卡，保留「奧斯卡 · 電話」和完整字幕。聽完熟客習慣才由米洛遞第一張，可點欄位，讀出九號碼頭後續至「還有兩張」。後兩張及情報牆尚未做。試閱可點整支電話接聽。
- 上版直接翻第五頁會停在第四頁 360 ms，再定格捲角 440 ms。新試閱改用連續遮罩和 A85c 紙背，約半秒，可中途改翻、支援減少動態。正式版要驗證實機流暢度、連點與翻頁時字幕不受影響。尚未驗手指帶紙、拖曳與實機幀率。
- 製作人希望有報紙印刷感。簡報及價目表試用 Noto Serif TC 明體、粗標、雙細線和深褐色襯線數字。抄件像手寫，字幕用清晰黑體。試閱依賴本機字型，以 `CH2_Ambra_Print.png` 對照。正式字型和內嵌方式待定。
- Firefox 無頭檢查 1280×720 桌面、翻頁中間態、抄件及 1920×1080 第五頁。用模擬時鐘測正反翻頁和中途改翻，用腳本核對接聽、點抄件及試閱停點。未整合正式遊戲。
- 第四批已核 PNG 透明度，對照海報與人物設定。A89 v2、A90 各 1122×1402，A91 為 1536×1024。新版 `CH2_Hands_Desk.html` 保留上一版翻頁、印刷字和擴音對話，增加三隻手的進退與紙張前後遮擋。
- A89 v2 賴納推簡報通過，以「琥珀冷影中的垂落手勢.png」為準，舊版停用。袖口、指節和手背的冷暖硬邊與 A90、A91 一致，兩指搭上封面上緣，未遮住紅隼。試閱讓手和簡報同步入畫，紙停後手才撤回。
- 無頭 Firefox 腳本驗過快翻、重看、提前接聽、打斷遞紙、點目的地後繼續至「還有兩張」。1280×720 定格核三個接觸點及字幕，1920×1080 核第一張抄件標記。仍需真人驗連續動作節奏、低規裝置幀率。手部是單姿勢分層試演，未做手指關節變化或拖翻。
- A90 艾達扶紙通過。使用同張原圖，掌和四指在紙後，僅拇指以遮罩放紙前，兩層同受底部陰影影響。實測左下角避開第五頁正文。A91 米洛遞抄件通過。從右側杯子下方進場，兩指落在右上空白處，先避開電話與字幕，再放手讓玩家拿近閱讀。

### A85a、A85c、A86（早期疊圖初驗）

- 製作人希望加快進度，改為每批 2～3 張獨立透明 PNG，一批一次驗收，僅重試需要調整的圖。已核對 ZIP 內的 START_HERE.md、兩張風格參考、A84 v2 和 A85b。
- 已核三張下載 PNG 的透明度。A85a 與 A85b 同為 1086×1448，外框僅數像素差。A85c 紙背需在遊戲裡轉向與遮罩，保留完整透明畫布。A86 酒紅籤可見，抽出後金額空白。Firefox 試閱檢查 1280×720 封面、翻頁中間態、抽出價目表，1920×1080 第五頁，另測腳本點選與字幕。已試調標題字重、相片註記和字幕字距。試閱為分段翻頁，未驗連續拖曳、手部和正式遊戲。
- A85b 桌面試閱獲製作人肯定。正式版字體改自然，分開文件印刷、相片背註與字幕處理。保留百分比和正文的辨識度。字型尚未改入遊戲。

### A85b 簡報內頁紙疊（已定稿）

- 先做無字、真透明、紙面正視的薄紙疊，左上小迴紋針，左上暖、右下冷。遊戲負責字、透視、落影。封面 A85a、翻頁 A85c、價目表 A86 分層。已驗 ZIP 指示及三張原圖，A84 v2 供光向參考。
- 第五頁提議將「辨識準確率」改為「情報人員辨識率 93%」，與「一般旅客誤報率 0.2%」分列，均屬賣方宣稱。1280×720 拿近讀時紙面 320×450，中央 76% 可排字。微軟正黑體 18px 和 Georgia 粗體 30px，兩列最小水平空隙約 19px。紙底 y=550，字幕從 576 起。1920×1080 等比試算也放得下。以上為早期字寬估算。
- 已用 Studio 同名 PNG（1086×1448，RGBA）疊上 A84 v2 原圖，附 A18 與 A24。紙面中央不透底、外圍極淡像素未見明顯邊框。桌上紙疊上收，避免侵入字幕。Firefox 無頭試閱截圖核過 1280×720 桌面、價目表及照片與 1920×1080 拿近閱讀。用腳本測切換物件、字幕獨立、返回與重看。八句試讀對話，價目表暫借紙張紋理。未驗手部、真正翻頁、正式配音或正式遊戲整合。

### A84 第一人稱簡報桌淨景（製作人確認 v2）

- A19 原畫三疊紙畫死，改以 A19 局部編輯成獨立底圖，留原檯燈、杯子、鏡位和光向。清掉紙堆、兩筆、記憶卡、皮夾和殘影。底部約 20% 留自然暗面。手部是否入鏡待定，電話、紙、字及介面另層製作。
- 已解壓核對 START_HERE.md 和四張參考圖。目標 1920×1080，後續用 1280×720 和 1920×1080 驗收「看照片同時讀字幕」。尚未更新素材清單。
- 以 Studio 的「諜影暖光下的寬闊空桌.png」原圖 1672×941 目視並按比例估算。v2 桌緣抬高、燈座縮小，採為主景。光更暖，燈型與杯中咖啡有變，近讀用同一張 v2 推近以免跳接。另有 1920×1080 匯出檔，未驗其成品像素。
- 矩形排位試算以 1280×720 為基準。七張 75×88 照片沿 y=135 並排，電話在右上杯子左側，中央 570×316 放打開的案卷，未查疊在下，已查兩疊分居左右。y=576 以下留字幕。以微軟正黑體 22px、講者 16px 測兩行長句加間距約 93px，144px 內可放。1920×1080 等比試算也通過。只驗靜態矩形與字寬，正式道具、手、陰影、互動與遊戲字型待驗。

### Batch 3.0-A · 《十四份檔案》中文試讀

- 製作人試玩 HTML v1 後認為三張接送單同時出現，缺少對話和操作動機，卡片與名單也缺乏質感。人員推演較能理解。v1 僅供流程與數值參考，版面不沿用。
- SC2-01 至 04 中文試讀方向通過，保留人物閒談與動作帶出任務的節奏。18:57 進 2304，米洛的三明治、賴納沒睡、翻到第五頁。安布拉四一二號房引出羅許、燙報紙與奧斯卡正在燙的襯衫。
- 玩家先聽一位熟客十五年的習慣，再看米洛抄下的安布拉預約。點到目的地才發現他週日從機場直去九號碼頭，連房都沒訂。米洛說「還有兩張」才攤開其餘抄件。接船長晚宴、奧斯卡的手氣和藍廳邀請卡。英文與錄音先留待定稿。
- SC2-05 至 11 通過三項方向。先盲查，再用同一批旅客按賣方數字推演。玩家親手翻案卷、對照片，首個示範週用「剩下的人呢？」與桌上的空位讓玩家自己發現七人都被查到。R 參與查人數、抽查、篩選及改誤報率。可交給米洛翻，另週照實際結果演。正式稿須避免把模擬身分當成敵方掌握的情報。內建 R 尚缺 sample()，抽樣做法待驗。
- 製作人接受 SC2-12 至 19 的女侍與音樂學院、可自行決定翻閱深度、從 15/18 到核對頁的四倍概似比。安布拉回電依情境判斷，保留兩路。整體文本方向通過，下一步優先解決連續看對話的疲乏。舊案、年序、人物所知、各分支的具體代價與統計資料仍須核對。
- 已核對 main 的 CH2、CH3、CH6 劇本。保留 CH3 封底卡、20:45 出門與 21:10 登船。CH6 會回應酒紅配資料夾、深藍與自己挑三路。

#### 互動分鏡 v1（歷次試驗，尚未整合）

- 獨立試閱檔 `CH2_Batch3_0.html` 已交製作人，未放入 Git。九個鏡頭從簡報桌走到安布拉來電前。沿用既有原畫、R 子集及暫代紙本。每鏡可看分鏡註記。略過辦公室走位、配音和存檔，僅試兩個標記率的選填。
- 三張接送單是禮賓電話抄件。盲查先用打亂的旅客編號一次核對，留下存根。紅隼按同一週抽數和順序選人，先親手翻一份，之後可委託米洛。若他核到奧斯卡，照片留在桌上。最後選一句話回報處長，結尾可加試 1% 或換週。
- 示範週為刻意挑選的可重現案例。第一週盲查 0、紅隼標 14 查 14 找到 7（含奧斯卡），誤報率改 1% 後標 34 查 14 找到 3。第二週標 16 查 14 找到 5，未查到奧斯卡。不可推論成紅隼實測，正式版仍須保留其他結果。
- ChatGPT 以模擬介面事件跑 36 週流程、比對逐人標記與核查順序，前四週腳本用 Base R 4.3.1 重跑。尚未在瀏覽器驗排版、下載與真人手感。

### CH2 已同意的創作方向

1. **讓玩家先記住一張接送單。** 從昨夜的記憶卡、沒有價格的價目表，接到奧斯卡在安布拉當過禮賓。三家飯店各有一筆週日機場到九號碼頭的預約。讓玩家比對、詢問、釘上牆。往後只改安布拉那一張，老同事只知道自己飯店的事。不能依賴 CH1 選讀過的背景。
2. **讓玩家用同樣的人力體驗紅隼。** 先在工作站對照 3,500 人中盲查與按賣方宣稱篩選，再到桌上逐份翻檔案。每週最多查 14 份是推演假設。讓玩家看見 7 名己方中多少人被找到。奧斯卡的照片只在推演查到他時揭露，不能暗示已取得真實敵方名單或提前解開 CH5。
3. **讓艾達需要那本筆記。** 安布拉老同事聲稱取消預約，奧斯卡認為他說謊。追問可能折損多年交情。先掛斷，玩家可以追問判斷依據，再由艾達主動打給市立醫院 408 病房。提奧多問「他說的是『他在說謊』，還是『他很緊張』？」用女侍口袋裡的信帶出記錄緣由。保留果凍、皮鞋、會卡的抽屜、綠本報稅與捐贈。若女侍是起因，核對第六筆以前的年序。
4. **自由翻閱與先表態並存。** 可讀舊案、問奧斯卡，也能說「等一下，我還沒看完」。第三頁折角讓玩家主動翻，允許提前發現。40 筆主動判讀中 18 次說謊、15 次說中，5:1 是該批樣本的勝算。核對頁另計在場可判斷的機會，(15/25) ÷ (3/20) = 4，乘的是勝算。三類判讀各自的事件和分母不同，保留估計不確定性。R 整理的判讀卡要能在回電時用一次。
5. **選擇改變情報和關係。** 追問換到可核對的細節，或保留老朋友的信任、讓線索未決。保留上船的理由。最後親手抬抽屜、放骰子，讓奧斯卡聽見它滾。切到洗衣店樓上先看他伸向酒紅，再選酒紅、深藍或讓他自己挑。領帶無數值加成，保留 CH3 兩色與 CH6 三種回話。CH6 才揭開骰子用途。

### CH2 分批範圍（依製作人試讀分頁，進度見頁首）

| 批次 | 先做出來試玩的段落 | 驗收重點 |
| --- | --- | --- |
| 3.0 | SC2-01～04，入室、簡報、擴音、接送抄件與情報牆，到回工作站 | 玩家知道要查哪位客人、為何上船。保留抄件、字幕與現有後續。CH1 咖啡館時間、指認和外套承接在 3.0-E 核對。 |
| 3.1 | SC2-05～11，盲查／紅隼、十四份檔案、回報處長、改誤報率與換週。接安布拉電話，停在「先別收」 | 分清平均、當週標記及實際查到的人。玩家能說出名單近半是普通旅客為何仍危險，哪個數字未驗證。 |
| 3.2 | SC2-12～15，安布拉改口、主動撥 408、提奧多、抽屜與鑰匙、第三格、藍本 | 玩家知道為何需要問搭檔。核對提奧多姓名、舊案年序、可選翻閱、折角與提前發現。 |
| 3.3 | SC2-16～17，分組、核對頁、判讀卡、回電或保留交情 | 同一套分析隨選取更新，避免六道連續關卡。判讀能影響問法與取得的資訊。 |
| 3.4 | SC2-18～19，骰子、領帶、結算與跨章驗收 | 依判斷與證據回顧，減少對試錯的懲罰。測 CH3 判讀與領帶、CH6 尾聲、舊檔／直入、三種 R 模式、Base R 匯出和兩種畫面尺寸。 |

**第一批先解的數字。** 若紅隼敏感度 93%、誤報率 0.2% 成立，期望標出己方 6.51 人、其他 6.986 人。名單平均約 13.5 人，不能靠長度驗證身分。12 週 t 區間只描述長期平均。模擬每人獨立被標、無排名、超額均勻抽查、不足只查名單內的人，10 萬次試算平均查到約 6.18 名己方，誤報率改成 1% 約 2.24 名。隨機盲查 14 人期望 0.028 名。這些是設計試算，不能寫死每局 0 對 7。遊戲內 R 已確認可跑 mean、tapply 和倍率計算，尚無 sample()。建議首版把同一批可重現的虛擬旅客與抽查順序餵給 R，匯出保存相同輸入。第三條「向別家交叉查證」及代價、台詞、資產編號都待定。

**美術候選順序。** 接送單底紙和案卷翻面 → 藍本跨頁、折角與手 → 抽屜把手、鑰匙和骰子 → 領帶選前鏡頭。文字數字交程式。沿用既有結果圖，注意取走鑰匙後的連戲。CH3 A70–A81 尚未接入，A82／A83 已接入，合約清單另批補登。

## 為什麼做這款遊戲

製作人最初想到的是諜報電影裡的一個路口。前線的人在開車，雨愈下愈大。耳機另一端的人坐在電腦前，得比他早一點知道橋還過不過得去。

玩家就是那個人。艾達・柯倫坐在 2304 室，外勤搭檔奧斯卡・林德以前在飯店當禮賓。他能跟一桌陌生人聊上半晚，卻得等妳算完，才知道下一手要不要跟。希望有一天玩家會自己說出這句話。

> 「欸，我剛才寫的那幾行 R，現在真的一直在幫他算耶。」

這是統計程式軟體的期末專案，也是一款希望玩家主動追到結局的網頁遊戲。顧及一般筆電效能，保留可用 Base R 重跑的分析。製作人決定不因 12/18 自動縮減創作範圍。

## 三個人怎麼合作

| 誰 | 負責什麼 | 收工時寫什麼 |
| --- | --- | --- |
| 製作人 | 定方向、選方案、親自試玩，拍板重大改動與最終交付 | 用自己的話說感受即可，當次協作者整理決定 |
| ChatGPT／創意總監 | 玩法、編劇、美術指導、統計合理性與獨立抽查 | 已拍板的理由、驗收結論、仍會卡住玩家的問題 |
| Claude Code／技術總監 | 實作、存檔、整合素材、除錯、Python 與 R 驗證、瀏覽器回歸測試 | 實際分支、程式提交、測試證據、未驗項與下一步 |

[第一輪看板](BUILD/PROJECT_BOARD.md) 保留歷史分工與技術紀錄。第二輪的分工、進度、下一棒只在這頁維護。[README](README.md) 留給安裝、執行與重現。正式實作在 [BUILD](BUILD/)，[V2](V2/) 與 [早期版本](archive/V1/) 僅供考據。

## 已拍板的創作方向

- **任務導向，搭配電影式演出。** 玩家知道要幫什麼忙，能選擇看哪份資料、怎麼分析、何時下令。決定會改變時間、視野、取得的情報或搭檔的反應。六章主線可以收束。
- **先有現場的麻煩，再有 R。** 有時親手寫，有時改參數，有時讓先前寫的工具繼續跑。三螢幕依情境分配現場、資料與分析。執行鍵靠近程式，最新結果固定可見，歷史與提示可展開。每章不必湊同樣題數。
- **保護推理的樂趣。** 簡報、按鈕、角色都別搶先講答案。數字放螢幕，耳機留給人物反應。允許合理判斷遇到壞結果，也允許說「還看不出來」。
- **統計要講得通。** 分清當時可見資料和事後真相。藍廳勝率加總只作當晚牌況的比較基準，起伏門檻只決定追問力度。發牌異常、荷官意圖和邀請動機分開判斷。不同來源也不能保證條件獨立。CH5 已有 `lm()`，其他檢定等資料合適才安排。
- **保留搭檔的生活感。** 奧斯卡能替艾達拖時間，也會聽錯、被打斷或沒心情開玩笑。艾達也會判斷失準。保留領帶、「我的七，還是妳的七？」和最後兩張椅子、燙平的報紙。讓畫面說完，別替潛台詞加註解。試讀稿和正式配音稿分開。
- **互動物件延續原畫。** 依[角色設計](references/角色設計.png)、[海報](references/海報.png)、[場景](references/場景.png)與正式章節插畫。手繪數位厚塗、霧面水粉、方向性筆觸、硬邊切面，墨藍與灰青為主，少量暖琥珀和酒紅。避免外露的扁平 SVG 道具、霓虹與全息介面。資料和數字由程式清楚排印。玩家下令，鏡頭裡伸手推注的是奧斯卡。

## 六章希望玩家記得什麼

| 章節 | 希望玩家親自經歷的一刻 | 精修時保住什麼 |
| --- | --- | --- |
| I《換座》 | 電車來了，奧斯卡站在我剛才選的位置。 | 誤點門檻、辨認信差、兩條情報可能重疊 |
| II《紅隼名單》 | 翻過提奧多的藍筆記本，我知道奧斯卡哪種直覺值得信。 | 判讀紀錄、挑領帶、親手把骰子放進會卡的抽屜 |
| III《潮線》 | 我寫的工具在算牌。鏡頭一暗，我得自己聽他敲了幾下。 | 主廳與藍廳目標不同，留哪一手由玩家決定。邀請函到手仍有疑問 |
| IV《兩位阿爾托博士》 | 我在幫假博士接話，真正的博士卻提早到了。 | 零誤報的漏洞、奧斯卡即興救場、雨中改路留下選擇紀錄 |
| V《捷徑》 | 芬克問起那晚，我找到了自己親手圈的那一局。 | 自由翻舊資料、會議挑兩張證據、GV-7 捷徑與循環標籤、何時告訴搭檔 |
| VI《子午線》 | 薩賓說中了我習慣的轉彎。我記得那顆骰子放在哪裡。 | 選擇回響、混合策略、擲骰聲、尾聲《燙平的報紙》 |

## 後續候選範圍

下列是規劃，未列入本批驗收。開工時一次只把選定項目移到頁首。

- **玩法順序**　CH2 紅隼推演、藍本與回電 → CH4 提詞和港區地圖 → CH5 完整調查 → CH6 對局、骰子與結局。
- **美術可並行**　CH1 到站兩張已接入，暫無補畫需求。CH3 的 A70–A81 已齊，另批接入後再評估通訊鍵、手牌紀錄紙、會議桌和證據卡。
- **全劇收尾**　集中試讀中文與英文、檢查分支和人物所知，定稿後錄音。最後走完整六章、跨章存讀與每章 R 匯出，核對 README 和 Python／R 驗證範圍。

### 批量製作與局部返工

**從 3.2 起**　製作人允許依演出刪短試讀、留白和中斷。每批先走一遍略過所有閒談的路，仍需知道此刻幫誰和行動代價。物件已能說明的事，刪掉下一句。每次新包只寫變動，分工與模板沿用下表。兩邊按同一版號並行，Claude 先做獨立檔，列出共用檔持有人再接線。總監集中看快走、深讀、相反結果各一路。只回報差異與未驗，已過的圖、句、分支不再傳。

新對話讀「目前交接」、創作指南共通段和該批分頁。先核本機入口、出口與最後一個可用存檔。沿用前批原圖和已定原話。新增接句、鏡位及技術試法都屬試演。會改變人物關係、知情範圍、故事後果或統計前提時，集中列出要製作人決定的差異。其他項目直接製作。

| 負責人 | 開工與交付 | 收到問題後 |
| --- | --- | --- |
| ChatGPT 創意總監 | 一份中文增量含 ID、觸發、玩家動作、分支與停點。對照數據、安排鏡位，分送同一版的美術包與實作單。 | 獨立查最可能失真的路徑。一次交修訂清單，保持已過項目。 |
| 圖片生成 Studio | 讀同場參考，預設 2～3 張各自輸出。只在身分或同鏡位依賴時先鎖母圖。 | 回原檔與實際尺寸、透明度、偏差。只修指定圖或格，保留畫布和已過區域。 |
| Claude Code | 不等新圖，以現有分層接正式 BUILD、資料、存讀與測試。回圖核原檔、拆層、登錄、替換。 | 程式問題先修程式。附提交、操作證據及未驗項。不得因缺一張圖重寫劇情或卡住其他項目。 |
| 製作人 | 只決定改動創作方向的分歧，集中試玩一個整合版本。 | 描述在哪一刻不懂、出戲或想動手。由總監轉成返工項。 |

**可直接複製的交接格式**　每批只填差異。同一段台詞只存於劇本增量，其他位置引 ID。不要把整章、完整聊天、歷史日誌轉貼給下游。

```text
Studio｜批號與版次 __｜玩家正要做 __｜共用參考與各圖用途 __｜沿用 __
每圖一行｜ID／檔名 __｜母圖 __｜畫幅／透明 __｜視角與主光 __｜入場／接觸／遮擋 __｜空白與禁項 __｜交件自檢 __
Claude｜同版 __｜分支／基準 SHA __｜入口與舊檔 __｜實際檔案 __｜可先做 __｜待圖置換 __
每拍一行｜觸發 __ → 玩家動作 __ → 台詞 ID／資料結果 __ → 畫面反應 __ → 寫入狀態 __｜快走／漏查／重讀 __
出口 __｜不能先揭露 __｜固定算例及變體 __｜自測路徑 __
回報｜SHA __｜實際通過 __｜畫面或重現路徑 __｜未驗／阻斷 __｜下一棒 __
返工｜版本＋ID／步驟 __｜看到 __｜應為 __｜保留 __｜誰修哪裡 __｜複驗本項＋直接相鄰分支 __
```

**整合後一次驗收**

- 文字看前後各一句，連走親手、快走、另一結果。稱謂、時間、人物當時知道的事一致，沒有旁白解釋笑點或提前報答案。漏聽閒談仍知道為何要動手。無聲可讀，近讀與插話後能接回。
- 美術看原檔與實際合成。核角色、光向、材質、邊緣、裁切和手指接觸。1280×720、1920×1080 都看字幕、熱區和動作。光暈先查 alpha，位置先查錨點，裁格先查遮罩。確認原圖有缺陷才退圖。
- 實作要有輸入改變、紙面或角色跟著變的反例。查兩種分母、暫停讀回、前後場、快速操作與匯出重跑。沒有證據就寫未驗。Claude 自測、ChatGPT 複驗、製作人手感分列。
- 阻斷依本頁結案規則處理。其餘集中修一輪，新點子另放。例：1% 時紙尾未查，若米洛說「名單裡沒有你」，只查 K136 與觸發，複驗 0.2%／1% 及換週，保留已過的舊照和桌景。

## 怎麼結案，怎麼留給下一個人

1. **開始前**　先讀這頁的最新版本，核對實際分支、提交和未提交變更。若工作分支尚無本頁，先從 GitHub 的 `main` 讀取。不要為了同步文件切換別人的工作樹或推送尚未公開的程式。
2. **一批一次完整驗收、一次定向複驗。** 只讓無法通關、存檔損壞、教錯統計、重大劇情矛盾等阻斷問題擋住結案。仍失敗就只追那個案例與直接影響。操作、台詞和美術改善集中處理，新點子留在候選區。
3. **每次有進度就更新同一頁。** 寫入前重讀 GitHub 上的最新版，保留另一人的改動。改頁首的日期、負責人、狀態、實際分支與最近的程式提交、已驗／未驗、下一棒。新決定附一句原因，尚未拍板的放候選。完成就移除過期清單，歷史交給 Git。
4. **交接要能被看見。** 共用版以 GitHub `main` 的本檔為準。文件更新和遊戲提交分開，只同步獲授權的內容。未推送的提交明標「本機」，沒寫回就明說。遇到版本衝突先合併雙方內容，勿強制覆蓋。只讀討論若沒有新決定，不做空提交。

> 交接一句話範本：日期 · 誰完成哪一批 · 分支與程式 SHA（本機／遠端）· 驗了什麼、還缺什麼 · 下一位先做哪一件事。
