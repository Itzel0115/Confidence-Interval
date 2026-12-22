#!/usr/bin/env bash
# 工作 2：每一份匯出的 .R 用 Rscript --vanilla 在空資料夾跑（原檔，不改），再跑一份加了分段記號的副本對數字。
# 用法：bash run_exports.sh <匯出資料夾>
cd "$1"; mkdir -p rlog; export LC_ALL="${LC_ALL:-C.utf8}"
for f in *.R; do
  t=$(mktemp -d); cp "$f" "$t/session.R"; ( cd "$t" && Rscript --vanilla session.R >"$OLDPWD/rlog/$f.out" 2>"$OLDPWD/rlog/$f.err"; echo "$? $(ls *.png 2>/dev/null | wc -l)" >"$OLDPWD/rlog/$f.code" )
  python3 - "$f" "$t" <<'P'
import sys,re
f,t=sys.argv[1:]; s=open(f,encoding='utf-8').read(); n=[0]
def m(x): n[0]+=1; return f'cat("@@SEG {n[0]}\\n")\n{x.group(0)}'
s=re.sub(r'^# ---- .* ----$',m,s,flags=re.M)
open(t+'/marked.R','w',encoding='utf-8').write('options(width = 58)\n'+s)
P
  ( cd "$t" && Rscript --vanilla marked.R >"$OLDPWD/rlog/$f.marked" 2>/dev/null ); rm -rf "$t"
  echo "$(cat "rlog/$f.code") | $f | $(grep -v 'mbcsToSbcs\|title(main\|axis(\|plot.window\|^ *$\|plot.xy\|text.default\|barplot.default\|legend(' "rlog/$f.err" | grep -i 'error\|halted\|warning' | head -2 | tr '\n' ' ')"
done
