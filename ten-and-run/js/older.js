// For iPadOS 15.4 to 16.3 and old Android web views: stand-ins for what they lack. Plain old JavaScript only (tools/syntax.cjs checks it). On a newer browser this file does nothing.
(function () {
  'use strict';
  function lay(o, n, f) { if (!o[n]) Object.defineProperty(o, n, { value: f, writable: true, configurable: true }); }
  function at(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; }
  lay(Array.prototype, 'at', at); lay(String.prototype, 'at', at); lay(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
  lay(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  if (window.CanvasRenderingContext2D) lay(CanvasRenderingContext2D.prototype, 'roundRect', function (x, y, w, h, r) {
    var q = r === undefined ? [0] : typeof r === 'number' ? [r] : Array.prototype.slice.call(r), a = q[0], b = q.length > 1 ? q[1] : a, c = q.length > 2 ? q[2] : a, d = q.length > 3 ? q[3] : b, k = Math.min(1, Math.abs(w) / Math.max(a + b, c + d, 1e-6), Math.abs(h) / Math.max(a + d, b + c, 1e-6)); a *= k; b *= k; c *= k; d *= k;
    this.moveTo(x + a, y); this.lineTo(x + w - b, y); this.arcTo(x + w, y, x + w, y + b, b); this.lineTo(x + w, y + h - c); this.arcTo(x + w, y + h, x + w - c, y + h, c); this.lineTo(x + d, y + h); this.arcTo(x, y + h, x, y + h - d, d); this.lineTo(x, y + a); this.arcTo(x, y, x + a, y, a); this.closePath();
  });
  // Lengths by the size of the stage (cqw, cqh) and @container came with Safari 16 and Chrome 105. Without them: the same style sheets with var(--cqw) in their place, measured here.
  window.CQ = function (s) { return s; }; if (window.CSS && CSS.supports && CSS.supports('width', '1cqw')) return;
  var unit = /(-?(?:\d+\.?\d*|\.\d+))cq([wh])\b/g, cq = window.CQ = function (s) { return typeof s === 'string' && s.indexOf('cq') >= 0 ? s.replace(unit, 'calc($1 * var(--cq$2))') : s; }, sheets = [], size = document.createElement('style'), was = '';
  document.documentElement.className += ' older'; document.head.appendChild(size);
  function box() { var s = document.getElementById('ui') || document.getElementById('stage'), e = document.querySelector('.sd'); var r = s ? s.getBoundingClientRect() : { width: 0, height: 0 }; return { w: r.width, h: r.height, side: e ? e.clientWidth : 0 }; }
  function yes(cond, b) { var m = /min-aspect-ratio:\s*([\d.]+)\s*\/\s*([\d.]+)/.exec(cond); if (m) return b.h > 0 && b.w / b.h >= m[1] / m[2]; m = /min-width:\s*([\d.]+)px/.exec(cond); return m ? b.side >= +m[1] : false; }
  function fit() { var b = box(), now, i; if (!b.w) return; size.textContent = '#stage{--cqw:' + b.w / 100 + 'px;--cqh:' + b.h / 100 + 'px}.sd{--cqw:' + b.side / 100 + 'px;--cqh:' + b.h / 100 + 'px}';
    for (i = 0; i < sheets.length; i++) { now = sheets[i].text.replace(/@container\s*([^{]*)\{/g, function (a, c) { return '@media ' + (yes(c, b) ? 'all' : 'not all') + '{'; }); if (now !== sheets[i].now) sheets[i].el.textContent = sheets[i].now = now; } }
  function take(link) { var x = new XMLHttpRequest(), el; if (link.taken) return; link.taken = 1; try { x.open('GET', link.href, false); x.send(); } catch (e) { return; } if (!x.responseText) return; el = document.createElement('style'); link.parentNode.insertBefore(el, link.nextSibling); link.disabled = true; link.media = 'not all'; sheets.push({ el: el, text: cq(x.responseText), now: '' }); }
  function look() { var L = document.querySelectorAll('link[rel="stylesheet"]'), n = sheets.length, i; for (i = 0; i < L.length; i++) take(L[i]); if (n !== sheets.length) fit(); }
  function hook(name) { var d = Object.getOwnPropertyDescriptor(Element.prototype, name); if (d && d.set) Object.defineProperty(Element.prototype, name, { get: d.get, set: function (v) { d.set.call(this, cq(v)); }, configurable: true, enumerable: d.enumerable }); }
  hook('innerHTML'); hook('outerHTML'); var ins = Element.prototype.insertAdjacentHTML; Element.prototype.insertAdjacentHTML = function (p, s) { return ins.call(this, p, cq(s)); };
  look(); fit(); new MutationObserver(look).observe(document.head, { childList: true }); addEventListener('resize', fit); if (window.ResizeObserver) new ResizeObserver(fit).observe(document.getElementById('stage'));
  setInterval(function () { var b = box(), k = b.w + ' ' + b.h + ' ' + b.side; if (k !== was) { was = k; fit(); } }, 500); // the side panels come later
})();
