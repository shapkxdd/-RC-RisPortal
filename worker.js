// Python (Pyodide) в Web Worker: интерфейс не блокируется.
let py = null;
const post = m => self.postMessage(m);

const PY = `
import ast, sys, json, asyncio, traceback
_FLAGS = ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
async def _execute(src):
    try:
        code = compile(src, 'main.py', 'exec', flags=_FLAGS)
    except SyntaxError as e:
        return json.dumps({'status': 'syntax', 'type': type(e).__name__, 'line': e.lineno or 0,
                           'msg': e.msg or str(e), 'text': (e.text or '').rstrip('\\n')})
    try:
        r = eval(code, {'__name__': '__main__'})
        if asyncio.iscoroutine(r):
            await r
        return json.dumps({'status': 'ok'})
    except SystemExit:
        return json.dumps({'status': 'ok'})
    except BaseException as e:
        tb = e.__traceback__
        lines = [f.lineno for f in traceback.extract_tb(tb) if f.filename == 'main.py']
        shown = tb.tb_next or tb
        return json.dumps({'status': 'runtime', 'type': type(e).__name__, 'line': lines[-1] if lines else 0,
                           'traceback': ''.join(traceback.format_exception(type(e), e, shown))})
    finally:
        sys.stdout.flush(); sys.stderr.flush()

_repl_g = {'__name__': '__console__'}
async def _repl(src):
    try:
        try:
            code = compile(src, '<stdin>', 'eval', flags=_FLAGS); ev = True
        except SyntaxError:
            code = compile(src, '<stdin>', 'exec', flags=_FLAGS); ev = False
        r = eval(code, _repl_g)
        if asyncio.iscoroutine(r):
            r = await r
        if ev and r is not None:
            _repl_g['_'] = r
            print(repr(r))
        return json.dumps({'status': 'ok'})
    except SyntaxError as e:
        return json.dumps({'status': 'error', 'text': type(e).__name__ + ': ' + str(e.msg)})
    except SystemExit:
        return json.dumps({'status': 'ok'})
    except BaseException as e:
        tb = e.__traceback__
        return json.dumps({'status': 'error', 'text': ''.join(traceback.format_exception(type(e), e, tb.tb_next or tb)).rstrip()})
    finally:
        sys.stdout.flush(); sys.stderr.flush()
`;

const MODS = { pytelegrambotapi: 'telebot', 'python-telegram-bot': 'telegram', pillow: 'PIL', beautifulsoup4: 'bs4', pyyaml: 'yaml', 'opencv-python': 'cv2', 'scikit-learn': 'sklearn', 'python-dotenv': 'dotenv', 'pymongo': 'pymongo' };
const friendly = (name, err) => {
  const msg = String(err && err.message || err);
  const last = msg.trim().split('\n').pop();
  if (/pure Python 3 wheel|pure python/i.test(msg)) return `«${name}» нельзя поставить в браузере: в пакете нативный код (нет чистого Python-колеса). Подробности: ${last}`;
  if (/fetch|network|CORS/i.test(msg)) return `Нет доступа к PyPI. Проверьте интернет. Подробности: ${last}`;
  if (/requirement|conflict|Cannot|incompatible/i.test(msg)) return `Конфликт версий зависимостей у «${name}». Подробности: ${last}`;
  return last || msg;
};

async function exec(fn, src) {
  try { await py.loadPackagesFromImports(src); } catch (e) { /* пакета нет в каталоге Pyodide — не страшно */ }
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
      await py.runPythonAsync(PY);
      try { await py.loadPackage('ssl'); } catch (e) { /* ssl нужен requests/telebot */ }
      post({ type: 'ready' });
    } else if (m.type === 'run') {
      post({ type: 'done', result: await exec('_execute', m.code) });
    } else if (m.type === 'repl') {
      post({ type: 'done', result: await exec('_repl', m.src) });
    } else if (m.type === 'pip') {
      await py.loadPackage('micropip');
      const mp = py.pyimport('micropip');
      for (const name of m.packages) {
        post({ type: 'pipout', text: 'Установка ' + name + '…' });
        try { await mp.install(name); } catch (err) { return post({ type: 'pipdone', ok: false, message: friendly(name, err) }); }
        const base = name.split(/[\[=<>!~ ]/)[0].toLowerCase();
        const mod = MODS[base] || base.replace(/-/g, '_');
        const r = py.runPython(`import importlib\ntry:\n    importlib.import_module(${JSON.stringify(mod)})\n    _ok = True\nexcept Exception as e:\n    _ok = type(e).__name__ + ': ' + str(e)\n_ok`);
        post({ type: 'pipout', text: r === true ? `Установлено: ${name} (import ${mod} работает)` : `Установлено: ${name}, но import ${mod} не удался:\n${r}\nДля полного текста ошибки введите в Terminal: import ${mod}` });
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
