<div align="center">

# 信賴區間　｜　Confidence Interval

**一款用 R 分析情報、支援外勤搭檔的諜報推理遊戲**

[**▶ 線上遊玩**](https://itzel0115.github.io/Confidence-Interval/)　·　[25 秒預覽](docs/game/preview.mp4)　·　[六章統計](#statistics)　·　[生成式 AI 協作](#production)　·　[驗算與試玩](#verification)　·　[本機執行](#start)

</div>

<a id="gameplay"></a>

霍芬港，22:25:48。奧斯卡帶著一份驗證資料駛離碼頭，後面的黑車也亮起了車燈。前方的鹽倉開合橋將在 22:30 打開。這段路平常開三分鐘，今晚下著雨。

玩家扮演第四處 2304 室的分析師艾達・柯倫，與外勤搭檔奧斯卡一起調查一套號稱能從旅客中認出情報員的系統「紅隼」。艾達在工作站聽取回報、寫 R、比較選項，再透過耳機告訴奧斯卡下一步怎麼走。判斷失準，故事仍會繼續，路線、時間和章末評價也會跟著改變。

**繁體中文 · 六章與尾聲 · 單人瀏覽器遊戲**　建議使用電腦與 1280 × 720 以上視窗。從「開始值班」進入第一章，或在「檔案室」直接選章。遊玩時無須安裝 R 或登入 AI 服務。

<a id="chapters"></a>
<a id="statistics"></a>

## 六章裡的統計決策

點選章名可查看該章的公式、Base R 範例、模型原始碼與驗算資料。筆記含解題細節。

<table>
<thead><tr><th width="20%">章節</th><th width="29%">現場的問題</th><th width="51%">分析方法與操作</th></tr></thead>
<tbody>
<tr><td valign="top"><a href="docs/statistics/ch1.md">01　換座</a></td><td valign="top">月台上有三名旅客，奧斯卡該跟誰？</td><td valign="top"><strong>概似比、貝氏更新、相依證據</strong><br>把新線索換成倍率，更新三人的機率。閘口與鞋子可能指向同一個行為，得回到原始權重合併計算。</td></tr>
<tr><td valign="top"><a href="docs/statistics/ch2.md">02　紅隼名單</a></td><td valign="top">紅隼每週交出的名單裡，有幾成真是情報員？</td><td valign="top"><strong>基率、t 信賴區間、分組比較</strong><br>從十二週資料估計名單的長期平均，再翻開搭檔的判讀紀錄，分組核對他說「在說謊」有多準。</td></tr>
<tr><td valign="top"><a href="docs/statistics/ch3.md">03　潮線</a></td><td valign="top">下一張牌會高過潮線嗎？這一手值得押多少？</td><td valign="top"><strong>條件機率、期望淨利、凱利比例</strong><br>用剩餘牌數寫一段 R，每手重跑。把賠率與平潮損失算進去，再比較各檔注額。</td></tr>
<tr><td valign="top"><a href="docs/statistics/ch4.md">04　兩位阿爾托博士</a></td><td valign="top">300 人零誤報，足以支持賣方的保證嗎？離港時還趕得上過橋嗎？</td><td valign="top"><strong>二項上限、預測區間、對數常態分布</strong><br>讀驗證表的小字，替奧斯卡準備提問。沿途用夜車誤點和雨夜車程重估撤離時間。</td></tr>
<tr><td valign="top"><a href="docs/statistics/ch5.md">05　捷徑</a></td><td valign="top">紅隼憑什麼給出高分？藍廳那十二手又有多反常？</td><td valign="top"><strong>交叉表、迴歸、特徵消融、貝氏更新</strong><br>比較出差次數與訂票紀錄對分數的解釋力，再讀回第三章的牌局，逐手算出公平發牌下應贏幾手。</td></tr>
<tr><td valign="top"><a href="docs/statistics/ch6.md">06　子午線</a></td><td valign="top">怎麼安排晚宴座次？對手能守住一扇門，搭檔該走哪一扇？</td><td valign="top"><strong>二項分布、資訊量、極小化極大混合策略</strong><br>估計至少兩人被誤認的機率。最後把三條退路分給二十面骰，壓低對手選擇最佳攔截位置時的風險。</td></tr>
</tbody>
</table>

### 第四章實例　雨夜趕得上開合橋嗎？

| 夜車段落的 R 終端 | 港區路線預覽 |
|:---:|:---:|
| [![第四章夜車的預測分布、程式與搭檔回報](docs/images/r.jpg)](docs/images/r.jpg) | [![港區地圖與過橋、繞路的選擇](docs/images/port.jpg)](docs/images/port.jpg) |

從 22:25:48 到開橋還有 4.2 分鐘。以對數常態分布估計車程，晴天模型算出的逾時機率只有 **0.04%**。借用鄰港雨夜資料，把車程中位數調成 1.3 倍、對數標準差調成 1.5 倍，機率就升到 **31.06%**。

```r
p_dry  <- plnorm(4.2, meanlog = log(3),       sdlog = 0.10,       lower.tail = FALSE)
p_rain <- plnorm(4.2, meanlog = log(3 * 1.3), sdlog = 0.10 * 1.5, lower.tail = FALSE)
round(100 * c(dry = p_dry, rain = p_rain), 2)
```

這三成描述的是車程超過 4.2 分鐘的機率。鄰港的雨夜經驗能否套用到霍芬，還得看前兩段實際車程。繞路能避開這座橋，代價是多花時間。最後一道指令仍由艾達下達。

[查看港區任務](BUILD/game/src/chapters/ch4/tasks.ts)　·　[對照驗算表的 `r5` 列](BUILD/stats_r/sp4_cross_check.csv)　·　[六章分析索引](docs/statistics/README.md)

<a id="production"></a>

## 生成式 AI 如何參與製作

製作人蕭意臻決定每章的統計問題與劇情，逐句改稿、挑圖並試玩。第二輪精修時，Claude 把定稿整理成分場規格與驗收條件，ChatGPT 依設定生成圖像，Claude Code 實作遊戲與驗算程式，Antigravity 在瀏覽器完整試玩並調整介面。Codex 協助發行前的重建、檢查與文件整理。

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

| v1.0.0 驗證紀錄 | 結果 | 範圍 |
|---|---:|---|
| [遊戲檢查](docs/verification/game-checks.txt) | 159 項通過 | 任務、對話分支、評價與互動規則 |
| [Python 單元測試](BUILD/stats_py) | 255 項通過 | 六章統計模型與情境 |
| [Python 與 Base R 交叉比對](docs/verification/statistics.txt) | 5,454 列通過 | 固定輸入下，最大絕對誤差為 4.547 × 10⁻¹³ |

第三、五章有些題目會隨每局牌面改變，尚未全部納入逐列比對。兩套程式算出相同的數值，也要另外檢查模型假設。例如第一章若把同源線索算兩次，兩套程式可能一起高估證據。

**第一章試玩**　3 位不同科系的學生都完成了第一章，耗時 18 至 30 分鐘。其中 2 人看不出出站倍率從哪裡來。[第一章筆記](docs/statistics/ch1.md)因此補上倍率與機率的換算。這次觀察只用來找出操作和理解上的困難，尚無法推論學習成效。

[重現驗算](docs/verification/README.md)　·　[驗算流程圖](docs/diagrams/verification.svg)　·　[資料指紋](docs/verification/data.sha256)

<a id="cast"></a>
<a id="art"></a>

## 遊玩與製作資料

[遊玩指南與人物](docs/game/README.md)　·　[美術設定與色票](docs/art/README.md)　·　[圖像製作流程](docs/development/ART_DIRECTION.md)　·　[系統架構與資料流](docs/development/ARCHITECTURE.md)

React 與 TypeScript 管理遊戲狀態，Web Audio 處理環境音與互動音效，Vite 將遊戲打包成靜態網站。生成式 AI 用於開發，遊戲執行時由章節資料與程式決定結果。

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
