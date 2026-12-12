# NEXT SESSION HANDOFF（2026-12-08 中斷點）

> 本輪因使用額度用盡而中斷。以下是確切狀態與接續順序。

## 1. 已完成並存檔（主代理親自寫、可直接當基準）

- `00_PROJECT_CONTROL/PROJECT_BRIEF.md`（參考資料盤點、課程要求清單）
- `00_PROJECT_CONTROL/CANON_AND_DECISIONS.md`（共同設定、ID、狀態、空間與操作基準）
- `00_PROJECT_CONTROL/OPEN_QUESTIONS.md`、`PRODUCTION_PROGRESS.md`
- `05_DATA_DESIGN/WORLD_GROUND_TRUTH.md`（真相層與全部核心數值）
- `03_NARRATIVE/STORY_BIBLE.md`、`CHARACTER_BIBLE.md`、`DIALOGUE_STYLE_GUIDE.md`
- `01_RESEARCH_AND_EXPLORATION/NARRATIVE_CONCEPTS.md`
- `10_COURSE_DELIVERY/COURSE_REQUIREMENTS_MAPPING.md`

## 2. 代理已回報完成（尚未經主代理逐檔審閱）

- `01_RESEARCH_AND_EXPLORATION/`：STATISTICAL_MECHANIC_EXPLORATION、MECHANIC_EVALUATION_MATRIX、INTERACTION_FORMS_COMPARISON、PUBLIC_DATA_RESEARCH、GAME_DESIGN_REFERENCES
- `05_DATA_DESIGN/`：DATA_STRATEGY、DATA_PROVENANCE_AND_LICENSES
- `03_NARRATIVE/FULL_SCRIPT/CH0_CH1_例行.md`（垂直切片；主代理讀過前三分之一，品質可作範本）

## 3. 中斷時仍在背景製作（檔案可能不完整，下次先檢查是否存在與是否寫完）

- M1＋M8、M2＋M3、M4＋M5、M6＋M7 規格與 `05_DATA_DESIGN/SAMPLE_DATA/` 各樣本表
- `02_GAME_DESIGN/` 七份文件（GDD、核心循環、Hub、工作站、鏡頭流程、狀態與分支、範圍）
- `07_ART_AND_AUDIO_DIRECTION/` 五份
- `03_NARRATIVE/` MASTER_TIMELINE、CHARACTER_RELATIONSHIPS、EVIDENCE_AND_REVEAL_MATRIX
- `06_GAME_CONTENT/IN_GAME_DOCUMENTS/` DOC-01 至 DOC-17
- `08_QUALITY_ASSURANCE/VERTICAL_SLICE_REVIEW.md`

## 4. 已知待裁定問題（主代理尚未處理）

1. **每日風險不一致**：Ground Truth §9 預設 3%/日，但由 EV-22（14 人四週 3 人出事）粗估約 0.8%/日。建議改預設 1%/日、範圍 0.3–3%，並重算方案 A/B/C（B 約 0.78、真相約 0.81；C 約 0.52）。須同步 M7 規格。
2. **設局測試的判讀早於 M4 基線校正**：建議 CH3 開場由米洛以「同星期幾比較」做初判，M4 完成後才算確認。
3. **第一夜延長分支**：第 4 段列重複目擊（63.4%）再延長為 49.7%，不是 28.8%。劇本已兩種都寫；Ground Truth §7 需補這一句。
4. **取消分支當晚沒有紙條**（10/16 才到）：劇本已依此處理；STORY_BIBLE S01-05、S01-06 需補註。
5. **文件編號衝突**：劇本自編 DOC-01 值勤表、DOC-02 SOP-7…，與遊戲內文件批次的 DOC-01 SOP-7… 不同。以 `IN_GAME_DOCUMENTS/_INDEX.md` 為準，回改劇本。劇本內「車輛普查」文末的提示句太直白，改用文件批次的版本。
6. M4 做錯時 M5 的輸入、未發現 v2 時方案 B 的數值、M5 中 D−3 兩夜單看的機率（約 5–6%）是否足以撐起轉折——待 M4/M5、M6/M7 規格回報後確認。
7. 探索代理建議：M4 與 M5 合併為同一介面的兩階段；「重新設計亂數卡」可作為擴充玩法。
8. 資料檔的真相欄命名（`gt_` 前綴、[TRUTH]/[PLAYER] 標記）是否採用。

## 5. 接續順序

1. 檢查第 3 節各檔是否完成；未完成者重新分派（任務說明可照本檔與 CANON 重寫）。
2. 處理第 4 節，回寫 Ground Truth 與 Story Bible。
3. 讀 `VERTICAL_SLICE_REVIEW.md`，修正第一夜劇本，把教訓加進風格指南。
4. 分派 CH2、CH3、CH4、CH5＋EP 劇本（以第一夜為範本，須讀對應玩法規格）。
5. 分派：UI_COPY、INTERACTION_TEXT、HINTS_AND_FEEDBACK、MISSION_BRIEFINGS；TUTORIAL_AND_DIFFICULTY、DECISION_EVALUATION、MATHEMATICAL_FOUNDATIONS、EXPECTED_RESULTS_AND_TEST_CASES；DATA_DICTIONARY、DATA_GENERATING_PROCESS；PLAYER_EXPERIENCE_WALKTHROUGH（Golden Path）。
6. Phase F 六項獨立審查 → Phase G 修正與六類玩家模擬試玩 → Phase H 索引、交接、PROJECT_AGENT.md。

## 6. 尚未開始的內容

CH2–CH5 與餘波劇本；UI 與互動文字；提示與回饋；教學與難度；數學基礎與測試案例彙整；資料字典與資料生成文件；完整操作流程；全部六項正式審查；模擬試玩；CONTENT_INDEX。
