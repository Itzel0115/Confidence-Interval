#!/usr/bin/env bash
# 工作 1：bash run_t1.sh <輸出資料夾>（R 需在 PATH；UTF-8 語系）
set -e
cd "$(dirname "$0")"; O="$1"; mkdir -p "$O"
export LC_ALL="${LC_ALL:-C.utf8}"
node bundle.mjs t1_tasks.ts "$O"
Rscript --vanilla r_exec.R "$O/programs.txt" "$O/pre" "$O/r_out.txt"
python3 compare.py "$O"
