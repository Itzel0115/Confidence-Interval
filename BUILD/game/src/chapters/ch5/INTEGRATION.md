# CH5《捷徑》接線說明（T-15b）

本目錄完全自包含：不改任何共用檔即可編譯（`tsc --noEmit -p BUILD/game/tsconfig.app.json` 0 錯誤）。隔日接線只需動下列三處，皆為「新增」。

## 1. `src/engine.tsx`：Phase 聯集加一個值

```ts
  | 'CH5'
```

## 2. `src/App.tsx`：import 與路由各一行

```tsx
import { Ch5Chapter } from './chapters/ch5'
```

在 `Router()` 的 if 鏈中加入（`reset` 與 `go` 取自既有的 `useEngine()`）：

```tsx
else if (p === 'CH5') view = <Ch5Chapter onExitArchive={() => { reset(); go('START') }} onContinueCh6={() => go('CH6')} />
```

CH6 尚未接線前，`onContinueCh6` 可以先不傳：結算卡上的「繼續下一章：陸・子午線 ▸」會顯示為停用。

## 3. 入口（擇一）

- CH4 結算卡或首頁檔案室要「開始第五章」時，直接 `go('CH5')` 即可；本章掛載時自行讀 `ci_ch4_flags`、`ci_ch3_flags`、`ci_ch2_flags`（缺檔時全部有預設值）。
- 若要沿用 `chapters/entries.ts` 的登記機制，可在 App 端加：

```ts
registerChapterEntry(5, { useStart: () => { const { go } = useEngine(); return async () => { go('CH5'); return true } }, ready: () => true })
```

## 對照表

| 項目 | 位置 |
|---|---|
| 根元件 | `Ch5Chapter({ onExitArchive, onContinueCh6?, startAt? })`，`startAt` 供 QA 直跳 `OPENING／HUB_OPEN／WS_MAIN／HUB_EPILOGUE／SUMMARY` |
| 內部狀態機 | `OPENING → HUB_OPEN → WS_MAIN → HUB_EPILOGUE → SUMMARY`（`Ch5Chapter.tsx`） |
| 資料 | 掛載時 fetch `data/sp5_truth.json` 與 `data/ch5_script.json`（相對 `import.meta.env.BASE_URL`） |
| 台詞 | 本章以巢狀 `EngineProvider`（同一份 truth、合併 `ch5_script.json` 與 `lines.ts` 的補充句）提供 `useEngine()`，App 不必合併 CH5 劇本 |
| R 終端 | 沿用外層 `RLabProvider`；掛載時 `resetEnv(ch5Env())`；Space 確認三拍由既有 `GlobalKeys` 處理 |
| 寫出旗標 | 結算卡掛載時寫 `localStorage['ci_ch5_flags']`（型別 `Ch5Flags`，`flags.ts`）；同一物件也傳給 `onContinueCh6(flags)` |
| 匯出 | 結算卡「匯出 sp5_session.R」；Base R 4.3.1 `options(warn = 2)` 實測 exit 0、零警告、6 張 PNG |

## 選配

- `vite.config.ts` 的 `manualChunks` 可比照 ch3／ch4 加一行，把 `/src/chapters/ch5/` 切成獨立分包。
- Wave 10 插畫 `il_sp5_01` 到 `il_sp5_06` 已在 `public/assets/illustrations/`；下一次 `npm run dev` 或 `build` 的 scan-media 會把它們寫進 `media_manifest.json`，之後自動顯示實圖。清單沒有這些檔名前，本章一律顯示深色 SVG 備援版畫，不發出任何圖檔請求。
- `ci_ch4_flags` 只讀 `capture`、`capturedRows`、`rocheGuardsNoticed`、`rapport` 四欄；其餘欄位一律不讀、不顯示。

## 數值備註（Python 與 R 皆可重現的版本）

- R1 分組均分以 `sp5_model.py` 重算為 0.0481 與 0.9550（合約文字 0.0363 與 0.9557 無法由同一份資料重現；交叉表 0／300、279／21 一致）。
- 線性錯誤仿製的克羅爾三筆分數為 0.441（合約 0.433），MAE 0.0712 與合約一致；本章介面與任務不顯示這個值。
