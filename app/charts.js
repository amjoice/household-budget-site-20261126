// Hand-rolled SVG charts: donut, horizontal bars, monthly trend and rings.
// Every chart is a pure function of its data and returns an SVG string.

import { esc, moneyShort } from './format.js';

export function donutChart(slices, { size = 190, currency = 'USD', centreLabel = '', centreValue = '' } = {}) {
  const total = slices.reduce((s, x) => s + x.amount, 0) || 1;
  const r = size / 2 - 6;
  const inner = r * 0.62;
  const cx = size / 2;
  const cy = size / 2;
  let angle = -Math.PI / 2;
  const paths = slices.map((slice) => {
    const sweep = (slice.amount / total) * Math.PI * 2;
    const a0 = angle;
    const a1 = angle + sweep;
    angle = a1;
    const large = sweep > Math.PI ? 1 : 0;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const x2 = cx + inner * Math.cos(a1), y2 = cy + inner * Math.sin(a1);
    const x3 = cx + inner * Math.cos(a0), y3 = cy + inner * Math.sin(a0);
    const d = slices.length === 1
      ? `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 M ${cx - inner} ${cy} a ${inner} ${inner} 0 1 1 ${2 * inner} 0 a ${inner} ${inner} 0 1 1 ${-2 * inner} 0`
      : `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} A ${inner} ${inner} 0 ${large} 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z`;
    return `<path d="${d}" fill="${slice.color}" fill-rule="evenodd"><title>${esc(slice.category)}: ${esc(moneyShort(slice.amount, currency))}</title></path>`;
  }).join('');
  return `<svg viewBox="0 0 ${size} ${size}" class="chart donut" role="img" aria-label="Spending by category donut chart">${paths}<text x="${cx}" y="${cy - 4}" text-anchor="middle" class="donut-value">${esc(centreValue)}</text><text x="${cx}" y="${cy + 15}" text-anchor="middle" class="donut-label">${esc(centreLabel)}</text></svg>`;
}

export function hBars(rows, { currency = 'USD', max = null } = {}) {
  const top = max ?? Math.max(...rows.map((r) => r.amount), 1);
  return rows.map((r) => `
    <div class="hbar-row">
      <span class="hbar-name">${esc(r.category ?? r.label)}</span>
      <span class="hbar-track"><span class="hbar-fill" style="width:${Math.max(2, (r.amount / top) * 100).toFixed(1)}%;background:${r.color ?? '#14532d'}"></span></span>
      <span class="hbar-value">${esc(moneyShort(r.amount, currency))}</span>
    </div>`).join('');
}

export function trendChart(months, { width = 640, height = 230, currency = 'USD' } = {}) {
  const padL = 44, padR = 10, padT = 14, padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const max = Math.max(...months.flatMap((m) => [m.income, m.spending + m.saved]), 1) * 1.12;
  const step = plotW / months.length;
  const barW = Math.min(16, step * 0.24);
  const y = (v) => padT + plotH - (v / max) * plotH;
  const grid = [0, 0.5, 1].map((f) => {
    const v = max * f;
    return `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${width - padR}" y2="${y(v).toFixed(1)}" class="grid-line"/><text x="${padL - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" class="axis-label">${esc(moneyShort(v, currency))}</text>`;
  }).join('');
  const bars = months.map((m, i) => {
    const cx = padL + step * i + step / 2;
    const out = m.spending + m.saved;
    return `<g>
      <rect x="${(cx - barW - 1.5).toFixed(1)}" y="${y(m.income).toFixed(1)}" width="${barW}" height="${(padT + plotH - y(m.income)).toFixed(1)}" rx="2" class="bar-income"><title>${esc(m.label)} income ${esc(moneyShort(m.income, currency))}</title></rect>
      <rect x="${(cx + 1.5).toFixed(1)}" y="${y(out).toFixed(1)}" width="${barW}" height="${(padT + plotH - y(out)).toFixed(1)}" rx="2" class="bar-out"><title>${esc(m.label)} out ${esc(moneyShort(out, currency))}</title></rect>
      <text x="${cx.toFixed(1)}" y="${height - 8}" text-anchor="middle" class="axis-label">${esc(m.short)}</text>
    </g>`;
  }).join('');
  const points = months.map((m, i) => {
    const cx = padL + step * i + step / 2;
    return `${cx.toFixed(1)},${y(m.left + m.saved).toFixed(1)}`;
  }).join(' ');
  const dots = months.map((m, i) => {
    const cx = padL + step * i + step / 2;
    return `<circle cx="${cx.toFixed(1)}" cy="${y(m.left + m.saved).toFixed(1)}" r="3.2" class="net-dot"><title>${esc(m.label)} kept ${esc(moneyShort(m.left + m.saved, currency))}</title></circle>`;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" class="chart trend" role="img" aria-label="Income versus spending by month">${grid}${bars}<polyline points="${points}" class="net-line"/>${dots}</svg>`;
}

export function progressRing(fraction, { size = 92, color = '#14532d', label = '' } = {}) {
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, fraction));
  return `<svg viewBox="0 0 ${size} ${size}" class="chart ring" role="img" aria-label="${esc(label)}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-track"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fill" stroke="${color}" stroke-dasharray="${(c * clamped).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="${size / 2}" y="${size / 2 + 5}" text-anchor="middle" class="ring-value">${Math.round(clamped * 100)}%</text>
  </svg>`;
}

export function sparkline(values, { width = 120, height = 34, color = '#14532d' } = {}) {
  if (!values.length) return '';
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${((i / Math.max(1, values.length - 1)) * (width - 4) + 2).toFixed(1)},${(height - 3 - ((v - min) / span) * (height - 6)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${width} ${height}" class="chart spark" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>`;
}
