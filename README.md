[![信賴區間｜點選遊戲主畫面開始遊玩](docs/images/title.png)](https://itzel0115.github.io/Confidence-Interval/)

<div align="center">

# 信賴區間　｜　Confidence Interval

**Operation Meridian**　·　單人諜報推理遊戲

[**▶ 線上遊玩**](https://itzel0115.github.io/Confidence-Interval/)　 · 　[25 秒實機畫面預覽](docs/game/preview.mp4)　 · 　[開發文件](docs/development/AI_WORKFLOW.md)　 · 　[版本紀錄](CHANGELOG.md)

![v1.0.0](https://img.shields.io/badge/version-1.0.0-8b3531?style=flat-square) ![Web](https://img.shields.io/badge/Web-繁體中文-263c4b?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-React-315d73?style=flat-square) ![Statistics](https://img.shields.io/badge/Python-Base_R-386557?style=flat-square)

[遊戲玩法](#gameplay)　·　[人物](#cast)　·　[章節](#chapters)　·　[統計分析](#statistics)　·　[驗證](#verification)　·　[AI 協作](#production)　·　[美術](#art)　·　[本機執行](#start)

</div>

## 故事背景

港口城市霍芬，中央車站。第四處的外勤探員正在月台上跟蹤一名旅客。列車進站前，總部負責通訊的分析師突然倒下，隔壁座位的同事接過了耳機。

這次臨時換班牽出了一份名單。名單來自一套號稱能從普通旅客中辨認出情報員的系統。幾天後，這套系統將在豪華郵輪「子午線號」上公開展示，受邀的買家也將登船。

《信賴區間》以總部分析師的視角展開。外勤探員看得見現場的人，總部握有他們的紀錄。兩人透過一條通訊線路合作，從月台一路追查到海上的私人拍賣會。

![霍芬港的子午線號](BUILD/game/public/assets/illustrations/il_sp2_01_meridian_ship.png)

**單人遊玩　／　繁體中文　／　六章與尾聲　／　瀏覽器執行**

建議使用電腦、鍵盤與滑鼠，視窗至少 1280 × 720。從「開始值班」進入第一章，或在「檔案室」選章。遊玩無須安裝 R、Python 或登入 AI 服務。

<a id="gameplay"></a>

## 遊戲玩法

### 2304 室的值班席

工作站把現場影像、分析終端與耳機通訊排在同一個畫面。列車還有多久進站、哪一名旅客值得跟蹤，都要在這裡作出判斷。外勤搭檔收到指令後，新的回報會改變下一步能查到的資料。

![第一章，對照月台畫面、列車資料與外勤回報](docs/images/station.jpg)

### 翻查檔案，核對口供

| 桌上卷宗 | 港區情報牆 |
|:---|:---|
| ![桌上的紅隼卷宗](docs/images/early.jpg) | ![港區地圖與便條](docs/images/wall.jpg) |
| 翻閱附件，對照旅客資料與手寫便條。 | 把分散的地點和時間釘回地圖，找出說法裡的矛盾。 |

### 程式分析與現場行動

內建的 R 終端提供程式積木與自由輸入。執行後可查看數值和圖表，再決定如何回覆搭檔。章末可匯出本章的 `.R` 腳本。

| 牌局推算 | 風險與路線 |
|:---|:---|
| ![翻牌與剩餘牌組](docs/images/table.jpg) | ![港區道路與開橋預測](docs/images/port.jpg) |
| 記下已經翻開的牌，調整下一手的方向和金額。 | 比較繞路的時間和等橋的風險，替外勤安排撤離路線。 |

分配策略後，部分行動仍由隨機事件決定。章末紀錄會保留行動選擇和現場結果，方便回看。

<a id="cast"></a>

## 人物設定

![艾達早期設定稿，包含三視圖、表情與隨身物件](docs/art/ada.png)

*艾達・柯倫　／　早期角色設定稿*

<table>
<tr><td width="33%" valign="top" align="center"><img width="128" src="BUILD/game/public/assets/portraits/bust_ada_calm.png" alt="艾達"><br><b>艾達</b>　情報分析師<p align="left">臨時接手 2304 室的值班席，負責分析資料、指揮現場行動。</p></td><td width="33%" valign="top" align="center"><img width="128" src="BUILD/game/public/assets/portraits/portrait_oscar_calm.png" alt="奧斯卡"><br><b>奧斯卡</b>　外勤探員<p align="left">前飯店首席禮賓，習慣從一個人的穿著和舉止讀出端倪。</p></td><td width="33%" valign="top" align="center"><img width="128" src="BUILD/game/public/assets/portraits/portrait_teodor_phone.png" alt="提奧多"><br><b>提奧多</b>　資深分析師<p align="left">奧斯卡的老搭檔，工作站旁留著他寫給後輩的便條。</p></td></tr>
<tr><td width="33%" valign="top" align="center"><img width="128" src="BUILD/game/public/assets/portraits/portrait_milo.png" alt="米洛"><br><b>米洛</b>　技術支援<p align="left">負責維持通訊，在斷訊時協助總部追查訊號。</p></td><td width="33%" valign="top" align="center"><img width="128" src="BUILD/game/public/assets/portraits/portrait_fink.png" alt="芬克"><br><b>芬克</b>　情報主管<p align="left">審查行動計畫，決定哪些風險值得承擔。</p></td><td width="33%" valign="top" align="center"><img width="128" src="BUILD/game/public/assets/portraits/portrait_rainer.png" alt="賴納"><br><b>賴納</b>　第四處處長<p align="left">統籌情報工作，協調總部與外勤的行動。</p></td></tr>
</table>

在遊戲中按 **N** 翻閱「艾達的筆記本」。隨著調查推進，筆記本會新增人物與關係紀錄。

<a id="chapters"></a>

## 六個章節

| 01　換座 | 02　紅隼名單 |
|:---|:---|
| ![換座實機畫面](docs/images/station.jpg)<br><br>月台上有三名旅客。原本負責通訊的分析師突然倒下，接替他的人只剩一班車的時間。 | ![紅隼名單實機畫面](docs/images/files.jpg)<br><br>一份旅客名單送到第四處。翻過人事檔案，名單上的幾張臉愈看愈熟悉。 |

| 03　潮線 | 04　兩位阿爾托博士 |
|:---|:---|
| ![潮線實機畫面](docs/images/table.jpg)<br><br>賭桌上的牌一張張翻開。搭檔得在下一輪發牌前決定押哪一邊，又該押多少。 | ![兩位阿爾托博士實機畫面](docs/images/ship.jpg)<br><br>子午線號正在舉行私人發表會。台上的旅客辨識系統接受質疑，岸上的夜車也在追回誤點。 |

| 05　捷徑 | 06　子午線 |
|:---|:---|
| ![捷徑實機畫面](docs/images/case.jpg)<br><br>從船上帶回的資料攤滿辦公桌。分析師逐欄核對分數，也重新翻出先前留下的牌局紀錄。 | ![子午線實機畫面](docs/images/dinner.png)<br><br>拍賣會賓客陸續入席。從座次安排到最後一場隔海對局，第四處得把計畫交到現場執行。 |

[遊玩指南與章節回顧](docs/game/README.md)

<a id="statistics"></a>

## 統計分析與決策

第一章中，兩條線索可能都來自同一個行為。若把它們當作獨立證據，對目標的把握就會被高估。到了第三章，一張牌被翻開後，牌盒裡剩下的組合也跟著改變。各章的分析方法取決於現場能取得什麼資料。

| 章節與分析筆記 | 方法 | 行動 |
|---|---|---|
| [01　換座](docs/statistics/ch1.md) | 概似比、貝氏更新 | 追蹤目標，辨認相依證據 |
| [02　紅隼名單](docs/statistics/ch2.md) | 基率、t 信賴區間、分組比較 | 估算名單規模，核對判讀紀錄 |
| [03　潮線](docs/statistics/ch3.md) | 條件機率、期望值、精確檢定 | 根據剩餘牌組調整下注 |
| [04　兩位阿爾托博士](docs/statistics/ch4.md) | 二項上限、ROC、時間預測 | 評估辨識系統與撤離路線 |
| [05　捷徑](docs/statistics/ch5.md) | 迴歸、特徵消融、敏感度分析 | 檢查模型依賴哪些特徵 |
| [06　子午線](docs/statistics/ch6.md) | 期望損失、平滑估計、混合策略 | 安排座次、分配各路線機率 |

![遊戲內 R 分析終端與參考資料](docs/images/r.jpg)

瀏覽器以 [TypeScript 直譯器](BUILD/game/src/rlab/rmini.ts)執行任務所需的 R 語法子集。完整腳本可在本機 Base R 重跑。遊戲採用虛構人物與合成資料，第三章留下的牌局紀錄還會在第五章用到。

<a id="verification"></a>

## 統計驗證

[![Python 與 Base R 驗算流程](docs/diagrams/verification.png)](docs/diagrams/verification.svg)

| v1.0.0 | 驗證結果 |
|---|---|
| [遊戲邏輯與素材](docs/verification/game-checks.txt) | 159 項通過 |
| [Python 單元測試](BUILD/stats_py) | 255 項通過 |
| [Base R 獨立驗算](docs/verification/statistics.txt) | 六章共 5,454 列，最大絕對誤差 4.547 × 10⁻¹³ |

兩套程式以相同輸入獨立計算，逐列檢查鍵值與數值。模型假設是否符合情境，仍需回到各章資料與規則判讀。

[重現指南](docs/verification/README.md)　·　[統計原始碼索引](docs/statistics/README.md)　·　[資料指紋](docs/verification/data.sha256)

<a id="production"></a>

## 生成式 AI 協作

製作人先決定每一場戲要讓玩家做什麼，再與 AI 一起發展劇本、統計任務、畫面和程式。各項成果經過試讀、驗算與實機試玩後才納入遊戲。

[![製作人與 AI 協作流程，點圖查看向量版](docs/diagrams/production.png)](docs/diagrams/production.svg)

| 參與者 | 工作 |
|---|---|
| 蕭意臻 | 原始企劃、敘事與玩法決策、美術指導、統計審核、試玩與定稿 |
| ChatGPT | 世界觀與劇本協作、互動提案、角色與場景圖像生成 |
| Claude Code | 遊戲程式、模型實作、跨章整合與測試 |
| Antigravity | 介面與動態演出、音效、試玩問題修正 |
| Codex | 程式與資料驗證、建置、發行與技術文件 |

例如第六章的二十面骰，最初只能透過面板操作。後來加入按住、拖曳與鬆手投擲，並把動作表現和點數抽樣分開。拖曳力道能改變骰子的落點，無法提高擲出特定點數的機率。

| 初版操作面板 | 拖曳投擲 |
|:---:|:---:|
| ![初版骰子](docs/images/before.jpg) | ![拖曳瞄準](docs/images/drag.jpg) |

[協作方式](docs/development/AI_WORKFLOW.md)　·　[三個製作案例](docs/development/CASE_STUDIES.md)　·　[開發紀錄](docs/development/DEVELOPMENT_LOG.md)

<a id="art"></a>

## 美術設計

以冷戰時期的間諜電影為視覺參考。港口與辦公室以墨藍和灰青為主，桌燈照亮紙張與手部，酒紅色留給卷宗、印章和需要注意的物件。

| 角色與光線 | 物件與材質 |
|:---:|:---:|
| ![處長室內的雙人對話](docs/images/talk.jpg) | ![木桌上翻滾的酒紅色骰子](docs/images/dice.jpg) |

[美術設定與色票](docs/art/README.md)　·　[圖像製作流程](docs/development/ART_DIRECTION.md)　·　[資產清單](BUILD/contracts/ASSET_MANIFEST.json)

## 技術架構

React 與 TypeScript 管理章節狀態、通訊與操作。Vite 將遊戲打包為靜態網站，Web Audio 負責環境聲與互動音效。Python 和 Base R 用於開發與驗算，正式遊戲直接讀取隨附的資料檔。

[系統架構與資料流](docs/development/ARCHITECTURE.md)

<a id="start"></a>

## 本機執行

使用 Node.js 24 與 npm，在專案根目錄執行以下指令。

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
