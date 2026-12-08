// Python (Pyodide) в Web Worker: интерфейс не блокируется.
let py = null;
const post = m => self.postMessage(m);

const PY = `
import ast, sys, json, asyncio, traceback
_FLAGS = ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
_fname = 'main.py'
async def _execute(src):
    sim.tasks.clear(); sim.engine = None; sim.mid = 0
    try:
        code = compile(src, _fname, 'exec', flags=_FLAGS)
    except SyntaxError as e:
        return json.dumps({'status': 'syntax', 'type': type(e).__name__, 'line': e.lineno or 0,
                           'msg': e.msg or str(e), 'text': (e.text or '').rstrip('\\n')})
    try:
        r = eval(code, {'__name__': '__main__'})
        if asyncio.iscoroutine(r):
            await r
        while sim.tasks:
            await sim.tasks.pop(0)
        return json.dumps({'status': 'ok'})
    except SystemExit:
        return json.dumps({'status': 'ok'})
    except BaseException as e:
        for t in sim.tasks:
            t.cancel()
        sim.tasks.clear()
        tb = e.__traceback__
        lines = [f.lineno for f in traceback.extract_tb(tb) if f.filename == _fname]
        shown = tb.tb_next or tb
        return json.dumps({'status': 'runtime', 'type': type(e).__name__, 'line': lines[-1] if lines else 0,
                           'traceback': ''.join(traceback.format_exception(type(e), e, shown))})
    finally:
        sys.stdout.flush(); sys.stderr.flush()
`;

const MODS = { pytelegrambotapi: 'telebot', 'python-telegram-bot': 'telegram', pillow: 'PIL', beautifulsoup4: 'bs4', pyyaml: 'yaml', 'python-dotenv': 'dotenv' };
const friendly = (name, err) => {
  const msg = String(err && err.message || err), last = msg.trim().split('\n').pop();
  if (/pure Python 3 wheel|pure python/i.test(msg)) return `«${name}» нельзя поставить в браузере: в пакете нативный код. Подробности: ${last}`;
  if (/fetch|network|CORS/i.test(msg)) return `Нет доступа к PyPI. Проверьте интернет. Подробности: ${last}`;
  return last || msg;
};

async function exec(fn, src, load = true) {
  if (load) { try { await py.loadPackagesFromImports(src); } catch (e) { /* пакета нет в каталоге Pyodide */ } }
  py.globals.set('_src', src);
  return JSON.parse(await py.runPythonAsync(`await ${fn}(_src)`));
}

self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      importScripts(m.url);
      py = await loadPyodide();
      py.setStdout({ batched: t => post({ type: 'out', text: t }) });
      py.setStderr({ batched: t => post({ type: 'err', text: t }) });
      const resp = await fetch(new URL('shims.py', self.location.href));
      if (!resp.ok) throw new Error('Не найден файл shims.py — загрузите его в репозиторий рядом с index.html');
      await py.runPythonAsync(await resp.text());
      await py.runPythonAsync(PY);
      try { await py.loadPackage('ssl'); } catch (err) { /* нужен только для реальных библиотек */ }
      post({ type: 'ready' });
    } else if (m.type === 'run') {
      for (const [n, c] of Object.entries(m.files || {})) py.FS.writeFile('/home/pyodide/' + n, c);
      py.globals.set('_fname', m.name || 'main.py');
      post({ type: 'done', result: await exec('_execute', m.code) });
    } else if (m.type === 'sim') {
      post({ type: 'done', result: await exec('_sim_feed', JSON.stringify(m.ev), false) });
    } else if (m.type === 'pip') {
      await py.loadPackage('micropip');
      const mp = py.pyimport('micropip');
      for (const name of m.packages) {
        post({ type: 'pipout', text: 'Установка ' + name + '…' });
        try { await mp.install(name); } catch (err) { return post({ type: 'pipdone', ok: false, message: friendly(name, err) }); }
        const base = name.split(/[\[=<>!~ ]/)[0].toLowerCase(), mod = MODS[base] || base.replace(/-/g, '_');
        const r = py.runPython(`import importlib\ntry:\n    importlib.import_module(${JSON.stringify(mod)})\n    _ok = True\nexcept Exception as e:\n    _ok = type(e).__name__ + ': ' + str(e)\n_ok`);
        post({ type: 'pipout', text: r === true ? `Установлено: ${name}` : `Установлено: ${name}, но import ${mod} не удался:\n${r}` });
      }
      post({ type: 'pipdone', ok: true });
    }
  } catch (err) {
    const message = String(err && err.message || err);
    if (m.type === 'init') post({ type: 'initerror', message });
    else if (m.type === 'pip') post({ type: 'pipdone', ok: false, message });
    else post({ type: 'done', result: { status: 'runtime', type: 'InternalError', line: 0, traceback: message, text: message } });
  }
};
