"""瀏覽器實際點：用 ?qa=1 的除錯掛鉤跳到指定段落，自由／積木模式送出，截圖。用法：python browser_probe.py <網址> <輸出資料夾>"""
import sys, time, json
from playwright.sync_api import sync_playwright
URL, OUT = sys.argv[1:]
def drive(pg, until, limit=150, pick=None):
    """一直跳台詞、按得到的推進鈕，直到 until() 為真"""
    t0 = time.time()
    while time.time() - t0 < limit:
        if until(): return True
        try:
            for sel in (pick or []):
                b = pg.locator(sel).first
                if b.count() and b.is_visible() and b.is_enabled(): b.click(timeout=800)
            pg.evaluate("()=>{window.__ci&&window.__ci.skip()}"); pg.keyboard.press(' ')
        except Exception: pass
        pg.wait_for_timeout(250)
    return False
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--mute-audio'])
    def page(mode):
        cx = br.new_context(viewport={'width': 1280, 'height': 720}, accept_downloads=True)
        cx.add_init_script(f"try{{localStorage.setItem('ci_r_mode_v17','{mode}')}}catch(e){{}}")
        pg = cx.new_page(); pg.goto(URL + '?qa=1'); pg.wait_for_function('()=>!!window.__ci', timeout=60000); return pg
    res = {}
    for name, mode, phase, extra, pick in [
        ('ch1_exit_S', 'blocks', 'EXIT_SEG1', {}, ['[data-testid^="exit-rules"]', 'button:has-text("開始監控")', 'button:has-text("單次可疑")']),
        ('ch4_r6', 'blocks', 'CH4_HUB_EPILOGUE', {}, ['[data-testid*="monitor"]', '[data-choice]', 'button:has-text("驗證表")'])]:
        try:
            pg = page(mode); pg.evaluate("([ph,ex])=>window.__ci.patch({phase:ph,...ex})", [phase, extra])
            ok = drive(pg, lambda: pg.locator('[data-testid="r-task"]').count() > 0, 120, pick)
            pg.screenshot(path=f'{OUT}/{name}_task.png'); res[name] = {'task': ok, 'text': pg.locator('[data-testid="r-task"]').inner_text()[:400] if ok else pg.locator('body').inner_text()[:600]}
            if ok:
                pg.locator('[data-testid="r-task"]').get_by_text('自由', exact=True).first.click(timeout=3000) if pg.locator('[data-testid="r-task"]').get_by_text('自由', exact=True).count() else pg.locator('button:has-text("自由")').first.click(timeout=3000)
                pg.wait_for_timeout(400)
                code = {'ch1_exit_S': 'risk <- c("被跟" = 0.25, "沒被跟" = 0.75)\nscore <- risk * c(15/11, 1)\nrisk <- score / sum(score)\nround(risk["被跟"], 3)', 'ch4_r6': 'scores <- sort(kestrel_cap$kestrel_score, decreasing = TRUE)\nmid_cnt <- sum(scores >= 0.2 & scores < 0.2)\nmax_gap <- max(abs(diff(scores)))\nc(mid_cnt = mid_cnt, max_gap = max_gap)'}[name]
                box = pg.locator('[data-testid="r-free"]'); box = box if box.evaluate('e=>e.tagName') == 'TEXTAREA' else box.locator('textarea'); box.fill(code)
                pg.locator('[data-testid="r-run"]').click(); pg.wait_for_timeout(900)
                res[name]['status'] = pg.locator('[data-testid="r-status"]').inner_text(); res[name]['result'] = pg.locator('[data-testid="r-output"]').inner_text()[:500]
                pg.screenshot(path=f'{OUT}/{name}_result.png')
        except Exception as e: res[name] = {**res.get(name, {}), 'err': str(e)[:400]}
    print(json.dumps(res, ensure_ascii=False, indent=1)); br.close()
