[遊戲首頁](../../README.md)　/　技術架構

# 瀏覽器內的工作站

| 層次 | 程式入口 | 責任 |
|---|---|---|
| 遊戲狀態 | [engine.tsx](../../BUILD/game/src/engine.tsx) | 保留目前階段與章節，向工作站提供狀態 |
| 場景 | [第一章](../../BUILD/game/src/phases) · [後續章節](../../BUILD/game/src/chapters) | 管理任務、選擇、通訊與結算 |
| 共用介面 | [工作站](../../BUILD/game/src/components/WorkstationShell.tsx) · [人物筆記](../../BUILD/game/src/components/AdaNotebook.tsx) | 管理面板配置與依章節解鎖的資料 |
| 終端 | [直譯器](../../BUILD/game/src/rlab/rmini.ts) · [作答檢查](../../BUILD/game/src/rlab/judge.ts) | 在瀏覽器內執行支援的 R 語法與檢查結果 |
| 音效 | [AudioManager](../../BUILD/game/src/audio/AudioManager.ts) · [配樂](../../BUILD/game/src/audio/music) | 環境聲、操作聲、各場景配樂與片尾音樂 |
| 數據 | [data](../../BUILD/game/public/data) | 隨靜態站發佈的劇本、章節輸入與參考值 |

## 跨章資料

第三章藍廳保留實際十二手的紀錄。第五章先查有無紀錄，再決定使用該局資料或訓練局。第四、五章透過[共用投影片](../../BUILD/game/src/components/KestrelBriefingSlides.tsx)呈現同一套紅隼驗證結果。第六章的[狀態欄位](../../BUILD/game/src/chapters/ch6/flags.ts)保存跨章選擇。

## 建置邊界

開發時以 Python 產生參考資料、Base R 獨立驗算。玩家開啟頁面時不需要後端、模型服務或 Python 環境。Vite 使用相對路徑，可將整個 dist 放入子目錄。若部署後素材空白，先確認 assets、data、audio 與 static 皆隨 index.html 上傳。
