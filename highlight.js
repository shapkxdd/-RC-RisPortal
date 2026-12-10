// Подсветка в стиле PyCharm (Darcula)
const KW = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case'.split(' '));
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const RE = /(#[^\n]*)|((?:[rRbBfFuU]{0,2})(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(@[\w.]+)|(\b\d[\d_]*\.?\d*(?:[eE][+-]?\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;
const wrap = (c, t) => `<span class="${c}">${t}</span>`;

export function highlight(src) {
  return esc(src).replace(RE, (...a) => {
    const [m, com, str, dec, num, word] = a;
    const off = a[a.length - 2], full = a[a.length - 1];
    if (com) return wrap('c', m);
    if (str) {
      if (/^[a-zA-Z]*[fF]/.test(str.slice(0, 3)) && /^[a-zA-Z]*[fF][a-zA-Z]*["']/.test(str))
        return wrap('s', str.replace(/(^|[^{])(\{[^{}\n]*\})/g, (x, p, b) => p + '</span>' + wrap('fx', b) + '<span class="s">'));
      return wrap('s', m);
    }
    if (dec) return wrap('d', m);
    if (num) return wrap('n', m);
    if (KW.has(word)) return wrap('k', m);
    const before = full.slice(Math.max(0, off - 24), off);
    if (/class\s+$/.test(before)) return wrap('d', m);
    if (/(?:async\s+)?def\s+$/.test(before)) return wrap('f', m);
    if (word === 'self' || word === 'cls') return wrap('m', m);
    if (/^__\w+__$/.test(word)) return wrap('u', m);
    const after = full.slice(off + m.length);
    if (/^\s*\(/.test(after)) return wrap('f', m);
    if (/^[A-Z][A-Z0-9_]*$/.test(word)) return wrap('d', m);
    return m;
  });
}
