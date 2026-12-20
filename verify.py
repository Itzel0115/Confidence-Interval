"""Recompute in a scratch copy. Never overwrite the game or the submitted CSVs."""
from pathlib import Path
import os, shutil, subprocess, sys, tempfile, time
root = Path(__file__).resolve().parent
env = dict(os.environ, PYTHONIOENCODING='utf-8')
if os.name == 'nt':
    env.update(LANG='English_United States.utf8', LC_ALL='English_United States.utf8')
rs = shutil.which('Rscript') or os.environ.get('RSCRIPT') or 'C:/Program Files/R/R-4.3.1/bin/Rscript.exe'
start = time.monotonic()
with tempfile.TemporaryDirectory() as folder:
    base = Path(folder)/'BUILD'
    for name in ['stats_py','stats_r','game/public/data']:
        shutil.copytree(root/'BUILD'/name, base/name, ignore=shutil.ignore_patterns('.venv','__pycache__','.pytest_cache'))
    def run(*cmd):
        print('>', *cmd, flush=True)
        subprocess.run(cmd, cwd=base, env=env, check=True)
    if '--regenerate' in sys.argv:
        for script in ['generate_truth','generate_sp2_truth','sp3_model','sp4_model','sp5_model','sp6_model']:
            run(sys.executable, 'stats_py/'+script+'.py')
    run(sys.executable,'-m','pytest','-q','-p','no:cacheprovider','stats_py')
    for chapter in range(1,7):
        run(rs,'--vanilla',f'stats_r/verify_sp{chapter}.R')
print('All checks passed in %.1f s' % (time.monotonic()-start))

