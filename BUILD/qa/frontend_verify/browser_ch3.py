"""第三章第三段：自由模式把倍數一行寫完（沒有 win_pay），看過關後牌桌怎麼樣。用法：python browser_ch3.py <網址> <資料夾>"""
import sys, json, time
from playwright.sync_api import sync_playwright
URL, OUT = sys.argv[1:]; st = json.load(open(f'{OUT}/ch3_state.json'))
P3 = '''
# 押很多手以後（自己寫）
up_times <- (1 + floor(stakes * (tide - 1) / (10 * (9 - tide))) * 10 / bank)^p_up * (1 - stakes / 2 / bank)^p_tie * (1 - stakes / bank)^p_down
best <- stakes[which.max(up_times)]
best'''
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--mute-audio'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720}); pg.add_init_script("localStorage.setItem('ci_r_mode_v17','free')"); pg.goto(URL + '?qa=1'); pg.wait_for_function('()=>!!window.__ci', timeout=60000)
    pg.evaluate("s=>{const g=window.__ci.gs();window.__ci.patch({phase:'CH3_WS_MAIN',ch3:{...g.ch3,...s,resume:true,cardRead:true,demoFlips:4,conf4:5,h8:'A',table:'A',beats:['boarded','table','rules','rules-talk','demo-1','demo-2','demo-3','demo-4','h3-023','h3-025','h4-028','h4-031R','h4-033R','h5-035Q','h5-035N','h11-046R']}})}", st)
    def wait(sel, n=90):
        for _ in range(n * 3):
            if pg.locator(sel).count(): return True
            pg.evaluate("()=>window.__ci.skip()"); pg.wait_for_timeout(330)
        return False
    ok = wait('[data-testid="r-task"]'); out = {'task': ok}
    if ok:
        box = pg.locator('[data-testid="r-free"]'); box = box if box.evaluate('e=>e.tagName') == 'TEXTAREA' else box.locator('textarea')
        out['prefill_tail'] = box.input_value()[-260:]; box.fill(st['toolCode'] + P3); pg.locator('[data-testid="r-run"]').click(); pg.wait_for_timeout(1200)
        out['status'] = pg.locator('[data-testid="r-status"]').inner_text(); out['result'] = pg.locator('[data-testid="r-output"]').inner_text()[:300]; pg.screenshot(path=f'{OUT}/ch3_stage3_pass.png')
        pg.locator('[data-testid="r-continue"]').last.click(); 
        for _ in range(20): pg.evaluate("()=>window.__ci.skip()"); pg.wait_for_timeout(300)
        out['after'] = [l for l in pg.locator('body').inner_text().split('\n') if any(w in l for w in ('win_pay', '跑不', 'Error', '錯'))]; pg.screenshot(path=f'{OUT}/ch3_stage3_after.png')
    else: pg.screenshot(path=f'{OUT}/ch3_fail.png')
    print(json.dumps(out, ensure_ascii=False, indent=1)); br.close()
