/* Carbon Lab 데모 공통 유틸 — 의존성 없는 SVG 차트 */
const Lab = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = (v, d = 2) => (isFinite(v) ? v : 0).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NS = 'http://www.w3.org/2000/svg';

  function donut(el, parts, center = '') {
    const total = parts.reduce((s, p) => s + Math.max(0, p.v), 0) || 1;
    const R = 62, r = 40, cx = 80, cy = 80;
    let a0 = -Math.PI / 2, paths = '';
    parts.forEach(p => {
      const frac = Math.max(0, p.v) / total; if (frac <= 0) return;
      const a1 = a0 + frac * Math.PI * 2 - (frac === 1 ? 1e-4 : 0);
      const big = a1 - a0 > Math.PI ? 1 : 0;
      const P = (rad, a) => `${cx + rad * Math.cos(a)} ${cy + rad * Math.sin(a)}`;
      paths += `<path d="M${P(R, a0)} A${R} ${R} 0 ${big} 1 ${P(R, a1)} L${P(r, a1)} A${r} ${r} 0 ${big} 0 ${P(r, a0)}Z" fill="${p.c}"><title>${esc(p.k)} ${fmt(frac * 100, 1)}%</title></path>`;
      a0 = a1;
    });
    el.innerHTML = `<svg viewBox="0 0 160 160">${paths}<text x="80" y="78" text-anchor="middle" style="font-size:15px;font-weight:800;fill:#e8eef8">${center}</text><text x="80" y="95" text-anchor="middle">total</text></svg>`;
  }

  function legend(el, parts, unit = '') {
    const total = parts.reduce((s, p) => s + Math.max(0, p.v), 0) || 1;
    el.innerHTML = parts.map(p => `<span><i style="background:${p.c}"></i>${esc(p.k)} <b class="num">${fmt(p.v, 1)}</b>${unit} · ${fmt(p.v / total * 100, 1)}%</span>`).join('');
  }

  /* 누적 세로 막대: labels[], series[{k,c,vals[]}] */
  function stacked(el, labels, series, h = 190) {
    const W = 560, H = h, pad = { l: 40, r: 8, t: 10, b: 22 };
    const sums = labels.map((_, i) => series.reduce((s, se) => s + Math.max(0, se.vals[i] || 0), 0));
    const max = Math.max(...sums, 1e-9) * 1.1;
    const bw = (W - pad.l - pad.r) / labels.length;
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const y = pad.t + (H - pad.t - pad.b) * (1 - k / 4);
      g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,.06)"/><text x="${pad.l - 6}" y="${y + 3}" text-anchor="end">${fmt(max * k / 4, max * k / 4 >= 100 ? 0 : 1)}</text>`;
    }
    labels.forEach((lb, i) => {
      let y = H - pad.b;
      const x = pad.l + i * bw + bw * .18, w = bw * .64;
      series.forEach(se => {
        const v = Math.max(0, se.vals[i] || 0), hh = v / max * (H - pad.t - pad.b);
        if (hh > 0) g += `<rect x="${x}" y="${y - hh}" width="${w}" height="${hh}" rx="2" fill="${se.c}"><title>${esc(lb)} · ${esc(se.k)}: ${fmt(v)}</title></rect>`;
        y -= hh;
      });
      g += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${esc(lb)}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg>`;
  }

  /* 워터폴: steps[{k,v,c}] 마지막은 합계 */
  function waterfall(el, steps, totalLabel = '합계') {
    const W = 560, H = 200, pad = { l: 40, r: 8, t: 12, b: 34 };
    let run = 0; const bars = steps.map(s => { const a = run; run += s.v; return { ...s, a, b: run }; });
    bars.push({ k: totalLabel, a: 0, b: run, c: 'url(#wg)', total: true });
    const max = Math.max(...bars.map(b => Math.max(b.a, b.b)), 1e-9) * 1.12;
    const min = Math.min(0, ...bars.map(b => Math.min(b.a, b.b)));
    const sy = v => pad.t + (H - pad.t - pad.b) * (1 - (v - min) / (max - min));
    const bw = (W - pad.l - pad.r) / bars.length;
    let g = `<defs><linearGradient id="wg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>`;
    g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${sy(0)}" y2="${sy(0)}" stroke="rgba(255,255,255,.15)"/>`;
    bars.forEach((b, i) => {
      const x = pad.l + i * bw + bw * .15, w = bw * .7, y1 = sy(Math.max(b.a, b.b)), y2 = sy(Math.min(b.a, b.b));
      g += `<rect x="${x}" y="${y1}" width="${w}" height="${Math.max(1, y2 - y1)}" rx="3" fill="${b.c}" opacity="${b.total ? 1 : .85}"><title>${esc(b.k)}: ${fmt(b.b - b.a, 3)}</title></rect>`;
      g += `<text x="${x + w / 2}" y="${y1 - 4}" text-anchor="middle" style="fill:#e8eef8">${(b.total ? '' : (b.b - b.a >= 0 ? '+' : '')) + fmt(b.b - b.a, 2)}</text>`;
      g += `<text x="${x + w / 2}" y="${H - 18}" text-anchor="middle">${esc(b.k)}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg>`;
  }

  function csv(name, rows) {
    const body = '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  return { $, $$, fmt, esc, donut, legend, stacked, waterfall, csv, flash };
})();
