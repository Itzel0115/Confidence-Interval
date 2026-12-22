# 前端數值驗證（夜間，AI 執行）

驗的是玩家在畫面上看到、算出、匯出的數字，補 `verify.py`（驗模型）沒蓋到的部分。只讀遊戲原始碼，不改遊戲。需要 Node、`BUILD/game/node_modules`（用裡面的 esbuild）、R、Python 3。輸出資料夾請放 repo 外。

```bash
cd BUILD/qa/night_verify; export LC_ALL=C.utf8; O=/tmp/night
bash run_t1.sh $O/t1                                   # 工作 1：89 個題目變體、全部積木組合，rmini 對真 R
node bundle.mjs t1_probe.ts $O/probe && Rscript --vanilla r_exec.R $O/probe/programs.txt $O/probe/pre $O/probe/r_out.txt && python3 compare.py $O/probe   # rmini 語意探針（probes.txt）
Rscript --vanilla t1_story.R ../../stats_r              # 台詞裡寫死的數字
node bundle.mjs t1_rows.ts $O/t1                        # 第四章可達到的擷取列數
node bundle.mjs t2_exports.ts $O/exports && bash run_exports.sh $O/exports && python3 compare_exports.py $O/exports   # 工作 2
node bundle.mjs t3_gen.ts $O/t3 1000 && python3 t3_check.py $O/t3 ../../game/public/data   # 工作 3，種子 20261222
node bundle.mjs t4_edges.ts $O/t4 && node bundle.mjs t4_minimal.ts $O/t4/min               # 工作 4
```

`browser_probe.py`、`browser_ch3.py`（先跑 `ch3_state.ts`）、`browser_download.py` 用 Playwright 在 `?qa=1` 下跳到指定段落實際點。

已知限制：`t2_exports.ts` 直接呼叫遊戲的匯出函式，段落順序照各章 Workstation 手工重組，不等於完整通關。`leaveOrderCode` 沒有匯出，腳本裡抄了一份。
