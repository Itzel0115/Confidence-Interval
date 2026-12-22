"""工作 3 的獨立重算（純 Python，分數運算；不引用遊戲程式與 sp3_model.py）。用法：python t3_check.py <資料夾> <repo>/BUILD/game/public/data
每個項目回報：筆數、不一致筆數、最大絕對誤差、最小反例。"""
import json, sys, math, collections
from fractions import Fraction as F
d, data = sys.argv[1:]
J = lambda f: json.load(open(f'{data}/{f}', encoding='utf-8'))
S = collections.OrderedDict()
def rec(name, got, want, ctx, tol=1e-9, size=0):
    s = S.setdefault(name, dict(n=0, bad=0, maxerr=0.0, ex=None))
    s['n'] += 1
    if isinstance(want, (str, bool, tuple, list, type(None))) and not isinstance(want, F):
        ok, e = got == want, 0.0
    else:
        w = float(want); g = float('nan') if got is None else float(got); e = abs(g - w); ok = e <= tol * max(1, abs(w)) or g == w
        if e == e: s['maxerr'] = max(s['maxerr'], e)
    if not ok:
        s['bad'] += 1
        if s['ex'] is None or size < s['ex'][0]: s['ex'] = (size, f'{ctx} 前端={got} 獨立={want if not isinstance(want, F) else float(want)}')
Phi = lambda x: .5 * math.erfc(-x / math.sqrt(2))
# ---- 規則（照桌規文字重寫）
def odds10(kind, t, amt):  # 押中實付：賠率 × 注碼，以十元為單位捨去
    a, b = (t - 1, 9 - t) if kind == 'UP' else (9 - t, t - 1)
    return int(F(amt * a, b) // 10) * 10
def settle(kind, t, card, amt):
    if kind == 'TIE': return 10 * amt if card == t else -amt
    if card == t: return -(amt // 2)
    return odds10(kind, t, amt) if (card > t) == (kind == 'UP') else -amt
def tiers(bank):
    o = []
    for p in (0, 5, 15, 30):
        raw = 100 if p == 0 else max(100, (bank * p // 100) // 100 * 100)
        o.append(min(raw, 5000, bank))
    return o
def pr(t, c):
    n = sum(c); return F(sum(c[t:]), n), F(sum(c[:t-1]), n), F(c[t-1], n)
def kelly(kind, u, dn, ti, t):  # 直接數值極大化 E[log]，不用封閉解
    m = 10.0 if kind == 'TIE' else odds10(kind, t, 100) / 100
    if kind == 'TIE': g = lambda f: float(ti) / (1/m + f) - (1 - float(ti)) / (1 - f)
    else:
        w, l = (u, dn) if kind == 'UP' else (dn, u); w, l, h = float(w), float(l), float(ti)
        g = lambda f: w * m / (1 + m * f) - .5 * h / (1 - .5 * f) - l / (1 - f)
    if g(0) <= 1e-15: return 0.0
    lo, hi = 0.0, 1 - 1e-15
    if g(hi) > 0: return 1.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if g(mid) > 0: lo = mid
        else: hi = mid
    return (lo + hi) / 2
sp1, sp5, sp6 = J('sp1_truth.json'), J('sp5_truth.json'), J('sp6_truth.json')
# ---- 第二章：LCG＋Fisher–Yates 重寫
M = 2**32
def lcg(seed):
    st = seed % M
    while True:
        st = (st * 1664525 + 1013904223) % M; yield st
def shuf(g, ids):
    a = list(ids)
    for j in range(len(a) - 1, 0, -1):
        i = next(g) * (j + 1) // M; a[i], a[j] = a[j], a[i]
    return a
def k31(w, fpr, rep):
    seed = 20261120 + (3 if w == 1 else w - 2 if w <= 4 else w - 1); g = lcg(seed); ids = range(1, 3501)
    staff = shuf(g, ids)[:7]; q = shuf(g, ids); u = {i: next(g) for i in ids}
    mark = [i for i in q if u[i] / M < (0.93 if i in staff else fpr)]
    chk = mark[:14]
    im = lambda a, b: ((a * b) % M)
    bq = q if rep == 0 else shuf(lcg((im(w, 0x85ebca6b) ^ rep ^ 0x74b31ee5) % M), ids)
    b14 = bq[:14]
    return len(mark), len(chk), sum(i in chk for i in staff), staff[0] in chk, sum(i in b14 for i in staff), staff[0] in b14
FE = {'K': (0,3,.1,0,20), 'D': (0,12,.4,1,5), 'P': (0,24,.6,1,2), 'V': (0,6,.1,1,30), 'R': (0,15,.2,1,14), 'W': (0,1,0,0,40)}
ZH = dict(K='克羅爾', D='達斯克', P='佩爾', V='范德堡', R='羅許', W='侍酒師'); WT = dict(K=5, D=3, P=2, V=3, R=1, W=3)
def score(g, k):
    a, tr, ow, co, ld = FE[g]; n = a + k
    return 1 / (1 + math.exp(-(-4.6 + 3.2 * (n >= 1) + 1.2 * min(n, 3) + .1 * tr + 1.5 * ow + .8 * co - .05 * ld)))
rank = sorted(sp5['rows'], key=lambda r: r[10])
def lmr2(x, y):
    n = len(x); mx, my = math.fsum(x) / n, math.fsum(y) / n
    b = math.fsum((a - mx) * (c - my) for a, c in zip(x, y)) / math.fsum((a - mx) ** 2 for a in x)
    rss = math.fsum((c - my - b * (a - mx)) ** 2 for a, c in zip(x, y)); return 1 - rss / math.fsum((c - my) ** 2 for c in y)
judge = []
extra = collections.Counter(); exs = {}
for ln in open(f'{d}/states.jsonl', encoding='utf-8'):
    o = json.loads(ln); k = o['k']
    if k == 'judge': judge.append(o)
    elif k == 'tram':
        x = sp1['tram_log']['delay_min']; c = sum((v > o['need']) if o['strict'] else (v >= o['need']) for v in x); r = o['r']
        ctx = f"need={o['need']} {'>' if o['strict'] else '>='}"
        if isinstance(r, str): rec('ch1 tram 天數', r, c, ctx); continue
        rec('ch1 tram 天數', r['days'], c, ctx); rec('ch1 tram 比例', r['share'], F(c, 90), ctx); rec('ch1 tram 比法', r['strict'], o['strict'], ctx)
    elif k == 'k31':
        r = k31(o['w'], o['fpr'], o['rep']); s = o['st']; rec('ch2 名單 標記/查完/找到/奧斯卡/盲查', [s['marked'], s['checked'], s['found'], s['oscar'], *o['b']], list(r), f"週{o['w']} {o['fpr']} 第{o['rep']}抽", size=o['w'])
    elif k == 'settle': rec('ch3 結算 net', o['net'], settle(o['kind'], o['tide'], o['card'], o['amt']), f"{o['kind']} 潮{o['tide']} 牌{o['card']} 注{o['amt']}", size=o['amt'])
    elif k == 'bet': rec('ch3 注額級距', o['a'], tiers(o['bank']), f"籌碼{o['bank']}", size=o['bank'])
    elif k == 'tool':
        t, c, b, hl = o['tide'], o['counts'], o['bank'], max(1, 25 - o['hand']); u, dn, ti = pr(t, c); ctx = f"潮{t} 剩{c} 籌碼{b} 第{o['hand']}手"; sz = b
        for n, w in (('UP', u), ('DOWN', dn), ('TIE', ti)): rec('ch3 我的程式 機率', o['p'].get(n), w, ctx + n, size=sz); rec('ch3 core 機率', o['core']['p'][dict(UP='up', DOWN='dn', TIE='tie')[n]], w, ctx + n, size=sz)
        ev = dict(UP=u * odds10('UP', t, 100) - dn * 100 - ti * 50, DOWN=dn * odds10('DOWN', t, 100) - u * 100 - ti * 50, TIE=ti * 1000 - (1 - ti) * 100)
        for n, w in ev.items(): rec('ch3 我的程式 每百元期望值', o['ev'].get(n), w, ctx + n, size=sz); rec('ch3 core 期望值×100', 100 * o['core']['ev'][n], w, ctx + n, 1e-9, sz)
        st = sorted(set(tiers(b))); rec('ch3 stakes', o['stakes'], st, ctx, size=sz)
        ut = []
        for i, s in enumerate(st):
            lg = lambda f, p: float(p) * math.log(f) if p else 0.0
            x = lg(1 + odds10('UP', t, s) / b, u) + lg(1 - s / 2 / b, ti) + (lg(1 - s / b, dn) if s < b or not dn else -math.inf)
            y = lg(1 + odds10('DOWN', t, s) / b, dn) + lg(1 - s / 2 / b, ti) + (lg(1 - s / b, u) if s < b or not u else -math.inf)
            z = lg(1 + 10 * s / b, ti) + (lg(1 - s / b, 1 - ti) if s < b else -math.inf)
            ut.append(math.exp(x))
            for nm, val in (('UP', x), ('DOWN', y), ('TIE', z)): rec('ch3 第三段 押到最後一手倍數', o['fin'][nm][i], math.exp(hl * val), ctx + f'{nm}@{s}', 1e-9, sz)
            for nm, w in (('UP', u * odds10('UP', t, s) - ti * F(s, 2) - dn * s), ('DOWN', dn * odds10('DOWN', t, s) - ti * F(s, 2) - u * s), ('TIE', ti * 10 * s - (1 - ti) * s)): rec('ch3 第三段 平均淨利', o['net'][nm][i], w, ctx + f'{nm}@{s}', size=sz)
        bi = max(range(len(ut)), key=lambda i: (round(ut[i], 13), -i)); rec('ch3 第三段 best', o['best'], st[bi], ctx, size=sz)
        ks = [kelly(n, u, dn, ti, t) for n in ('UP', 'DOWN', 'TIE')]
        for n, a, w in zip(('UP', 'DOWN', 'TIE'), o['core']['f'], ks): rec('ch3 凱利比例', a, w, ctx + n, 1e-7, sz)
        m = max(range(3), key=lambda i: (round(ks[i], 9), -i))
        if ks[m] > 1e-12:
            tr = 1 if ks[m] < .1 else 2 if ks[m] < .3 else 3; near = min(abs(ks[m] - .1), abs(ks[m] - .3)) < 1e-9
            w = (('UP', 'DOWN', 'TIE')[m], tiers(b)[tr])
        else: near = abs(ev['UP'] - ev['DOWN']) == 0; w = ('UP' if ev['UP'] > ev['DOWN'] else 'DOWN', tiers(b)[0])
        if not near:
            rec('ch3 建議注（評分基準）', [o['core']['rec']['kind'], o['core']['rec']['amount']], list(w), ctx, size=sz)
            rec('ch3 快轉手（照玩家程式）', [o['routine']['kind'], o['routine']['amt']], list(w), ctx, size=sz)
        else: extra['邊界略過'] += 1
    elif k == 'blue':
        deck = o['deck'][:]; c = [4] * 9; tide = deck.pop(0); c[tide-1] -= 1; bel = None; lr = F(1); ps = []; wins = 0; susp = 0
        for call, r in zip(o['calls'], o['rounds']):
            while tide in (1, 9): tide = deck.pop(0); c[tide-1] -= 1; bel = None
            n = sum(c); B = bel or [F(x, n) for x in c]; W = lambda x: x > tide if call == 1 else x < tide
            w = sum(c[x-1] for x in range(1, 10) if W(x)); p = F(w, n); ps.append(p)
            a, b2 = deck[0], deck[1]; i = 0 if W(a) else 1 if W(b2) else 0; card = deck.pop(i); win = W(card); c0 = c[:]; c[card-1] -= 1
            # 逐對枚舉（頂張 x、第二張 y）：q 與看到 card 之後的新頂張分布
            q = F(0); post = [F(0)] * 9
            for x in range(1, 10):
                if not B[x-1]: continue
                for y in range(1, 10):
                    cy = c0[y-1] - (x == y)
                    if cy <= 0: continue
                    pxy = B[x-1] * F(cy, n - 1); dealt = x if W(x) or not W(y) else y; left = y if dealt == x and (W(x) or not W(y)) else x
                    if W(dealt): q += pxy
                    if dealt == card: post[left-1] += pxy
            s = sum(post); bel = [z / s for z in post]
            lr *= q / p if win else (1 - q) / (1 - p); wins += win
            susp = max(0, min(100, susp + (-4 if p >= F(55,100) else 0 if p >= F(40,100) else 6 if p >= F(30,100) else 12 if p >= F(20,100) else 25)))
            pmf = [F(1)]
            for z in ps: pmf = [(pmf[j] if j < len(pmf) else 0) * (1 - z) + (pmf[j-1] if j else 0) * z for j in range(len(pmf) + 1)]
            ctx = f"牌盒{o['deck'][:6]}… 喊{o['calls']}"; sz = len(ps)
            rec('ch3 藍廳 牌面/輸贏', [r['tide'], r['n'], r['w'], r['card'], r['win'], r['susp']], [tide, n, w, card, win, susp], ctx, size=sz)
            rec('ch3 藍廳 努兒模型勝率 q', r['q'], q, ctx, size=sz); rec('ch3 藍廳 累積概似比', r['lr'], lr, ctx, 1e-8, sz); rec('ch3 藍廳 尾機率', r['tail'], sum(pmf[wins:]), ctx, size=sz)
            tide = card
        ex = sum(ps); sd = math.sqrt(sum(p * (1 - p) for p in ps)); z = float(wins - ex) / sd if sd else 0.0; ctx = f"喊{o['calls']}"
        rec('ch5 R4 exp_wins（R 終端）', o['r']['exp'], ex, ctx); rec('ch5 R4 act_wins', o['r']['act'], wins, ctx); rec('ch5 R4 swing', o['r']['swing'], sd, ctx); rec('ch5 藍廳 z', o['f']['z'], z, ctx)
        if min(abs(z - e) for e in (2, .5, -.5)) > 1e-9: rec('ch5 藍廳 四種強弱', o['f']['strength'], 'strong' if z >= 2 else 'weak' if z >= .5 else 'none' if z > -.5 else 'reverse', ctx)
        extra['強弱:' + o['f']['strength']] += 1
    elif k == 'cap':
        n = max(200, min(600, o['rows'])); r = rank[:n]; f = o['f']; ctx = f"{o['rows']} 列"
        gt = [sum(x[8] == a and (x[1] > 0) == b for x in r) for a, b in ((0, True), (0, False), (1, True), (1, False))]
        rec('ch5 R1 交叉表', [f['neg_gv'], f['neg_nogv'], f['pos_gv'], f['pos_nogv']], gt, ctx, size=n)
        m = [x for x in r if .01 < x[9] < .99]; y = [math.log(x[9] / (1 - x[9])) for x in m]; rec('ch5 R2 列數', f['n_mid'], len(m), ctx, size=n)
        rec('ch5 R2 r²(GV-7)', f['r2_gv7'], lmr2([min(3, x[1]) for x in m], y), ctx, size=n); rec('ch5 R2 r²(出差)', f['r2_trip'], lmr2([x[2] for x in m], y), ctx, size=n)
        if f['r2_gv7'] < f['r2_trip']: extra['R2 出差解釋得比 GV-7 多的列數'] += 1
    elif k == 'fink':
        p = [[F(str(a)), F(str(b))] for a, b in o['p']]; L = [b / a for a, b in p]; fl = 1 if L[0] > L[1] else 2; keep = L[1] if fl == 1 else L[0]
        def ph(ls, e=1): od = float(F(3, 7)); [od := od / float(x) ** e for x in ls]; return od / (1 + od)
        ctx = f"{o['p']}"
        eq = L[0] == L[1]
        if not eq: rec('ch5 R5 翻哪一張', o['flip'], fl, ctx)
        rec('ch5 R5 post_two（R 終端）', o['r'][0], ph(L), ctx); rec('ch5 R5 post_one（R 終端）', o['r'][1], ph([keep]), ctx); rec('ch5 R5 畫面 post_two/post_one', [round(o['two'], 12), round(o['one'], 12)], [round(ph(L), 12), round(ph([keep]), 12)], ctx)
        same = o['src'][0] == o['src'][1]; ls = [keep] if same else L
        for e, nm in ((.5, 'half'), (1, 'base'), (2, 'double')): rec('ch5 R5 敏感度', o['sens'][nm], ph(ls, e), ctx + nm)
    elif k == 'demo':
        kv = dict(zip('KDPVRW', o['kv'])); sc = {g: round(score(g, min(3, kv[g])), 3) for g in kv}; ctx = f"k={o['kv']}"
        f80 = [g for g in kv if sc[g] >= .8]; f50 = [g for g in kv if sc[g] >= .5]; n_s = 0
        rec('ch6 R2 m80/D80/new50', o['r'], [len(f80), sum(WT[g] for g in f80), len(f50) - len(f80)], ctx, size=sum(o['kv']))
        if o['d0'] is not None:
            fl = o['fl']; s0 = [round(score(g, 0), 3) for g in fl]; bits = [-math.log2(x) for x in s0]
            for a, b in zip(o['bits'], bits): rec('ch6 R3 bits', a, b, ctx, size=len(fl))
            top = fl[bits.index(max(bits))]; rec('ch6 R3 first_open', o['first'], ZH[top], ctx, size=len(fl))
            order = (['R'] if 'R' in fl else []) + sorted([g for g in fl if g != 'R'], key=lambda g: math.log2(round(score(g, 0), 3))); nf = kv[[g for g in order if g != 'V'][0]]
            mT = 10 + 60 * nf + 30 * (nf >= 2); vT = nf * 16 * 3.75 ** 2; rec('ch6 R3 p_safe_k', o['psafe'], Phi((o['d0'] + 70 - mT) / math.sqrt(vT + 2 * 400 / 12)), ctx, 1e-9, len(fl))
            rec('ch6 R3 她翻的順序', o['order'], order, ctx, size=len(fl))
            if order[0] != top: extra['ch6 R3 first_open 跟遊戲實際第一個翻的人不同'] += 1; exs.setdefault('ch6r3', f"k={o['kv']} fl={fl} first_open={ZH[top]} 實際={ZH[order[0]]}")
            extra['ch6 R3 局數'] += 1
    elif k == 'habit':
        W, Sx, D = o['h']; th = [F(W + 1, 8), F(Sx + 1, 7), F(D + 1, 6)]; ctx = str(o['h'])
        for a, b in zip(o['theta'], th): rec('ch6 R5 theta', a, b, ctx, size=W + Sx + D)
        A = {'1A': (1,1,1), '1B': (1,0,0), '1C': (0,0,0)}; s = {q: math.prod(t if a else 1 - t for t, a in zip(th, v)) for q, v in A.items()}
        top = max(s, key=lambda q: (s[q], A[q][0], -ord(q[1]))); zone = {'1A': 'B', '1B': 'D', '1C': 'B'}; pri = {q: F(8, 10) if q == top else F(1, 10) for q in s}; lk = {q: pri[q] * (zone[q] == zone[top]) for q in s}; z = sum(lk.values())
        for i, q in enumerate(('1A', '1B', '1C')): rec('ch6 R5 post_r1（R 終端）', o['post'][i], lk[q] / z, ctx, 1e-9, W + Sx + D); rec('ch6 R5 post_r1（畫面）', o['core'][i], lk[q] / z, ctx, 1e-9, W + Sx + D)
print(f"{'項目':<34}{'筆數':>7}{'不一致':>7}  最大誤差  最小反例")
for n, s in S.items(): print(f"{n} | {s['n']} | {s['bad']} | {s['maxerr']:.2e} | {s['ex'][1] if s['ex'] else '—'}")
print(dict(extra)); print(exs)
json.dump(dict(summary=S, judge=judge, extra=extra), open(f'{d}/result.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
