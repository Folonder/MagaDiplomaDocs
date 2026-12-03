/**
 * Рисунки раздела 2: чёрно-белые схемы модели (методичка запрещает цвет).
 *
 * Запуск:  node "Сборка/figures-chapter2.js"
 * Результат: Диплом/Рисунки/fig-2-*.png
 *
 * Отрисовка — системный Chrome через playwright-core из mcts-viz.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('../../source/mcts-viz/node_modules/playwright-core');

const OUT = path.join(__dirname, '..', 'Диплом', 'Рисунки');
const SCALE = 2;                      // плотность растра под печать
const FONT = 'Times New Roman, serif';
const ROW = 34;                       // высота яруса в схемах полос
const GAP = 2;                        // зазор между соседними прямоугольниками

// Штриховка скрытой массы и косая штриховка резерва различаются наклоном:
// по модели это разные по смыслу участки полосы.
const DEFS = `<defs>
  <pattern id="hidden" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <line x1="0" y1="0" x2="0" y2="6" stroke="#000" stroke-width="0.9"/>
  </pattern>
  <pattern id="reserve" width="5" height="5" patternUnits="userSpaceOnUse">
    <line x1="0" y1="0" x2="0" y2="5" stroke="#000" stroke-width="0.9"/>
  </pattern>
  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
    <path d="M0,0 L10,5 L0,10 z" fill="#000"/>
  </marker>
</defs>`;

/** Подстрочный индекс внутри подписи. */
const low = (index) => `<tspan baseline-shift="sub" font-size="8.5">${index}</tspan>`;

const text = (x, y, string, { size = 12, anchor = 'middle', style = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" text-anchor="${anchor}" fill="#000" ${style}>${string}</text>`;

const rect = (x, y, w, h, { fill = '#fff', dash = '', width = 1.1 } = {}) =>
  `<rect x="${x}" y="${y}" width="${Math.max(w, 0.6)}" height="${h}" fill="${fill}" stroke="#000"` +
  ` stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

const line = (x1, y1, x2, y2, { dash = '', arrow = false, width = 1 } = {}) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${width}"` +
  `${dash ? ` stroke-dasharray="${dash}"` : ''}${arrow ? ' marker-end="url(#arrow)"' : ''}/>`;

/** Серый тон по модели относительного декремента: t = 1 + α·lg(важность). */
function tone(importance) {
  const t = Math.min(1, Math.max(0, 1 + 0.2 * Math.log10(importance)));
  const level = Math.round(255 - t * 215);
  return `rgb(${level},${level},${level})`;
}

/** Ряд прямоугольников: доли слева направо в пределах отрезка [left, left+span]. */
function band(left, top, span, shares, { labels = [], fills = [], last = null } = {}) {
  let x = left;
  const out = [];
  shares.forEach((share, i) => {
    const w = span * share;
    const isLast = last && i === shares.length - 1;
    out.push(rect(x, top, w - GAP, ROW, { fill: isLast ? last : (fills[i] || '#fff') }));
    if (labels[i] && w > 26) out.push(text(x + w / 2 - GAP / 2, top + ROW / 2 + 4, labels[i]));
    x += w;
  });
  return out.join('\n');
}

// ── Рисунок 2.1. Интервальные координаты и резерв ───────────────────────────
const FIG_INTERVALS = (() => {
  const L = 40;
  const W = 540;
  const kids = [0.45, 0.29, 0.14, 0.12];          // последняя доля — резерв
  const grand = [0.5, 0.3, 0.2];
  const c1 = W * kids[0];
  const row1 = 34 + ROW + 14;
  const row2 = 34 + 2 * (ROW + 14);
  const reserveMid = L + W * (1 - kids[3] / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="215">${DEFS}
  ${text(L, 26, 'x₀ = 0', { anchor: 'start', size: 11 })}
  ${text(L + W, 26, 'x₁ = 1', { anchor: 'end', size: 11 })}
  ${rect(L, 34, W, ROW)}
  ${text(L + W / 2, 34 + ROW / 2 + 4, 'предок p,  w(p) = x₁ − x₀')}

  ${band(L, row1, W, kids, { labels: ['c₁', 'c₂', 'c₃', ''], last: 'url(#reserve)' })}
  ${text(L + W + 6, row1 + ROW / 2 + 4, 'ярус 1', { anchor: 'start', size: 11 })}

  ${band(L, row2, c1, grand, { labels: ['c₁₁', 'c₁₂', 'c₁₃'] })}
  ${text(L + W + 6, row2 + ROW / 2 + 4, 'ярус 2', { anchor: 'start', size: 11 })}

  ${line(L, row1 + ROW, L, row2, { dash: '3 3' })}
  ${line(L + c1 - GAP, row1 + ROW, L + c1 - GAP, row2, { dash: '3 3' })}

  ${line(reserveMid, row2 + ROW + 6, reserveMid, row1 + ROW + 2, { arrow: true, width: 0.9 })}
  ${text(reserveMid, row2 + ROW + 20, 'резерв', { size: 11.5 })}

  ${text(L + W / 2, 208, `w(c${low(1)}) + w(c${low(2)}) + w(c${low(3)}) + w${low('рез')}(p) = w(p)`, { size: 12.5 })}
</svg>`;
})();

// ── Рисунок 2.2. Семантическое масштабирование ──────────────────────────────
const FIG_ZOOM = (() => {
  const W = 258;
  const H = 26;                       // высота яруса в этой схеме
  const STEP = H + 7;
  const top = (depth) => 40 + depth * STEP;
  const HIDDEN = { fill: 'url(#hidden)' };

  /** Прямоугольник, заданный долями [from, to] полосы панели. */
  const cell = (left, depth, from, to, label, options = {}) => {
    const x = left + W * from;
    const w = W * (to - from) - GAP;
    return rect(x, top(depth), w, H, options)
      + (label && w > 24 ? text(x + w / 2, top(depth) + H / 2 + 4, label, { size: 11 }) : '');
  };

  // Обзор: различимы доминирующие ветви, остальное свёрнуто, и штриховка
  // тянется на глубину скрытого поддерева — силуэт виден без приближения.
  const overview = (left) => [
    cell(left, 0, 0, 1, 'корень'),
    cell(left, 1, 0, 0.46, `c${low(1)}`),
    cell(left, 1, 0.46, 0.73, `c${low(2)}`),
    cell(left, 1, 0.73, 1, '', HIDDEN),
    cell(left, 2, 0, 0.26, ''),
    cell(left, 2, 0.26, 0.73, '', HIDDEN),
    cell(left, 2, 0.73, 1, '', HIDDEN),
    cell(left, 3, 0.26, 0.73, '', HIDDEN),
    cell(left, 3, 0.73, 1, '', HIDDEN),
    line(left, top(4) + 4, left + W * 0.46 - GAP, top(4) + 4, { width: 1.3 }),
    line(left, top(4), left, top(4) + 8),
    line(left + W * 0.46 - GAP, top(4), left + W * 0.46 - GAP, top(4) + 8),
    text(left + W * 0.23, top(4) + 22, 'домен D', { size: 11 }),
  ].join('\n');

  // Приближение: домен сузился до интервала ветви, её потомки проявились.
  const detail = (left) => [
    cell(left, 0, 0, 1, 'корень'),
    cell(left, 1, 0, 1, `c${low(1)}`),
    cell(left, 2, 0, 0.52, `c${low(11)}`),
    cell(left, 2, 0.52, 0.83, `c${low(12)}`),
    cell(left, 2, 0.83, 1, ''),
    cell(left, 3, 0, 0.23, ''),
    cell(left, 3, 0.23, 0.40, ''),
    cell(left, 3, 0.40, 0.52, ''),
    cell(left, 3, 0.52, 0.83, '', HIDDEN),
  ].join('\n');

  const right = 640 - 20 - W;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="212">${DEFS}
  ${text(20 + W / 2, 24, 'а) обзорный масштаб', { size: 12.5 })}
  ${text(right + W / 2, 24, 'б) приближение к ветви c' + low(1), { size: 12.5 })}
  ${overview(20)}
  ${detail(right)}
  ${line(20 + W + 10, top(2), right - 10, top(2), { arrow: true, width: 1.2 })}
  ${text((20 + W + right) / 2, top(2) - 8, 'зум', { size: 11 })}
</svg>`;
})();

// ── Рисунок 2.3. Относительный декремент яркости ────────────────────────────
const FIG_TONE = (() => {
  const L = 40;
  const W = 440;
  const H = 30;
  const top = (depth) => 26 + depth * (H + 8);

  /** Прямоугольник с тоном по важности; светлый тон требует тёмной подписи. */
  const cell = (depth, from, to, importance, label) => {
    const x = L + W * from;
    const w = W * (to - from) - GAP;
    const fill = tone(importance);
    const light = Number(fill.match(/\d+/)[0]) > 120;
    return rect(x, top(depth), w, H, { fill })
      + (w > 34 ? text(x + w / 2, top(depth) + H / 2 + 4, label,
        { size: 11, style: light ? '' : 'fill:#fff' }) : '');
  };

  // Скобка справа отмечает ярусы слабой ветви целиком, не пересекая полос.
  const brace = (fromDepth, toDepth) => {
    const x = L + W + 10;
    const y0 = top(fromDepth);
    const y1 = top(toDepth) + H;
    return [line(x, y0, x, y1, { width: 1.1 }),
      line(x - 5, y0, x, y0), line(x - 5, y1, x, y1)].join('\n');
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="205">${DEFS}
  ${cell(0, 0, 1, 1, 'корень,  I = 1')}
  ${cell(1, 0, 0.60, 0.90, 'I = 0,90')}
  ${cell(1, 0.60, 0.85, 0.08, 'I = 0,08')}
  ${cell(1, 0.85, 1, 0.02, 'I = 0,02')}
  ${cell(2, 0, 0.37, 0.81, 'I = 0,81')}
  ${cell(2, 0.37, 0.60, 0.07, 'I = 0,07')}
  ${cell(2, 0.85, 1, 0.004, '')}
  ${cell(3, 0, 0.27, 0.73, 'I = 0,73')}
  ${cell(3, 0.85, 1, 0.0005, '')}
  ${brace(1, 3)}
  ${text(L + W + 20, top(2) + 2, 'слабая ветвь гаснет', { anchor: 'start', size: 10.5 })}
  ${text(L + W + 20, top(2) + 18, 'целиком, до фона', { anchor: 'start', size: 10.5 })}
  ${text(L, top(4) + 12, 'слева — цепочка локальных лидеров: тон предка сохраняется', { anchor: 'start', size: 11.5 })}
</svg>`;
})();

// ── Рисунок 2.4. Гистерезис видимости ───────────────────────────────────────
const FIG_HYSTERESIS = (() => {
  const x0 = 70;
  const lowX = 220;
  const highX = 420;
  const axisY = 190;
  const hiddenY = 150;
  const visibleY = 60;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="230">${DEFS}
  ${line(x0, axisY, 560, axisY, { arrow: true, width: 1.2 })}
  ${text(556, axisY + 18, 'экранная ширина w(v)·ρ', { anchor: 'end', size: 11.5 })}
  ${line(x0, axisY, x0, 40, { arrow: true, width: 1.2 })}
  ${text(x0 - 8, visibleY + 4, 'видим', { anchor: 'end', size: 11.5 })}
  ${text(x0 - 8, hiddenY + 4, 'скрыт', { anchor: 'end', size: 11.5 })}

  ${line(lowX, axisY, lowX, 50, { dash: '3 3' })}
  ${line(highX, axisY, highX, 50, { dash: '3 3' })}
  ${text(lowX, 42, `s${low('min')} / h`, { size: 11.5 })}
  ${text(highX, 42, `s${low('min')} · h`, { size: 11.5 })}

  ${line(x0 + 10, hiddenY, highX, hiddenY, { width: 1.6 })}
  ${line(highX, hiddenY, highX, visibleY, { width: 1.6, arrow: true })}
  ${line(highX, visibleY, 540, visibleY, { width: 1.6 })}
  ${line(540, visibleY, lowX, visibleY, { width: 1.6 })}
  ${line(lowX, visibleY, lowX, hiddenY, { width: 1.6, arrow: true })}
  ${text(highX + 48, visibleY - 10, 'появление', { size: 11.5 })}
  ${text(lowX - 46, hiddenY - 10, 'скрытие', { size: 11.5 })}

  ${rect(lowX, visibleY + 14, highX - lowX, hiddenY - visibleY - 28, { fill: '#f0f0f0', dash: '4 3', width: 0.9 })}
  ${text((lowX + highX) / 2, (visibleY + hiddenY) / 2 + 4, 'зона нечувствительности', { size: 11.5 })}
</svg>`;
})();

// ── Рисунок 2.5. Ретроспективная компоновка ─────────────────────────────────
const FIG_RETRO = (() => {
  const W = 170;
  const kids = [0.42, 0.26, 0.18, 0.14];
  const frame = (left, title, filled, imps) => {
    const top = 36;
    const out = [
      text(left + W / 2, 24, title, { size: 12 }),
      rect(left, top, W, ROW - 6, { fill: tone(1) }),
    ];
    let x = left;
    kids.forEach((share, i) => {
      const w = W * share - GAP;
      const present = i < filled;
      out.push(rect(x, top + ROW, w, ROW - 6, present
        ? { fill: tone(imps[i]) }
        : { fill: '#fff', dash: '3 3', width: 0.9 }));
      x += W * share;
    });
    return out.join('\n');
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="150">${DEFS}
  ${frame(25, 'итерация 100', 2, [0.30, 0.10])}
  ${frame(235, 'итерация 1000', 3, [0.48, 0.22, 0.06])}
  ${frame(445, 'итерация 10000', 4, [0.62, 0.21, 0.11, 0.04])}
  ${line(205, 70, 228, 70, { arrow: true })}
  ${line(415, 70, 438, 70, { arrow: true })}
  ${text(320, 140, 'геометрия неподвижна, изменяются заполнение и тон', { size: 12 })}
</svg>`;
})();

// ── Рисунок 2.6. Декомпозиция задачи ────────────────────────────────────────
// Задачи Р и У решаются независимо и обе питают задачу Г, поэтому схема не
// является одной цепочкой: линейный ряд приписал бы задаче У чужой вход.
const FIG_TASKS = (() => {
  const BOX_H = 46;
  const MID = 112;                    // ось основного ряда задач
  const box = (x, y, w, key, name) => [
    rect(x, y, w, BOX_H),
    text(x + w / 2, y + 19, `задача ${key}`, { size: 12 }),
    text(x + w / 2, y + 35, name, { size: 11 }),
  ].join('\n');

  const elbow = (x1, y1, x2, y2, label) => [
    line(x1, y1, (x1 + x2) / 2, y1),
    line((x1 + x2) / 2, y1, (x1 + x2) / 2, y2),
    line((x1 + x2) / 2, y2, x2, y2, { arrow: true }),
    text((x1 + x2) / 2, y1 - 6, label, { size: 10.5 }),
  ].join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="215">${DEFS}
  ${box(18, 52, 134, 'Р', 'реконструкция')}
  ${box(18, 126, 134, 'У', 'опорное состояние')}
  ${box(196, MID - BOX_H / 2, 112, 'Г', 'геометрия')}
  ${box(334, MID - BOX_H / 2, 104, 'О', 'отбор')}
  ${box(464, MID - BOX_H / 2, 112, 'С', 'свёртка')}

  ${elbow(152, 75, 196, MID - 10, `T${low('t')}`)}
  ${elbow(152, 149, 196, MID + 10, 'T*')}
  ${line(308, MID, 334, MID, { arrow: true })}
  ${text(321, MID - 6, `G${low('t')}`, { size: 10.5 })}
  ${line(438, MID, 464, MID, { arrow: true })}
  ${text(451, MID - 6, 'R', { size: 10.5 })}
  ${line(576, MID, 618, MID, { arrow: true })}
  ${text(597, MID - 6, '(R, H)', { size: 10.5 })}

  ${text(85, 28, 'журнал σ, момент t', { size: 11 })}
  ${line(85, 34, 85, 50, { arrow: true, dash: '3 3' })}
  ${text(85, 202, 'журнал σ, границы ходов', { size: 11 })}
  ${line(85, 190, 85, 174, { arrow: true, dash: '3 3' })}
  ${text(386, 28, 'камера (D, W), бюджет B', { size: 11 })}
  ${line(386, 34, 386, MID - BOX_H / 2 - 2, { arrow: true, dash: '3 3' })}
</svg>`;
})();

// ── Отрисовка ───────────────────────────────────────────────────────────────
const SHEETS = [
  [FIG_INTERVALS, 'fig-2-1-intervals.png', 640, 215],
  [FIG_ZOOM, 'fig-2-2-zoom.png', 640, 212],
  [FIG_TONE, 'fig-2-3-tone.png', 640, 205],
  [FIG_HYSTERESIS, 'fig-2-4-hysteresis.png', 600, 230],
  [FIG_RETRO, 'fig-2-5-retro.png', 640, 150],
  [FIG_TASKS, 'fig-2-6-tasks.png', 640, 215],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ deviceScaleFactor: SCALE });

  console.log('рисунки раздела 2:');
  for (const [svg, file, width, height] of SHEETS) {
    await page.setViewportSize({ width, height });
    await page.setContent(`<body style="margin:0;background:#fff">${svg}</body>`, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(OUT, file), clip: { x: 0, y: 0, width, height } });
    console.log('  ', file);
  }

  await browser.close();
})();
