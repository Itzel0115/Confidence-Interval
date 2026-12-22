"""匯出腳本：真 R 的分段輸出對遊戲 rmini 的分段輸出。用法：python compare_exports.py <匯出資料夾>"""
import json, sys, re
d = sys.argv[1]; tot = same = 0
for x in json.load(open(f'{d}/index.json', encoding='utf-8')):
    seg, cur = {}, None
    for l in open(f"{d}/rlog/{x['name']}.marked", encoding='utf-8'):
        m = re.match(r'@@SEG (\d+)', l)
        if m: cur = int(m[1]); seg[cur] = []
        elif cur: seg[cur].append(l.rstrip())
    for i, c in enumerate(x['chunks'], 1):
        if c['out'] and c['out'][0].startswith('（重播段'): continue
        A = [s.rstrip() for s in c['out']]; B = [s for s in seg.get(i, [])]
        # table() 在真 R 會多印一行空的維度名，先拿掉再比
        B = [s for s in B if s.strip()]; A = [s for s in A if s.strip()]
        if i == len(x['chunks']): B = B[:len(A)] if B[:len(A)] == A else B
        tot += 1
        if A == B: same += 1; continue
        for j in range(max(len(A), len(B))):
            a = A[j] if j < len(A) else '（沒有）'; b = B[j] if j < len(B) else '（沒有）'
            if a != b: print(f"{x['name']} 段{i} {c['title']}：遊戲「{a}」 真R「{b}」"); break
    if 'part3' in x:
        txt = [l for l in open(f"{d}/rlog/{x['name']}.out", encoding='utf-8')]
        bests = [int(re.search(r'best (\d+)', l)[1]) for l in txt if 'best ' in l and l.startswith('第')]
        ups = [[float(v) for v in l.split()[1:]] for l in txt if l.startswith('up_final')][-len(bests):]
        ok = sum(b == p['best'] for b, p in zip(bests, x['part3'])); err = max(abs(a - round(b, 4)) for u, p in zip(ups, x['part3']) for a, b in zip(u, p['up']))
        print(f"{x['name']} 第三段逐手：{ok}/{len(x['part3'])} 手 best 一致，up_final 最大差 {err:.1e}（R 印到小數 4 位）")
    if 'screen' in x: print(x['name'], x['screen'])
    if 'stub' in x:
        rows = [l.split() for l in open(f"{d}/rlog/{x['name']}.out", encoding='utf-8') if re.match(r'\s+\d+\s+\d+\s+\d+\s+[01]\s*$', l)]
        print(x['name'], '紙帶 標記/查完/找到/奧斯卡 R:', rows, '遊戲:', [[s['marked'], s['checked'], s['found'], int(s['oscar'])] for s in x['stub']], '盲查:', [s['blind'] for s in x['stub']])
print(f'分段輸出一致 {same}/{tot}')
