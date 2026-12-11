# PUBLIC DATA RESEARCH — 候選公開資料來源查證

> 狀態：研究紀錄。各筆的事實狀態見每筆的「查核狀態」欄；採用與否的建議為 **PROPOSED**。
> **查核日期：2026-12-08**（全部條目同一天查核）。
> **沒有下載任何資料集。** 只開啟說明頁、授權頁與詮釋資料頁。對外查詢未帶任何專案或個人資訊。

## 查證方法與限制（請先讀）

1. 每筆的事實來自本次實際開啟的頁面。開不了的頁面如實記錄卡在哪。
2. 頁面內容是透過擷取工具讀取後摘出的。**引號內的「原文關鍵句」是工具回傳的摘錄，可能被截短。** 正式寫進報告或授權清單前，請使用者親自開頁核對一次原句。
3. 「白話說明」是我對授權條件的理解，不是法律意見。
4. 查核狀態三級：**已開頁確認**（官方頁面開啟成功且讀到相關內容）／**部分確認**（開到部分頁面，授權或涵蓋期間等關鍵項沒讀到）／**僅見於搜尋結果**（官方頁面沒開成功）。
5. 只列彙總型、不可識別真實個人的資料。有識別性疑慮的來源會寫明並建議不用。

---

## 一、歷史天氣

### 1. Open-Meteo Historical Weather API

| 項目 | 內容 |
|---|---|
| 官方網址 | 說明：`https://open-meteo.com/en/docs/historical-weather-api`；授權：`https://open-meteo.com/en/licence`；條款：`https://open-meteo.com/en/terms` |
| 提供單位 | Open-Meteo（底層為再分析資料：ERA5、ERA5-Land、ECMWF IFS、CERRA 等） |
| 涵蓋期間 | ERA5 自 1940 年起；ERA5-Land 自 1950；IFS 自 2017；CERRA 為歐洲 1985 至 2021 年 6 月 |
| 空間解析度 | ERA5 0.25°（約 25 公里）；ERA5-Land 0.1°（約 11 公里）；IFS 9 公里；CERRA 5 公里 |
| 主要變數 | 逐時：2 公尺氣溫、相對濕度、降水、降雨、降雪、天氣代碼、氣壓、雲量、10 公尺風速風向與陣風等。逐日：最高／最低／平均氣溫、降水總量、降雨總量、降水時數、最大風速等 |
| 更新頻率 | ERA5 系列每日更新、延遲約 5 天 |
| 格式 | JSON（預設）；頁面另提供 CSV、XLSX 下載連結 |
| 授權原文關鍵句 | 授權頁：「API data are offered under Attribution 4.0 International (CC BY 4.0)」；「You must include a link next to any location Open-Meteo data are displayed」；範例標示「Weather data by Open-Meteo.com」。條款頁：免費 API 限「Less than 10'000 API calls per day, 5'000 per hour and 600 per minute」；非商業定義「Non-commercial use is defined as elaborated by creative commons.」說明頁另有「Generated using Copernicus Climate Change Service information 2022.」 |
| 白話說明 | 學生的公開非營利專題可用，免金鑰。**需要姓名標示**並在顯示資料處附連結。CC BY 4.0 允許再散布與改作，只要標示來源並註明是否修改。底層各氣象機構另有各自授權（授權頁列出），採用時把 Copernicus 的聲明一併放上較穩妥 |
| 資料品質觀察 | 再分析資料是模式格點值，不是測站實測；無缺值、時間連續，這是優點也是限制——港口城市的局部降雨可能被 11–25 公里格點抹平。頁面未提供逐格點的誤差資訊 |
| 適用玩法 | 奧斯塔文雨日序列（氣氛）；擴充：M4 的無關變數 |
| 需要的前處理 | 選定座標與年份；取 6/1–10/14 的逐日降水總量；訂一個「雨日」門檻（例如某毫米數以上，門檻要記錄）；只留日期與雨／無雨兩欄 |
| 使用限制 | 免費 API 僅限非商業；有呼叫次數上限（本專案只需一次請求）；不可把真實地名帶進遊戲 |
| 查核狀態 | **已開頁確認**（說明頁、授權頁、條款頁皆開啟成功。註：`/en/license` 拼法回傳空白頁，正確路徑為 `/en/licence`） |

### 2. Meteostat

| 項目 | 內容 |
|---|---|
| 官方網址 | 授權：`https://meteostat.net/docs/license`（原 `dev.meteostat.net/license` 會轉址到此） |
| 提供單位 | Meteostat；頁尾載明「Weather data provided by NOAA, Deutscher Wetterdienst and Environment Canada.」，並聲明自身「does not own any meteorological data」 |
| 涵蓋期間 | 本次未讀到（未開啟資料涵蓋說明頁） |
| 主要變數 | 本次未讀到 |
| 更新頻率／格式 | 本次未讀到 |
| 授權原文關鍵句 | 「Creative Commons Attribution 4.0 International (CC BY 4.0)」；「You must give credit to Meteostat and its meteorological data providers.」；範例標示「Source: Meteostat, Deutscher Wetterdienst」 |
| 白話說明 | 可用於公開學生專題；可再散布、可改作；**需標示 Meteostat 與其上游氣象單位**。頁面另註明：此授權只適用 Meteostat 轉散布的資料；透過其 Python 套件直接向氣象機構抓的資料，適用該機構自己的條款 |
| 資料品質觀察 | 測站觀測彙整，預期會有缺值與測站間品質差異；本次未實際檢視 |
| 適用玩法 | 同第 1 筆，作為測站實測的替代來源 |
| 需要的前處理 | 選測站、補缺或標記缺值、轉雨日 |
| 使用限制 | 姓名標示要包含上游單位，須先確認所選測站的上游是誰 |
| 查核狀態 | **部分確認**（授權頁已開啟；涵蓋期間、變數、格式未確認 → NEEDS_VERIFICATION） |

### 3. NOAA NCEI — Global Historical Climatology Network Daily（GHCN-Daily）

| 項目 | 內容 |
|---|---|
| 官方網址 | 產品頁：`https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily`；讀我檔：`https://www.ncei.noaa.gov/pub/data/ghcn/daily/readme.txt`；詮釋資料：`https://www.ncei.noaa.gov/metadata/geoportal/rest/metadata/item/gov.noaa.ncdc:C00861/html` |
| 提供單位 | 美國國家海洋暨大氣總署（NOAA）國家環境資訊中心（NCEI） |
| 涵蓋期間 | 各測站不一：「varies from less than one year to more than 175 years」；詮釋資料頁標示 1880-01-01 至今 |
| 規模 | 「more than 100,000 stations in 180 countries and territories」 |
| 主要變數 | 五個核心要素：PRCP 降水（0.1 毫米）、SNOW 降雪、SNWD 積雪深、TMAX、TMIN（0.1 °C） |
| 更新頻率 | 每日更新；每週末重建整個資料集 |
| 格式 | 每站一個定寬純文字檔（.dly）：每列是一站一個月一個要素，後接 31 天的數值與三個旗標；缺值為 -9999。另有全站打包檔。可經 HTTPS 或 Climate Data Online 取得 |
| 授權原文關鍵句 | 產品頁與讀我檔**沒有明示授權條款**。詮釋資料頁的使用限制為免責與適用性提醒：「NOAA and NCEI cannot provide any warranty as to the accuracy, reliability, or completeness of furnished data.」並要求引用：Menne et al. (2012), J. Atmos. Oceanic Technol., 29, 897–910，以及資料集 DOI 10.7289/V5D21VHZ（註明版本與取用日期） |
| 白話說明 | 頁面沒有寫限制再利用的條款，只要求引用。美國聯邦機構資料一般被視為可自由使用，但**本次沒有在官方頁面讀到這句話**，故授權一欄標 NEEDS_VERIFICATION。讀我檔提到部分非洲國家資料曾被「quarantined」後經該國氣象單位同意釋出，表示非美國測站的權利狀況可能不同 |
| 資料品質觀察 | 官方明說「GHCNd does not contain adjustments for biases」；有品質旗標可篩；測站紀錄長短與完整度差異大 |
| 適用玩法 | 同第 1 筆（測站實測的雨日） |
| 需要的前處理 | 最重：選站、解析定寬格式、依旗標過濾、處理缺值 |
| 使用限制 | 需引用；非美國測站的再散布條件未確認 |
| 查核狀態 | **已開頁確認**（資料內容）；授權條款 **NEEDS_VERIFICATION** |

### 4. 中央氣象署（CODiS 氣候觀測資料查詢服務／氣象資料開放平臺）

| 項目 | 內容 |
|---|---|
| 官方網址 | CODiS：`https://codis.cwa.gov.tw/StationData`；開放平臺：`https://opendata.cwa.gov.tw/`；網站開放宣告：`https://www.cwa.gov.tw/V8/C/information.html` |
| 提供單位 | 交通部中央氣象署 |
| 涵蓋期間／變數／格式 | **本次未能讀到**。CODiS 頁面為動態載入，擷取到的只有測站清單標題與頁尾；開放平臺的使用說明頁（`/devManual/insrtuction`）只回傳網站標題 |
| 授權原文關鍵句 | CODiS 頁尾：「中央氣象署版權所有｜使用時應註明出處」。氣象署網站開放宣告：「以無償、非專屬、得由使用者再授權之方式提供公眾使用」；「然使用時應註明出處。」 |
| 白話說明 | 氣象署網站上的資料可免費利用、可再授權，但要註明出處。**此宣告是針對氣象署全球資訊網**；CODiS 與開放平臺上的資料集是否適用同一宣告或「政府資料開放授權條款－第 1 版」，本次沒有在該平臺頁面上直接讀到。搜尋結果顯示政府資料開放平臺上氣象署資料集多標示後者，且大量下載需在開放平臺申請會員（僅見於搜尋結果） |
| 資料品質觀察 | 未檢視 |
| 適用玩法 | 雨日序列（若想用台灣港口城市當原型） |
| 需要的前處理 | 未知（取決於下載格式） |
| 使用限制 | 可能需註冊會員與授權碼（未確認）；台灣地名須完全不進遊戲 |
| 查核狀態 | **部分確認**（網站開放宣告與 CODiS 頁尾已開頁確認；資料內容與平臺條款 NEEDS_VERIFICATION，卡在頁面需執行腳本才顯示內容） |

---

## 二、城市逐日／逐時計數（M4 無線電基線的形狀來源）

### 5. UCI Machine Learning Repository — Bike Sharing（資料集 275）

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://archive.ics.uci.edu/dataset/275/bike+sharing+dataset` |
| 提供單位 | UCI Machine Learning Repository；捐贈者 Hadi Fanaee-T（2013-12-19 捐贈） |
| 涵蓋期間 | 2011、2012 兩年 |
| 主要變數 | dteday 日期、season、yr、mnth、hr（僅逐時檔）、holiday、weekday、workingday、weathersit（1–4 級天氣）、temp、atemp、hum、windspeed（皆為正規化值）、casual、registered、cnt（總租借次數） |
| 規模 | 頁面標示 17,389 筆、無缺值；檔案 `hour.csv`、`day.csv`、`Readme.txt` |
| 更新頻率 | 靜態，不更新 |
| 格式 | CSV |
| 授權原文關鍵句 | 「This dataset is licensed under a Creative Commons Attribution 4.0 International (CC BY 4.0) license.」建議引用：Fanaee-T, H. (2013). Bike Sharing [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C5W894 |
| 白話說明 | 可用於公開學生專題；可再散布、可改作；**需姓名標示**（照建議引用格式即可） |
| 資料品質觀察 | 已是整理過的教學資料：無缺值、天氣欄位已正規化。優點是省事；缺點是「太乾淨」，且頁面自己標的特徵數（13）與變數說明（17）不一致，使用時以檔案實際欄位為準。底層來源為 Capital Bikeshare 系統，假日取自華盛頓特區政府假日表 |
| 適用玩法 | M4 擴充：逐日計數的星期／假日型態與過度離散；因為自帶天氣與假日欄，最適合示範「哪些因素該進基線」 |
| 需要的前處理 | 取連續 136 天的一段；扣除季節趨勢；縮放到本作量級；2011–2012 的星期與本作曆法不同，需以「星期幾」而非日期對齊 |
| 使用限制 | 是真實城市的資料，遊戲內不得出現來源城市；計數是租借次數，與「無線電短發」只在統計形狀上類比 |
| 查核狀態 | **已開頁確認** |

### 6. Capital Bikeshare System Data（原始旅次資料）

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://capitalbikeshare.com/system-data`；授權：`https://capitalbikeshare.com/data-license-agreement` |
| 提供單位 | Capital Bikeshare（營運方） |
| 涵蓋期間 | 頁面稱「from our first trip to today」，未列確切起訖 |
| 主要變數 | 逐筆旅次：時長、起訖時間、起訖站名與站號、車輛編號、會員類型 |
| 更新頻率 | 「Each month, we publish downloadable files of Capital Bikeshare trip data.」 |
| 格式 | 頁面只說可下載，未寫格式 |
| 授權原文關鍵句 | 授予「non-exclusive, royalty-free, limited, perpetual license to access, reproduce, analyze, copy, modify」；禁止「Host, stream, publish, distribute, sublicense, or sell the Data as a stand-alone dataset」；禁止「Attempt to correlate the Data with names, addresses, or other information of customers or Members of Bikeshare」；營運方得「terminate this Agreement at any time and for any reason」 |
| 白話說明 | 可以分析、可以把結果放進非商業的報告；**不可把資料本身當獨立資料集放上公開的 GitHub repo**。課程要求 repo 含資料與可重建流程，這一條直接衝突。不要求姓名標示，但不得暗示獲其背書 |
| 資料品質觀察 | 已移除員工旅次、測試站旅次、短於 60 秒的旅次 |
| 適用玩法 | 理論上同第 5 筆，可自行彙總成逐日次數 |
| 需要的前處理 | 逐筆彙總成逐日；資料量大 |
| 使用限制 | 逐筆旅次有車輛編號與起訖站，屬行為軌跡資料，雖無姓名仍有再識別疑慮；再散布受限 |
| 查核狀態 | **已開頁確認**。**建議不採用**：第 5 筆是同一系統、已彙總、授權更寬的版本 |

### 7. 西雅圖市 — Fremont Bridge 自行車計數器

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://data.seattle.gov/Transportation/Fremont-Bridge-Bicycle-Counter/65db-xm6k`（本頁內容為動態載入，未能直接讀到）；改由 Data.gov 目錄頁 `https://catalog.data.gov/dataset/fremont-bridge-bicycle-counter` 與該資料集的詮釋資料端點（`data.seattle.gov/api/views/65db-xm6k.json`）讀取 |
| 提供單位 | City of Seattle（詮釋資料 attribution） |
| 涵蓋期間 | 2012 年 10 月起；目錄頁顯示最後修改 2026-10-14 |
| 主要變數 | 日期時間、橋上人行／自行車道總計、西側與東側通道各自的計數。「The count fields represent the total bicycles detected during the specified one hour period.」 |
| 更新頻率 | 詮釋資料標示每月 |
| 格式 | CSV、JSON、XML |
| 授權原文關鍵句 | 詮釋資料的授權欄為「Public Domain」（licenseId: PUBLIC_DOMAIN），無其他條款；Data.gov 目錄頁上未顯示授權欄 |
| 白話說明 | 標示為公有領域：可用於公開專題、可再散布、**不要求姓名標示**（仍建議註明來源以符合課程的來源揭露要求）。授權資訊只在詮釋資料端點讀到，建議使用者開資料集頁面再確認一次 |
| 資料品質觀察 | 感應線圈計數，不分方向（「Direction of travel is not specified」）；標題含「Scooter」而描述只講自行車、欄位名與描述中的 NB／SB 對不上——文件本身有不一致，代表多年來設備或欄位有變動，使用前要看清楚所選期間的欄位定義。預期有儀器故障造成的零值或缺值（未檢視資料，NEEDS_VERIFICATION） |
| 適用玩法 | M4 擴充的首選形狀來源：逐時資料可只加總 18:00–24:00，與「計數」的觀測窗一致；單一地點的計數器，性質上最像「一支天線數次數」 |
| 需要的前處理 | 選一年（2014 或 2025 可對齊本作曆法的星期）；取 6/1–10/14；加總晚間時段；處理缺值；扣除自身星期與季節型態，只留相對殘差 |
| 使用限制 | 通勤型態（平日高、週末低）與本作設定的星期基線方向相反，只能借殘差結構，不能借基線 |
| 查核狀態 | **已開頁確認**（經 Data.gov 目錄頁與官方詮釋資料端點；資料集主頁未能直接讀取） |

---

## 三、道路交通

### 8. 英國運輸部（DfT）Road Traffic Statistics

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://roadtraffic.dft.gov.uk/downloads` |
| 提供單位 | UK Department for Transport |
| 涵蓋期間 | 計數點與原始計數 2000–2025；區域與地方政府統計 1993–2025 |
| 主要變數 | 計數點資料；原始計數（各計數點記錄到的車輛數，約 527 萬筆）；年平均日交通量（AADF）及分方向版本；區域別、車種別、道路類型別的年車輛英里數 |
| 更新頻率 | 年度（依期間推斷；頁面未明寫） |
| 格式 | 壓縮 CSV；另有 REST API |
| 授權原文關鍵句 | 「All content is available under the Open Government Licence v3.0, except where otherwise stated.」 |
| 白話說明 | OGL v3.0 一般允許複製、散布、改作並要求註明來源。**授權全文頁（nationalarchives.gov.uk）本次回傳 403，沒有讀到條文**，故「可再散布、需標示」是依我對 OGL 的既有理解，NEEDS_VERIFICATION |
| 資料品質觀察 | 道路連結估計值有「estimation_method」欄，區分實測（Counted）與推估（Estimated）；頁面要求區域數字「rounded to the nearest million vehicle miles」呈現。下載頁未說明原始計數的時間粒度 |
| 適用玩法 | 低。資料以年平均為主，原始計數是特定調查日的人工計數而非連續逐日序列（此點為推測，未確認），不適合當 136 天的基線 |
| 需要的前處理 | — |
| 使用限制 | — |
| 查核狀態 | **已開頁確認**（下載頁）；OGL 條文 NEEDS_VERIFICATION。**建議不採用** |

### 9. 交通部高速公路局「交通資料庫」（TDCS）

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://tisvcloud.freeway.gov.tw/` |
| 提供單位 | 交通部高速公路局 |
| 涵蓋期間 | 首頁未明列；設有「歷史資料庫」頁，頁面範例紀錄日期為 2018、2019 年。確切起訖 NEEDS_VERIFICATION |
| 主要變數 | M03A 各類車種通行量（單一偵測站，5 分鐘）；M04A 站間旅行時間；M05A 站間行駛速率；M06A 各旅次路徑原始資料；M07A 平均旅次長度；M08A 起訖對旅次數量；另有 VD、CMS、事件等即時資料 |
| 更新頻率 | M03A–M05A 每 5 分鐘；M06A–M08A 內容為日資料 |
| 格式 | CSV（M 系列）；XML（即時資料） |
| 授權原文關鍵句 | 「授權使用者不限目的、時間及地域、非專屬、不可撤回、免授權金進行利用」；「於對外提供時應聲明介接本局「交通資料庫」」；「重複擷取資料週期間距應大於40秒」；「資料僅供參考」 |
| 白話說明 | 可用於公開學生專題、不限目的；**對外提供成果時要聲明資料來自高公局交通資料庫**；抓取有頻率限制 |
| 資料品質觀察 | 官方自述可能因設備故障中斷，「資料僅供參考」。M06A 是逐旅次路徑，雖不含車牌（未確認），粒度細，**不建議使用**；M03A 是站別彙總流量，無個資疑慮 |
| 適用玩法 | M4 擴充的備選：單一偵測站的晚間流量有明顯的週五、週日與連假型態 |
| 需要的前處理 | 重：5 分鐘檔案數量龐大，要選站、選時段、彙總成逐日 |
| 使用限制 | 地名須抹除；資料量與前處理成本在三個計數來源中最高 |
| 查核狀態 | **已開頁確認**（首頁與使用規範）；涵蓋期間 NEEDS_VERIFICATION |

---

## 四、邊境

### 10. 美國運輸統計局（BTS）Border Crossing Entry Data

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://data.bts.gov/Research-and-Statistics/Border-Crossing-Entry-Data/keg4-3bc2`。BTS 的說明頁（bts.gov 下兩個路徑）皆回傳 403；資料集主頁為動態載入讀不到內容；改由同一資料集的官方詮釋資料端點（`data.bts.gov/api/views/keg4-3bc2.json`）讀取 |
| 提供單位 | Bureau of Transportation Statistics；資料來源標示 U.S. Department of Homeland Security, Customs and Border Protection |
| 涵蓋期間 | 1996 年 1 月起；日期欄為年月層級。工具回報最新月份為 2026 年 10 月、最後更新約 2026-11-23（由時間戳換算，建議複核） |
| 主要變數 | Port Name、State、Port Code、Border、Date、Measure（車輛、貨櫃、列車、乘客、行人等類別）、Value、經緯度 |
| 更新頻率 | 詮釋資料未載明 |
| 格式 | 開放資料平臺標準匯出（CSV 等；未逐一確認） |
| 授權原文關鍵句 | 詮釋資料授權欄「Public Domain」。描述摘句：「Border crossing data are collected at ports of entry by U.S. Customs and Border Protection (CBP).」描述另說明只統計入境、不追蹤出境 |
| 白話說明 | 公有領域：可用、可再散布、不要求姓名標示 |
| 資料品質觀察 | 口岸別、月別的彙總計數，無個人資料。只有入境方向 |
| 適用玩法 | **幾乎不適用。** M7 需要的是「某路線某星期幾的越境成功次數」，這份資料是月別總量，沒有星期、沒有成功失敗。最多當「邊境口岸月流量有季節性」的背景常識 |
| 需要的前處理 | — |
| 使用限制 | 月粒度；真實口岸名不得進遊戲 |
| 查核狀態 | **部分確認**（官方詮釋資料端點已讀取；官方說明頁 403 未讀到）。**建議不採用** |

---

## 五、船舶與港口

### 11. 臺灣港務公司 — 臺灣地區國際商港進港船舶按國籍分（政府資料開放平臺 42761）

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://data.gov.tw/dataset/42761` |
| 提供單位 | 臺灣港務股份有限公司 |
| 涵蓋期間 | 頁面未載明 → NEEDS_VERIFICATION |
| 主要變數 | 年月、港口別、艘次總計、總噸位總計，及各國籍的艘次與噸位。說明：同一船舶進港與出港各計 1 艘次 |
| 更新頻率 | 每月 |
| 格式 | CSV |
| 授權原文關鍵句 | 授權方式「政府資料開放授權條款-第1版」；計費「免費」。條款原文（`https://data.gov.tw/license`）：「授權使用者不限目的、時間及地域、非專屬、不可撤回、免授權金進行利用」；「應以符合附件所示『顯名聲明』要求之方式，明確標示原資料提供機關之相關聲明」；「未盡顯名標示義務者，視為自始未取得開放資料之授權」；「本條款與『創用CC授權 姓名標示 4.0 國際版本』相容」 |
| 白話說明 | 可用於公開學生專題、可再散布、可改作；**必須依附件格式做顯名聲明**（標示提供機關與年份等，附件原文本次未讀到確切格式，NEEDS_VERIFICATION） |
| 資料品質觀察 | 月別、港別彙總，無個別船舶資訊。詮釋資料更新時間 2025-02-05，更新是否仍持續未確認 |
| 適用玩法 | M2 的量級參考（一個港口一個月大約多少艘次），僅供設計檢查 |
| 需要的前處理 | 幾乎不需要 |
| 使用限制 | 月粒度，無法對應到「單條船期回報」 |
| 查核狀態 | **已開頁確認**（資料集頁與授權條款頁） |

**同平臺的反例（不可用）**：`https://data.gov.tw/dataset/17017`「基隆港最近24小時船舶實際進/出港時間」。已開頁確認其欄位含船舶中英文名、船舶號數、呼號、IMO 編號，可識別個別船舶。授權雖同為政府資料開放授權條款第 1 版，但把真實船名放進禁運劇情是不實指涉。**不列入候選。**

### 12. NOAA／BOEM — MarineCadastre AIS 船舶交通資料

| 項目 | 內容 |
|---|---|
| 官方網址 | 目錄頁：`https://coast.noaa.gov/digitalcoast/data/vesseltraffic.html`；資料入口 `https://hub.marinecadastre.gov/pages/vesseltraffic`（動態載入，只讀到標題） |
| 提供單位 | 頁面列 Bureau of Ocean Energy Management 與 Marine Cadastre；資料「obtained from the U.S. Coast Guard's Automatic Identification System (AIS)」 |
| 涵蓋期間 | 2009–2026 |
| 主要變數 | 兩類產品：「AIS Vessel Transit Counts」（通行次數彙總）與「AIS Broadcast Points」（逐點位）。欄位清單本次未讀到 |
| 更新頻率 | 未讀到 |
| 格式 | CSV、GeoPackage、GeoTIFF、Esri 網路服務 |
| 授權原文關鍵句 | 目錄頁**未載明授權或使用限制** → NEEDS_VERIFICATION |
| 白話說明 | 授權未確認，不能下結論 |
| 資料品質觀察 | 逐點位資料量極大；可識別個別船舶，小型私人船隻可能連到船主 |
| 適用玩法 | 理論上可當 M2「查核來源：船舶訊號」的真實原型；實務上不建議 |
| 使用限制 | 逐點位資料有識別性；即使用彙總的通行次數，也是空間網格產品而非港口逐日序列 |
| 查核狀態 | **部分確認**（NOAA 目錄頁已開啟；欄位與授權 NEEDS_VERIFICATION）。**建議不採用** |

### 12b. 丹麥海事局 AIS 歷史資料（附記）

官方頁 `https://www.dma.dk/safety-at-sea/navigational-information/ais-data` 已開啟：丹麥水域岸基 AIS，CSV 壓縮檔，下載點 `aisdata.ais.dk`，頁面稱「You can get access to continuously updated historical AIS data for free.」頁面**未指名授權條款**，也未說明涵蓋起始年。與第 12 筆同樣是可識別船舶的逐點位資料。**不建議採用**；授權 NEEDS_VERIFICATION。

### 12c. UNCTAD 港口靠泊統計（附記）

UNCTADstat 資料檢視頁（`unctadstat.unctad.org/datacentre/dataviewer/US.PortCalls`）為動態載入，只讀到機構名稱。搜尋結果顯示 UNCTAD 有半年度的各國港口靠泊次數與在港時間統計，資料基礎為 MarineTraffic。**以上僅見於搜尋結果，未開頁確認**，資料名稱、期間、使用條款一律 NEEDS_VERIFICATION。國別、半年粒度，對本作無用。

---

## 六、其他

### 13. openfootball／football.json（賽程結構參考）

| 項目 | 內容 |
|---|---|
| 官方網址 | `https://github.com/openfootball/football.json`（專案自己的儲存庫；**非政府或聯賽官方資料**） |
| 提供單位 | openfootball 開源社群 |
| 涵蓋期間 | 儲存庫資料夾自 2010-11 至 2026-27 賽季 |
| 主要變數 | 每場比賽：round、date、team1、team2、score |
| 更新頻率 | 讀我檔稱最新賽季每日自動更新 |
| 格式 | JSON |
| 授權原文關鍵句 | 「The football.json schema, data and scripts are dedicated to the public domain.」「Use as you please with no restrictions whatsoever.」側欄標示 CC0-1.0 |
| 白話說明 | 公有領域貢獻：可用、可再散布、不要求標示。但資料是社群整理，非官方賽程，正確性不保證 |
| 適用玩法 | M4 球賽日程的結構參考：一支球隊一季主場數、主場間隔、週中場次比例。**只看結構，不取隊名與實際日期** |
| 需要的前處理 | 若只當設計參考，不需引入專案 |
| 使用限制 | 真實球隊名、聯賽名不得進遊戲；本作的重疊條件（Ground Truth §4）仍須手排 |
| 查核狀態 | **已開頁確認**（儲存庫讀我檔） |

### 14. 政府資料開放授權條款－第 1 版（授權文本，非資料集）

`https://data.gov.tw/license` 已開頁確認，關鍵句見第 11 筆。列在這裡是因為台灣政府來源（第 4、9、11 筆）的授權判讀都會用到它。高公局交通資料庫首頁的授權用語與本條款第二條文字相同。

---

## 七、總表

| # | 來源 | 類別 | 粒度 | 授權（依本次所讀） | 需標示 | 可再散布 | 適用 | 查核狀態 | 建議 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Open-Meteo 歷史天氣 | 天氣 | 逐時／逐日，格點 | CC BY 4.0；免費 API 限非商業 | 是 | 是 | 雨日 | 已開頁確認 | **首選** |
| 2 | Meteostat | 天氣 | 測站 | CC BY 4.0 | 是（含上游） | 是 | 雨日 | 部分確認 | 備選 |
| 3 | NOAA GHCN-Daily | 天氣 | 逐日，測站 | 頁面未明示；要求引用 | 引用 | 未確認 | 雨日 | 內容已確認；授權待查 | 備選，前處理重 |
| 4 | 中央氣象署 CODiS／開放平臺 | 天氣 | 未讀到 | 網站宣告：無償、註明出處 | 是 | 是（網站宣告） | 雨日 | 部分確認 | 待查 |
| 5 | UCI Bike Sharing | 逐日計數 | 逐日／逐時 | CC BY 4.0 | 是 | 是 | M4 擴充 | 已開頁確認 | **M4 擴充首選之一（最省事）** |
| 6 | Capital Bikeshare 原始資料 | 逐筆旅次 | 逐筆 | 自訂協議，禁止獨立散布 | 否 | **否** | — | 已開頁確認 | 不採用 |
| 7 | 西雅圖 Fremont Bridge 計數器 | 逐時計數 | 逐時 | Public Domain（詮釋資料） | 否 | 是 | M4 擴充 | 已開頁確認（經目錄頁與詮釋資料） | **M4 擴充首選之一（最像單一接收機）** |
| 8 | 英國 DfT 道路交通統計 | 道路交通 | 年為主 | OGL v3.0（條文未讀到） | 是（待核） | 是（待核） | 低 | 下載頁已確認 | 不採用 |
| 9 | 高公局交通資料庫 | 道路交通 | 5 分鐘 | 不限目的、免授權金；須聲明來源 | 是 | 是 | M4 擴充備選 | 已開頁確認 | 備選，前處理最重 |
| 10 | BTS 邊境入境資料 | 邊境 | 月、口岸 | Public Domain（詮釋資料） | 否 | 是 | 幾乎無 | 部分確認 | 不採用 |
| 11 | 臺灣港務公司進港船舶按國籍分 | 港口統計 | 月、港口 | 政府資料開放授權條款 v1 | 是（顯名聲明） | 是 | M2 量級參考 | 已開頁確認 | 僅設計參考 |
| 12 | MarineCadastre AIS | AIS | 逐點位／網格 | 未載明 | 未知 | 未知 | — | 部分確認 | 不採用 |
| 12b | 丹麥海事局 AIS | AIS | 逐點位 | 未載明 | 未知 | 未知 | — | 頁面已開，授權待查 | 不採用 |
| 12c | UNCTAD 港口靠泊統計 | 港口統計 | 半年、國別 | 未確認 | 未知 | 未知 | 無 | 僅見於搜尋結果 | 不採用 |
| 13 | openfootball | 賽程 | 逐場 | 公有領域／CC0 | 否 | 是 | 球賽結構參考 | 已開頁確認（非官方來源） | 僅設計參考 |

**未能找到合適來源的類別**：已彙總、不含地址的城市緊急服務逐日出勤次數。本輪沒有查證到，未列入。

## 八、優先建議

**若只用一個真實資料來源：用第 1 筆 Open-Meteo，用在奧斯塔文的雨日序列，只當氣氛。**

理由：

1. 授權最清楚（CC BY 4.0，三個官方頁面都開成功），標示文字官方有範例。
2. 取得與清理成本最低：一次請求、無缺值、可直接拿到逐日降水；只需要「日期、雨／無雨」兩欄。
3. 不碰任何 Ground Truth 數值。它不進 M4 的生成式，所以 17/21、4/115、事件對齊、v2 的證據都不受影響。
4. 無隱私問題，無真實人物或船舶。
5. 年份選 2025、2014 或 2003，星期可與本作曆法直接對齊。

要注意的三件事：再分析資料是格點值而非港口測站實測，資料字典要寫明；故事夜的天氣由劇情指定（美術固定雨夜），出處文件要寫明哪幾天不是取自資料；真實城市名只留在出處文件。

**若之後做 M4 擴充（真實雜訊對照版）**：第 7 筆（Fremont Bridge，逐時、公有領域、可只取晚間時段）與第 5 筆（UCI，已整理、CC BY 4.0、自帶天氣與假日）二選一。想省事選第 5 筆；想讓資料有真實的髒亂（缺值、設備變動）選第 7 筆。兩者都只借相對殘差，不借基線（見 `05_DATA_DESIGN/DATA_STRATEGY.md` §2.4）。

**交件前需要使用者親自複核的項目**

- [ ] 第 1 筆：開授權頁核對標示原句；確認請求時選用的是哪個再分析模式，寫進版本欄。
- [ ] 第 3、4、8、12 筆若要用：授權條款需重新開頁確認。
- [ ] 第 7、10 筆的授權欄是從詮釋資料端點讀到的，開資料集頁面再看一次。
- [ ] 政府資料開放授權條款附件的顯名聲明格式（本次未讀到附件原文）。
