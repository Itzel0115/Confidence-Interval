"""結算卡真的點「下載」：用 ?qa=1 掛鉤到各章結算（第四章先真的做完 R6），存下載檔。用法：python browser_download.py <網址> <資料夾>"""
import sys, json
from playwright.sync_api import sync_playwright
URL, OUT = sys.argv[1:]; res = {}
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--mute-audio'])
    def go(name, q, patch, btn, r_first=None):
        cx = br.new_context(viewport={'width': 1280, 'height': 720}, accept_downloads=True); pg = cx.new_page()
        try:
            pg.goto(URL + q); pg.wait_for_function('()=>!!window.__ci', timeout=60000); pg.evaluate("s=>window.__ci.patch(s)", patch)
            for i in range(500):
                b = pg.locator(f'[data-testid="{btn}"]')
                if b.count() and b.first.is_visible(): break
                pg.evaluate("()=>window.__ci.skip()")
                for sel in ('[data-testid="r-continue"]', '[data-testid="ch4-summary-open"]', 'button:has-text("展開")', '[data-choice]', 'button:has-text("下一步")', 'button:has-text("結束本章")'):
                    x = pg.locator(sel)
                    if x.count() and x.first.is_visible():
                        try: x.first.click(timeout=500)
                        except Exception: pass
                if r_first and pg.locator('[data-testid="r-run"]').count():
                    try:
                        if not pg.locator('[data-testid="r-free"]').count(): pg.locator('[data-testid="r-task"]').get_by_text('自由', exact=True).first.click(timeout=600)
                        box = pg.locator('[data-testid="r-free"]'); box = box if box.evaluate('e=>e.tagName') == 'TEXTAREA' else box.locator('textarea'); box.fill(r_first); pg.locator('[data-testid="r-run"]').click(timeout=600)
                    except Exception: pass
                pg.wait_for_timeout(200)
            with pg.expect_download(timeout=8000) as d: pg.locator(f'[data-testid="{btn}"]').first.click()
            f = d.value; f.save_as(f'{OUT}/dl_{name}_{f.suggested_filename}'); res[name] = f.suggested_filename
        except Exception as e: res[name] = 'ERR ' + str(e)[:200]; pg.screenshot(path=f'{OUT}/dl_{name}_fail.png')
        cx.close()
    go('ch4', '?qa=1', {'phase': 'CH4_HUB_EPILOGUE'}, 'ch4-download-r', 'scores <- sort(kestrel_cap$kestrel_score, decreasing = TRUE)\nmid_cnt <- sum(scores >= 0.2 & scores < 0.6)\nmax_gap <- max(abs(diff(scores)))\nc(mid_cnt = mid_cnt, max_gap = max_gap)')
    go('ch5', '?qa=1&stage=SUMMARY', {'phase': 'CH5'}, 'ch5-download-r')
    go('ch6', '?qa=1&stage=SUMMARY', {'phase': 'CH6'}, 'ch6-download-r')
    print(json.dumps(res, ensure_ascii=False)); br.close()
