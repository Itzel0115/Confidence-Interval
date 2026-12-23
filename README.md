[![信賴區間｜點選遊戲主畫面開始遊玩](docs/images/title.png)](https://itzel0115.github.io/Confidence-Interval/)

<div align="center">

# 信賴區間　｜　Confidence Interval

**Operation Meridian**　·　單人諜報推理遊戲

[**▶ 線上遊玩**](https://itzel0115.github.io/Confidence-Interval/)　 · 　[25 秒實機畫面預覽](docs/game/preview.mp4)　 · 　[開發文件](docs/development/AI_WORKFLOW.md)　 · 　[版本紀錄](CHANGELOG.md)

![v1.1.1](https://img.shields.io/badge/version-1.1.1-8b3531?style=flat-square) ![Web](https://img.shields.io/badge/Web-繁體中文-263c4b?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-React-315d73?style=flat-square) ![Statistics](https://img.shields.io/badge/Python-Base_R-386557?style=flat-square)

[遊戲玩法](#gameplay)　·　[人物](#cast)　·　[章節](#chapters)　·　[統計分析](#statistics)　·　[驗證](#verification)　·　[AI 協作](#production)　·　[美術](#art)　·　[本機執行](#start)

</div>

## 故事背景

港口城市霍芬，鐘樓站。第四處的外勤探員正在月台上跟蹤一名旅客。列車進站前，總部負責通訊的分析師突然倒下，隔壁座位的同事接過了耳機。

這次臨時換班牽出了一份名單。名單來自一套號稱能從普通旅客中辨認出情報員的系統。幾天後，這套系統將在豪華郵輪「子午線號」上私下拍賣，受邀的買家也將登船。

《信賴區間》以總部分析師的視角展開。外勤探員看得見現場的人，總部握有他們的紀錄。兩人透過一條通訊線路合作，從月台一路追查到海上的私人拍賣會。

| 第四處・2304 室 | 九號碼頭・子午線號 |
|:---:|:---:|
| ![艾達接手的值班席](BUILD/game/public/assets/office/bg_office_room_clean.webp) | ![雨夜停泊在霍芬港的子午線號](BUILD/game/public/assets/illustrations/il_sp2_01_meridian_ship.webp) |

**單人遊玩　／　繁體中文　／　六章與尾聲　／　瀏覽器執行**

建議使用電腦、鍵盤與滑鼠，視窗至少 1280 × 720。從「開始值班」進入第一章，或在「檔案室」選章。遊玩無須安裝 R、Python 或登入 AI 服務。

<a id="gameplay"></a>

## 遊戲玩法

玩家坐在艾達的值班席上。左邊是現場影像，中間是 R 分析終端，右邊通往奧斯卡的耳機。奧斯卡看得見月台上的人，艾達查得到他們的紀錄。兩人得趕在同一班車進站前，把線索拼起來。

| 翻查卷宗 | 重建行蹤 |
|:---|:---|
| ![桌上的紅隼卷宗、價目表與電話](docs/images/early.jpg) | ![港區情報牆上的手寫便條與照片](docs/images/wall.jpg) |
| 拆開附件，核對簡報上的數字和手寫便條。 | 把時間和地點釘回港區地圖，找出口供裡的矛盾。 |

工作站提供程式積木、填空和自由輸入。算完以後，還得決定要對搭檔說什麼。判斷失準，故事仍會繼續，路線、時間和章末評價也會跟著改變。每章結束可匯出本局的 `.R` 腳本。

<a id="cast"></a>

### 艾達的筆記本

<table>
<tr>
<td width="17%" align="center" valign="bottom"><img height="88" src="BUILD/game/public/assets/portraits/bust_ada_calm.webp" alt="艾達"><br><b>艾達</b><br><sub>情報分析師</sub></td>
<td width="17%" align="center" valign="bottom"><img height="88" src="BUILD/game/public/assets/portraits/portrait_oscar_calm.webp" alt="奧斯卡"><br><b>奧斯卡</b><br><sub>外勤探員</sub></td>
<td width="16%" align="center" valign="bottom"><img height="88" src="docs/images/teodor.jpg" alt="提奧多"><br><b>提奧多</b><br><sub>資深分析師</sub></td>
<td width="16%" align="center" valign="bottom"><img height="88" src="BUILD/game/public/assets/portraits/portrait_milo.webp" alt="米洛"><br><b>米洛</b><br><sub>技術支援</sub></td>
<td width="17%" align="center" valign="bottom"><img height="88" src="BUILD/game/public/assets/portraits/portrait_fink.webp" alt="芬克"><br><b>芬克</b><br><sub>內部審查官</sub></td>
<td width="17%" align="center" valign="bottom"><img height="88" src="BUILD/game/public/assets/portraits/portrait_rainer.webp" alt="賴納"><br><b>賴納</b><br><sub>第四處處長</sub></td>
</tr>
</table>

遊戲中按 **N** 翻閱人物筆記。隨著調查推進，筆記本會補上新面孔和他們之間的關係。　[人物與遊玩指南](docs/game/README.md)

<a id="chapters"></a>

## 六個章節

每章下方的連結通往分析筆記，收錄公式、Base R 範例和驗算資料。筆記含解題細節。

<table>
<tr>
<td width="50%" valign="top">
<h3>01　換座</h3>
<a href="docs/images/station.jpg"><img src="docs/images/station.jpg" width="100%" alt="鐘樓站三號月台的工作站"></a>
<p>七號電車只停四十秒。月台上有三個人，手裡各拿一份報紙。奧斯卡得在車門關上前認出交貨人。</p>
<p>用九十天的電車紀錄估算時間，再用概似比更新三人的機率。閘口和鞋子兩條線索，能算兩次嗎？</p>
<a href="docs/statistics/ch1.md">概似比、貝氏更新、相依證據 ↗</a>
</td>
<td width="50%" valign="top">
<h3>02　紅隼名單</h3>
<a href="docs/images/files.jpg"><img src="docs/images/files.jpg" width="100%" alt="紅隼卷宗中的人事檔案"></a>
<p>籌碼牌裡藏著一份產品簡報和一張價目表。艾達只有二十分鐘，得告訴處長這份名單有多危險。</p>
<p>先盲抽十四份檔案，再照賣方的兩個比率標出名單，數一數裡面有幾個自己人。接著翻開奧斯卡的筆記本，核對他說「在說謊」時有幾成把握。</p>
<a href="docs/statistics/ch2.md">基率、分組比較、概似比的信賴區間 ↗</a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<h3>03　潮線</h3>
<a href="docs/images/table.jpg"><img src="docs/images/table.jpg" width="100%" alt="潮線賭桌與玩家記下的剩牌"></a>
<p>在大賭廳，奧斯卡得把手上的五千籌碼翻成兩萬。換到藍廳，他卻得想辦法輸得體面。</p>
<p>寫一段每手都會重跑的 R，依剩牌算勝率和每百元平均淨利。牌面一變，下一手的注額也得跟著調整。</p>
<a href="docs/statistics/ch3.md">條件機率、期望淨利、凱利比例 ↗</a>
</td>
<td width="50%" valign="top">
<h3>04　兩位阿爾托博士</h3>
<a href="docs/images/ship.jpg"><img src="docs/images/ship.jpg" width="100%" alt="子午線號船艙與撤離動線"></a>
<p>奧斯卡頂著阿爾托博士的名字坐進說明會。真正的博士還在誤點的夜車上，火車卻一站比一站快。</p>
<p>用驗證表追問「三百人零誤報」能證明什麼，重估夜車到站時間，趕在兩位博士碰面前撤離。</p>
<a href="docs/statistics/ch4.md">二項上限、預測區間、對數常態分布 ↗</a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<h3>05　捷徑</h3>
<a href="docs/images/case.jpg"><img src="docs/images/case.jpg" width="100%" alt="白鴿洗衣店外的監視畫面"></a>
<p>白鴿洗衣店樓下停著一輛沒動過的車。辦公室裡，芬克翻出了奧斯卡在藍廳的十二手紀錄。</p>
<p>比較出差次數與訂票紀錄對紅隼分數的解釋力。再逐手回算，照規矩發牌，那晚應該贏幾手？</p>
<a href="docs/statistics/ch5.md">交叉表、迴歸、特徵消融、貝氏更新 ↗</a>
</td>
<td width="50%" valign="top">
<h3>06　子午線</h3>
<a href="docs/images/dinner.png"><img src="docs/images/dinner.png" width="100%" alt="拍賣會上的賓客與投影幕"></a>
<p>船長晚宴即將開席。艾達先得決定五張訂位存根放在哪幾位賓客名下。到了最後一回合，桌上只剩一顆二十面骰。</p>
<p>估計至少兩人被認錯的機率，再把三條退路分給二十個骰面。即使對方知道分配比例，也要盡量降低被攔下的風險。</p>
<a href="docs/statistics/ch6.md">二項分布、資訊量、極小化極大混合策略 ↗</a>
</td>
</tr>
</table>

<a id="statistics"></a>

## 統計分析與現場決策

### 第四章　雨夜趕得上開合橋嗎？

22:25:48，奧斯卡開著借來的車從鹽倉街口出發，要趕在開合橋打開前過去。鹽倉開合橋 22:30 打開，這段路平常開三分鐘。今晚下著雨。

| 夜車段落的 R 終端 | 港區路線預覽 |
|:---:|:---:|
| [![第四章夜車的預測分布、程式與搭檔回報](docs/images/r.jpg)](docs/images/r.jpg) | [![港區地圖與過橋、繞路的選擇](docs/images/port.jpg)](docs/images/port.jpg) |

從 22:25:48 到開橋還有 4.2 分鐘。以對數常態分布估計車程，晴天模型算出的逾時機率只有 **0.04%**。借用鄰港雨夜資料，把車程中位數調成 1.3 倍、對數標準差調成 1.5 倍，機率就升到 **31.06%**。

<details>
<summary>展開 R 程式，重算晴天與雨夜的逾時機率</summary>

```r
p_dry  <- plnorm(4.2, meanlog = log(3),       sdlog = 0.10,       lower.tail = FALSE)
p_rain <- plnorm(4.2, meanlog = log(3 * 1.3), sdlog = 0.10 * 1.5, lower.tail = FALSE)
round(100 * c(dry = p_dry, rain = p_rain), 2)
```

</details>

這三成描述的是車程超過 4.2 分鐘的機率。鄰港的雨夜經驗能否套用到霍芬，還得看前兩段實際車程。繞路能避開這座橋，代價是多花時間。最後一道指令仍由艾達下達。

[查看港區任務](BUILD/game/src/chapters/ch4/tasks.ts)　·　[對照驗算表的 `r5` 列](BUILD/stats_r/sp4_cross_check.csv)　·　[六章分析索引](docs/statistics/README.md)

<a id="production"></a>

## 生成式 AI 如何參與製作

製作人蕭意臻決定每章的統計問題與劇情，逐句改稿、挑圖並試玩。第二輪精修時，Claude 把定稿整理成分場規格與驗收條件，ChatGPT 依設定生成圖像，Claude Code 實作遊戲與驗算程式，Antigravity 在瀏覽器完整試玩並調整介面。

[![前期規格、逐章改稿、圖像與程式並行製作、自動檢查、實機驗收和製作人試玩。未通過時退回修改。](docs/diagrams/production.png)](docs/diagrams/production.svg)

### 從台詞、玩法到實機驗收

| 製作問題 | 怎麼改 | 如何確認 |
|---|---|---|
| **台詞先說出了答案** | 初稿裡，艾達一開口就拆穿了誤報率。製作人把逐句批改的理由整理成 30 條修稿規則，交給 Claude 跨章沿用。 | [定稿](BUILD/game/public/data/ch4_script.json)只讓她說「你先喝一口酒拖一下，我要看這一頁最下面那行小字。」玩家還有機會自己發現樣本數的問題。 |
| **牌桌上的 R 只能用一次** | 第三章把固定題改成玩家自己的程式。Claude Code 將每手的潮線與剩牌傳入同一段 R。 | [分析欄](BUILD/game/src/chapters/ch3/tool.ts)顯示玩家算出的數字，[牌桌](BUILD/game/src/chapters/ch3/core.ts)另依實際牌面結算。記錯牌時，兩者會出現落差。 |
| **橋打開了，車還在上面** | ChatGPT 依港區底圖尺寸重畫透明橋面。整合時另修正開橋時機，等車身離開再切換。 | [港區測試](BUILD/game/src/checks/ch4-harbour.ts)逐格檢查 4,608 組情境，確認三台車都沒有與打開的橋面重疊。 |

[分工、交接與退回修改](docs/development/AI_WORKFLOW.md)　·　[更多實機案例](docs/development/CASE_STUDIES.md)　·　[開發紀錄](docs/development/DEVELOPMENT_LOG.md)

<a id="verification"></a>

## 驗算與試玩

遊戲使用合成資料。瀏覽器裡的 [R 直譯器](BUILD/game/src/rlab/rmini.ts)以 TypeScript 實作，支援任務所需的語法。章末可匯出本局的 `.R` 腳本，在完整的 Base R 環境重跑。

| v1.1.1 驗證紀錄 | 結果 | 範圍 |
|---|---:|---|
| [遊戲檢查](docs/verification/game-checks.txt) | 180 項通過 | 任務、對話分支、評價與互動規則 |
| [Python 單元測試](BUILD/stats_py) | 255 項通過 | 六章統計模型與情境 |
| [Python 與 Base R 交叉比對](docs/verification/statistics.txt) | 5,454 列通過 | 固定輸入下，最大絕對誤差為 4.547 × 10⁻¹³ |

第三、五章有些題目會隨每局牌面改變，不在上面的逐列比對裡。2026-12-22 另用隨機牌局比對遊戲與獨立算法，這兩章的題目每題至少 1,000 個狀態，結果一致。

兩套程式算出相同的數值，也要另外檢查模型假設。第一章的舊稿把兩條相依線索當成獨立，將 A 的機率寫成 0.004。這個錯是製作人在統計審查的討論中抓到的，再請 AI 改用聯合機率，修正後約 0.042。

**第一章試玩**　3 位不同科系的學生都完成了第一章，耗時 18 至 30 分鐘。其中 2 人看不出出站倍率從哪裡來。[第一章筆記](docs/statistics/ch1.md)因此補上倍率與機率的換算。這次觀察只用來找出操作和理解上的困難，尚無法推論學習成效。

[重現驗算](docs/verification/README.md)　·　[驗算流程圖](docs/diagrams/verification.svg)　·　[資料指紋](docs/verification/data.sha256)

<a id="art"></a>

## 美術與互動

霍芬的雨夜以墨藍與灰青為主，暖光留給桌燈下的紙張、手和骰子。第六章裡，滑鼠按住骰子，手腕會微微往回收。鬆手後，骰子落在木桌上，停穩才亮出對應的路線。

| 按住，決定出手的方向 | 鬆手，等待骰面停穩 |
|:---:|:---:|
| ![艾達手中的紅色二十面骰與拖曳方向](docs/images/drag.jpg) | ![骰子在桌面滾動](docs/images/roll.jpg) |

拖曳的方向和力道會改變骰子的動作。走哪條路的機率，早在分配骰面時就決定了。

[艾達角色設定稿](docs/art/ada.png)　·　[美術設定與色票](docs/art/README.md)　·　[圖像製作流程](docs/development/ART_DIRECTION.md)　·　[骰子互動的修改過程](docs/development/CASE_STUDIES.md)

## 技術架構

React 與 TypeScript 管理遊戲狀態，Web Audio 即時合成配樂、環境音與互動音效，three.js 繪製 2304 室的 2.5D 場景，Vite 將遊戲打包成靜態網站。生成式 AI 用於開發，遊戲執行時由章節資料與程式決定結果。

[系統架構與資料流](docs/development/ARCHITECTURE.md)

<a id="start"></a>

## 本機執行

使用 Node.js 24 與 npm（22 版也測過），在專案根目錄執行以下指令。

```sh
cd BUILD/game
npm ci
npm run dev
```

開啟終端顯示的本機網址。在同一目錄執行檢查和正式建置。

```sh
npm run check
npm run typecheck
npm run build
npm run preview
```

將 `BUILD/game/dist/` 完整部署至靜態網站即可遊玩。直接雙擊 HTML 可能導致瀏覽器阻擋資料讀取。

## 專案結構

| 目錄 | 內容 |
|---|---|
| [BUILD/game](BUILD/game) | 遊戲前端、引擎、內建終端、音效與美術資產 |
| [BUILD/contracts](BUILD/contracts) | 六章劇本與素材清單 |
| [BUILD/stats_py](BUILD/stats_py) · [BUILD/stats_r](BUILD/stats_r) | 模型、驗算腳本與交叉表 |
| [docs/game](docs/game) · [docs/art](docs/art) | 遊玩指南、預覽與美術設定 |
| [docs/development](docs/development) · [docs/diagrams](docs/diagrams) | 製作紀錄與流程圖 |
| [docs/statistics](docs/statistics) · [docs/verification](docs/verification) | 各章分析、重現指令與測試紀錄 |

## 製作資訊

**蕭意臻**　獨立企劃與製作，與生成式 AI 協作完成。

[版本紀錄](CHANGELOG.md)　·　[授權與第三方素材](LICENSE)　·　[回到遊戲](https://itzel0115.github.io/Confidence-Interval/)
