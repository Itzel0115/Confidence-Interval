# CH6《子午線》接線說明（T-16a／T-16b）

本目錄完全自包含：不改任何共用檔即可編譯。本章最後一段是全劇片尾《燙平的報紙》，結算卡之後只剩「返回檔案室」。接線只需動下列四處，皆為「新增」。

## 1. `src/data/types.ts`：講者聯集加兩位

```ts
  | 'SELWYN' | 'KROLL'
```

並在 `SPEAKER_ZH` 加上 `SELWYN: '塞爾溫'`、`KROLL: '克羅爾'`（與 `ch6/lines.ts` 的 `CH6_SPEAKER_ZH` 相同）。
接好之前，`Ch6Chapter` 掛載時會呼叫 `registerCh6Speakers()`，只在執行期補上這兩個鍵；接好後可以刪掉那一行。

## 2. `src/engine.tsx`：Phase 聯集加一個值

```ts
  | 'CH6'
```

## 3. `src/App.tsx`：import 與路由各一行

```tsx
import { Ch6Chapter } from './chapters/ch6'
```

在 `Router()` 的 if 鏈中加入（`reset` 與 `go` 取自既有的 `useEngine()`）：

```tsx
else if (p === 'CH6') view = <Ch6Chapter onExitArchive={() => { reset(); go('START') }} />
```

CH5 結算卡的 `onContinueCh6={() => go('CH6')}` 這時就能啟用。

## 4. 入口（擇一）

- 首頁檔案室「開始第六章」直接 `go('CH6')`。本章掛載時自行讀 `ci_ch2_flags`、`ci_ch4_flags`、`ci_ch5_flags`，缺檔時全部有參考預設值。
- 沿用 `chapters/entries.ts` 的登記機制：

```ts
registerChapterEntry(6, { useStart: () => { const { go } = useEngine(); return async () => { go('CH6'); return true } }, ready: () => true })
```

## 對照表

| 項目 | 位置 |
|---|---|
| 根元件 | `Ch6Chapter({ onExitArchive, startAt? })`，`startAt` 供 QA 直跳任一階段（6B 起以參考結果補齊前段） |
| 內部狀態機 | `OPENING → ACT_6A → ACT_6B → ACT_6C → ACT_6D → ACT_6E → EPILOGUE → SUMMARY`（`Ch6Chapter.tsx`） |
| 資料 | 掛載時 fetch `data/sp6_truth.json` 與 `data/ch6_script.json`（相對 `BASE_URL`，模組層快取） |
| 台詞 | 巢狀 `EngineProvider`（同一份 truth、合併 `ch6_script.json` 與 `lines.ts` 補充句），App 不必合併 CH6 劇本 |
| 版面 | `WorkstationShell`：不寫 R 時 76fr／24fr，寫 R 時 30／48／22 三欄 |
| R 終端 | 沿用外層 `RLabProvider`；掛載時 `resetEnv(ch6Env())`；R1 到 R6 只用 rmini 內建函式（對數一律 `log(x, base = 2)`）；Space 確認三拍由既有 `GlobalKeys` 處理 |
| 讀入旗標 | `ci_ch4_flags.habit`（SP4B 習慣計數，6E 第一回合揭示）、`ci_ch5_flags`（前門暗語、便條、默契）、`ci_ch2_flags`（領帶） |
| 寫出旗標 | 結算卡掛載時寫 `localStorage['ci_ch6_flags']`（型別 `Ch6Flags`，`flags.ts`） |
| 匯出 | 結算卡「匯出 sp6_session.R」；Base R 4.3.1 `options(warn = 2)` 實測 exit 0、零警告 |

## 選配

- `vite.config.ts` 的 `manualChunks` 可比照 ch3／ch4 加一行，把 `/src/chapters/ch6/` 切成獨立分包。
- Wave 11 插畫 `il_sp6_01` 到 `il_sp6_08` 放進 `public/assets/illustrations/` 後，下一次 `npm run dev` 或 `build` 的 scan-media 會寫進 `media_manifest.json`，之後自動顯示實圖。清單沒有這些檔名前，本章一律顯示 SVG 備援版畫與剪影肖像，不發出任何圖檔請求；圖檔載入失敗時也靜默換成備援。

## 交製作人決定（唯一一項）

- **CH6_015 的分數**：合約台詞寫「零點八七零」，但紅隼公式（`sp6_model.py`、`verify_sp6.R`、`sp6_truth.json` 三方一致）算出 0.905。為了不讓字幕與跑馬燈數字打架，`lines.ts` 的 `buildCh6Script` 只在執行期把這一句換成 0.905；`public/data/ch6_script.json` 仍與合約逐位元組相同。若決定改合約，改完後這段替換會自動失效（條件是原文不再是 0.870）。

## 數值備註

- 6C 常態近似 `p_safe_k` 以 `pnorm` 實算為 0.8647（規格文字 0.8648，差在四捨五入位數）。
- 6E 理論最佳 V* = 0.335；二十面骰最佳整數分段 7／6／7 保證上限 0.3475；R4 走變體時 7／7／6 為 0.3425。
