"""逐支比對 rmini.json 與真 R 的輸出。用法：python compare.py <資料夾>"""
import json, sys, math, re, collections
d = sys.argv[1]
js = {x['id']: x for x in json.load(open(f'{d}/rmini.json', encoding='utf-8'))}
R, cur = {}, None
for ln in open(f'{d}/r_out.txt', encoding='utf-8'):
    ln = ln.rstrip('\n'); p = ln.split('\t')
    if p[0] == 'ID': cur = R[ln[3:]] = dict(err=None, out=[], vars={})
    elif p[0] == 'ERR': cur['err'] = ln[4:]
    elif p[0] == 'OUT': cur['out'].append(ln[4:])
    elif p[0] == 'VAR': cur['vars'][p[1]] = (p[2], p[3].split('\x1f') if p[3] else [], p[4].split('\x1f') if len(p) > 4 and p[4] else None)
def f(s): return {None: math.nan, 'undefined': math.nan, 'NA': math.nan, 'NaN': math.nan, 'Infinity': math.inf, '-Infinity': -math.inf}[s] if s in (None, 'undefined', 'NA', 'NaN', 'Infinity', '-Infinity') else float(s)
stat = collections.Counter(); issues = []; maxerr = 0; nvals = 0
for k, a in js.items():
    b = R.get(k)
    if b is None: issues.append((k, 'missing', '')); continue
    if a['ok'] != (b['err'] is None): issues.append((k, 'error-mismatch', f"rmini={'ok' if a['ok'] else a['err']} R={b['err'] or 'ok'}")); stat['error-mismatch'] += 1
    for n, v in a['vars'].items():
        if n not in b['vars'] or v is None: 
            if n in b['vars'] or not n.startswith('.'): issues.append((k, 'var-missing-in-R', n)); stat['var-missing'] += 1
            continue
        t, rv, rn = b['vars'][n]
        if v['t'] != t:
            if a['ok'] and b['err'] is None: issues.append((k, 'type', f"{n}: {v['t']} vs {t}")); stat['type'] += 1
            continue
        if len(v['v']) != len(rv): issues.append((k, 'length', f"{n}: {len(v['v'])} vs {len(rv)}")); stat['length'] += 1; continue
        if t == 'chr':
            if v['v'] != rv: issues.append((k, 'chr', f"{n}: {v['v'][:3]} vs {rv[:3]}")); stat['chr'] += 1
        elif t == 'num':
            for x, y in zip(map(f, v['v']), map(f, rv)):
                nvals += 1
                if math.isnan(x) and math.isnan(y): continue
                if x == y: continue
                e = abs(x - y); tol = 1e-9 * max(1, abs(y))
                if not e <= tol: issues.append((k, 'value', f"{n}: {x!r} vs {y!r}")); stat['value'] += 1; break
                maxerr = max(maxerr, e / max(1, abs(y)))
    for n in b['vars']:
        if n not in a['vars']: issues.append((k, 'var-only-in-R', n)); stat['var-only-R'] += 1
    if a['ok'] and b['err'] is None:
        A = [s.rstrip() for s in a['out']]; B = [s.rstrip() for s in b['out']]
        if A != B:
            i = next((i for i in range(min(len(A), len(B))) if A[i] != B[i]), min(len(A), len(B)))
            issues.append((k, 'print', f"行{i+1}: rmini「{A[i] if i < len(A) else '（沒有）'}」 R「{B[i] if i < len(B) else '（沒有）'}」")); stat['print'] += 1
json.dump(issues, open(f'{d}/issues.json', 'w'), ensure_ascii=False, indent=0)
print('程式', len(js), '數值', nvals, '最大相對誤差', maxerr, dict(stat))
g = collections.defaultdict(list)
for k, t, m in issues: g[(k.split('|')[0], k.split('|')[1], t)].append((k, m))
for key, v in g.items(): print(key, len(v), v[0])
