// Единый интерфейс раннера: run / sim / pip / stop. Для backend замените PyodideRunner на RemoteRunner.
export class PyodideRunner {
  constructor(cfg, h) { this.cfg = cfg; this.h = h; this.running = false; this.cur = null; this.kind = ''; this.start(); }
  start() {
    this.state = 'loading'; this.error = '';
    this.ready = new Promise(r => { this._ready = r; });
    this.h.onState('loading');
    try { this.worker = new Worker(new URL('./worker.js', import.meta.url)); }
    catch (e) { return this._fail('Не удалось создать Worker: ' + e.message); }
    this.worker.onmessage = e => this._msg(e.data);
    this.worker.onerror = e => this._fail('Ошибка загрузки Python: ' + (e.message || 'нет сети?'));
    this.worker.postMessage({ type: 'init', url: this.cfg.pyodideUrl });
  }
  _fail(msg) { this.state = 'error'; this.error = msg; this._ready(false); this.h.onState('error', msg); }
  _msg(m) {
    if (m.type === 'ready') { this.state = 'ready'; this._ready(true); this.h.onState('ready'); }
    else if (m.type === 'initerror') this._fail(m.message);
    else if (m.type === 'out' || m.type === 'err') this.h.onOut(m.text, m.type === 'err', this.kind);
    else if (m.type === 'chat') this.h.onChat(m);
    else if (m.type === 'simready') this.h.onSimReady(m);
    else if (m.type === 'pipout') { if (this.pipLine) this.pipLine(m.text); }
    else if (m.type === 'pipdone') this._finish(m.ok ? { status: 'ok' } : { status: 'error', message: m.message });
    else if (m.type === 'done') this._finish(m.result);
  }
  async _go(kind, msg, ms) {
    if (this.state === 'error') this.start();
    if (this.state === 'loading') await this.ready;
    if (this.state !== 'ready') return { status: 'unavailable', message: this.error };
    if (this.running) return { status: 'busy' };
    this.running = true; this.kind = kind;
    return new Promise(resolve => {
      this.cur = resolve;
      this.timer = setTimeout(() => this._kill('timeout'), ms);
      this.worker.postMessage(msg);
    });
  }
  run(code, files, name) { return this._go('run', { type: 'run', code, files, name }, this.cfg.timeoutMs); }
  sim(ev) { return this._go('sim', { type: 'sim', ev }, 15000); }
  pip(packages, onLine) { this.pipLine = onLine; return this._go('pip', { type: 'pip', packages }, 180000); }
  _finish(result) { clearTimeout(this.timer); this.running = false; const r = this.cur; this.cur = null; if (r) r(result); }
  stop(kind) { if (this.cur && (!kind || this.kind === kind)) this._kill('cancelled'); }
  _kill(status) {
    clearTimeout(this.timer); this.worker.terminate();
    const r = this.cur; this.cur = null; this.running = false;
    if (r) r({ status });
    this.start();
  }
}

export class RemoteRunner {
  constructor(cfg, h) { this.running = false; this.state = 'error'; h.onState('error', 'Backend не подключён'); }
  async _no() { return { status: 'unavailable', message: 'Серверная часть не подключена.' }; }
  run() { return this._no(); } sim() { return this._no(); } pip() { return this._no(); } stop() {}
}

export const createRunner = (cfg, h) => (cfg.runtime === 'remote' ? new RemoteRunner(cfg, h) : new PyodideRunner(cfg, h));
