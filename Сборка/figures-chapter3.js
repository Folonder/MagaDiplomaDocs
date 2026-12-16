/**
 * Рисунки раздела 3: диаграммы UML и снимки экрана (методичка запрещает цвет,
 * поэтому снимки переводятся в оттенки серого).
 *
 * Запуск:  node "Сборка/figures-chapter3.js"
 * Результат: Диплом/Рисунки/fig-3-*.png
 *
 * Отрисовка — системный Chrome через playwright-core из mcts-viz.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('../../source/mcts-viz/node_modules/playwright-core');

const OUT = path.join(__dirname, '..', 'Диплом', 'Рисунки');
const SHOTS = path.join(__dirname, '..', '..', 'source', 'images', 'figures');
const SCALE = 2;                      // плотность растра под печать
const FONT = 'Times New Roman, serif';

const DEFS = `<defs>
  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
    <path d="M0,0 L10,5 L0,10 z" fill="#000"/>
  </marker>
  <marker id="open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto">
    <path d="M0,0 L10,5 L0,10" fill="none" stroke="#000" stroke-width="1.2"/>
  </marker>
  <marker id="diamond" viewBox="0 0 12 10" refX="11" refY="5" markerWidth="10" markerHeight="9" orient="auto">
    <path d="M0,5 L6,1 L12,5 L6,9 z" fill="#000"/>
  </marker>
</defs>`;

const text = (x, y, string, { size = 12, anchor = 'middle', style = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" text-anchor="${anchor}" fill="#000" ${style}>${string}</text>`;

const rect = (x, y, w, h, { dash = '', width = 1.1 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#000"` +
  ` stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

const line = (x1, y1, x2, y2, { dash = '', marker = '', width = 1 } = {}) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${width}"` +
  `${dash ? ` stroke-dasharray="${dash}"` : ''}${marker ? ` marker-end="url(#${marker})"` : ''}/>`;

const ellipse = (cx, cy, rx, ry) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" stroke="#000" stroke-width="1.1"/>`;

/** Подпись в две строки по центру фигуры. */
function caption(cx, cy, lines, size = 11.5) {
  const start = cy - ((lines.length - 1) * (size + 2)) / 2 + size / 3;
  return lines.map((s, i) => text(cx, start + i * (size + 2), s, { size })).join('\n');
}

/** Фигурка действующего лица UML. */
function actor(x, y, lines) {
  return `
  <circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="#000" stroke-width="1.2"/>
  ${line(x, y + 7, x, y + 28, { width: 1.2 })}
  ${line(x - 12, y + 15, x + 12, y + 15, { width: 1.2 })}
  ${line(x, y + 28, x - 10, y + 44, { width: 1.2 })}
  ${line(x, y + 28, x + 10, y + 44, { width: 1.2 })}
  ${caption(x, y + 60, lines)}`;
}

// ── Рисунок 3.1. Диаграмма вариантов использования ──────────────────────────
const FIG_USECASE = (() => {
  const BX = 118, BY = 14, BW = 404, BH = 282;
  const RX = 85, RY = 22;
  const cxL = BX + 14 + RX, cxR = BX + BW - 14 - RX;
  const yOf = (row) => BY + 48 + row * 62;
  const left = ['Запустить матч', 'Наблюдать за поиском', 'Открыть запись', 'Сравнить прогоны'];
  const right = ['Рассматривать дерево', 'Воспроизводить рост', 'Разобрать итерацию'];

  const ovals = [
    ...left.map((s, i) => ellipse(cxL, yOf(i), RX, RY) + '\n' + caption(cxL, yOf(i), [s], 11)),
    ...right.map((s, i) => ellipse(cxR, yOf(i), RX, RY) + '\n' + caption(cxR, yOf(i), [s], 11)),
  ].join('\n');

  /** Отношение между овалами: пунктир с незакрашенной стрелкой и стереотипом. */
  const rel = (x1, y1, x2, y2, label, lx, ly) =>
    line(x1, y1, x2, y2, { dash: '5 4', marker: 'open' }) + '\n' +
    text(lx, ly, label, { size: 9.5 });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="312" viewBox="0 0 640 312">
  ${DEFS}
  <rect x="0" y="0" width="640" height="312" fill="#fff"/>
  ${rect(BX, BY, BW, BH)}
  ${text(BX + BW / 2, BY + 22, 'Модуль визуализации поиска', { size: 12 })}
  ${ovals}
  ${rel(cxL + RX - 4, yOf(1) - 8, cxR - RX + 4, yOf(0) + 10, '«include»', (cxL + cxR) / 2, yOf(0) + 34)}
  ${rel(cxL + RX - 4, yOf(2), cxR - RX + 4, yOf(1) + 12, '«include»', (cxL + cxR) / 2 + 10, yOf(2) - 20)}
  ${rel(cxR, yOf(1) - RY - 2, cxR, yOf(0) + RY + 2, '«include»', cxR + 46, yOf(0) + 42)}
  ${rel(cxR, yOf(2) - RY - 2, cxR, yOf(1) + RY + 2, '«extend»', cxR + 44, yOf(1) + 42)}
  ${left.map((_, i) => line(62, 160, cxL - RX + 4, yOf(i))).join('\n')}
  ${actor(46, 136, ['Исследователь'])}
  ${line(BX + BW + 2, yOf(0), 556, 150)}
  ${line(BX + BW + 2, yOf(1), 556, 158)}
  ${actor(572, 136, ['Среда', 'GGP Base Package'])}
</svg>`;
})();

// ── Рисунок 3.2. Компонентная структура ─────────────────────────────────────
const FIG_COMPONENTS = (() => {
  const W = 148, H = 56;
  const box = (x, y, lines, stereo) => `
  ${rect(x, y, W, H)}
  ${rect(x + W - 21, y + 8, 15, 5, { width: 0.9 })}
  ${rect(x + W - 21, y + 18, 15, 5, { width: 0.9 })}
  ${text(x + W / 2 - 12, y + 17, stereo, { size: 9.5 })}
  ${caption(x + W / 2, y + 38, lines, 11.5)}`;

  const store = (x, y, lines) => `
  ${rect(x, y, W, 42, { dash: '4 3' })}
  ${caption(x + W / 2, y + 21, lines, 11.5)}`;

  const cL = 22, cM = 246, cR = 470;
  const rA = 18, rB = 116, rC = 212;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="294" viewBox="0 0 640 294">
  ${DEFS}
  <rect x="0" y="0" width="640" height="294" fill="#fff"/>
  ${box(cL, rA, ['Среда поиска'], '«Java»')}
  ${store(cM, rA + 7, ['Журналы матчей', '(общий том)'])}
  ${box(cR, rA, ['Клиент'], '«браузер»')}
  ${store(cM, rB, ['Поток событий', '(Redis)'])}
  ${box(cL, rC, ['Служба запуска', 'матчей'], '«Java»')}
  ${box(cR, rC, ['Сервер', 'визуализации'], '«C#»')}

  ${line(cL + W + 2, rA + 28, cM - 4, rA + 28, { marker: 'arrow' })}
  ${text(cL + W + 42, rA + 21, 'пишет', { size: 10 })}
  ${line(cL + W + 2, rA + 44, cM - 4, rB + 16, { marker: 'arrow' })}
  ${text(cL + W + 56, rA + 76, 'дублирует', { size: 10 })}
  ${line(cM + W + 4, rA + 32, cR - 4, rC + 14, { marker: 'arrow' })}
  ${text(cM + W + 52, rA + 52, 'читает', { size: 10 })}
  ${line(cM + W + 4, rB + 24, cR - 4, rC + 30, { marker: 'arrow' })}
  ${text(cM + W + 48, rB + 50, 'подписка', { size: 10 })}
  ${line(cR + W / 2, rA + H + 2, cR + W / 2, rC - 4, { marker: 'arrow', dash: '5 4' })}
  ${text(cR + W / 2 + 54, rB + 24, 'HTTP, SSE', { size: 10 })}
  ${line(cR - 4, rC + 44, cL + W + 4, rC + 44, { marker: 'arrow', dash: '5 4' })}
  ${text((cL + cR + W) / 2 + 4, rC + 38, 'запуск матча', { size: 10 })}
  ${line(cL + W / 2, rC - 4, cL + W / 2, rA + H + 2, { marker: 'arrow' })}
  ${text(cL + W / 2 + 56, rB + 24, 'поднимает', { size: 10 })}
</svg>`;
})();

// ── Рисунок 3.3. Диаграмма классов серверной части ──────────────────────────
const FIG_CLASSES = (() => {
  const W = 144, HEAD = 20;
  const cls = (x, y, name, members = []) => {
    const h = HEAD + (members.length ? members.length * 15 + 9 : 0);
    const rows = members.map((m, i) =>
      text(x + 7, y + HEAD + 16 + i * 15, m, { size: 10.5, anchor: 'start' })).join('\n');
    return `
  ${rect(x, y, W, h)}
  ${text(x + W / 2, y + 14, name, { size: 12 })}
  ${members.length ? line(x, y + HEAD, x + W, y + HEAD) : ''}
  ${rows}`;
  };
  const c = [14, 174, 334, 494];
  const y1 = 14, y2 = 86, y3 = 204;
  const mid = (i) => c[i] + W / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="652" height="306" viewBox="0 0 652 306">
  ${DEFS}
  <rect x="0" y="0" width="652" height="306" fill="#fff"/>
  ${cls(c[0], y1, 'SessionsController')}
  ${cls(c[3], y1, 'TreesController')}

  ${cls(c[0], y2, 'SessionService', ['+ ListSessions()', '+ LoadSnapshot()'])}
  ${cls(c[1], y2, 'GrowthLogService', ['+ LoadIteration()', '+ GetPhases()', '+ GetConvergence()'])}
  ${cls(c[2], y2, 'LiveGrowthService', ['+ Subscribe()', '+ ListLiveSessions()'])}
  ${cls(c[3], y2, 'TreeService', ['+ GetRenderSet()', '+ GetNode()', '+ Search()'])}

  ${cls(c[0], y3, 'TreeParser', ['+ Parse()'])}
  ${cls(c[1], y3, 'TreeReplayer', ['+ Apply()', '+ Snapshot()'])}
  ${cls(c[2], y3, 'TreePostProcessor', ['+ AssignIntervals()', '+ BuildStore()'])}
  ${cls(c[3], y3, 'TreeStore', ['- nodes: TreeNode[*]', '- rootId', '- dominantPath'])}

  ${line(mid(0), y1 + 20, mid(0), y2 - 4, { marker: 'open', dash: '5 4' })}
  ${line(c[0] + W - 14, y1 + 20, mid(1), y2 - 4, { marker: 'open', dash: '5 4' })}
  ${line(c[0] + W - 4, y1 + 20, mid(2) - 20, y2 - 4, { marker: 'open', dash: '5 4' })}
  ${line(mid(3), y1 + 20, mid(3), y2 - 4, { marker: 'open', dash: '5 4' })}

  ${line(mid(0), y2 + 48, mid(0), y3 - 4, { marker: 'open', dash: '5 4' })}
  ${line(mid(1), y2 + 62, mid(1), y3 - 4, { marker: 'open', dash: '5 4' })}
  ${line(mid(2), y2 + 48, mid(1) + 30, y3 - 4, { marker: 'open', dash: '5 4' })}
  ${line(mid(3), y3 - 4, mid(3), y2 + 62, { marker: 'diamond', width: 1 })}

  ${line(c[1] + W + 2, y3 + 20, c[2] - 4, y3 + 20, { marker: 'arrow' })}
  ${line(c[2] + W + 2, y3 + 44, c[3] - 4, y3 + 44, { marker: 'arrow' })}
  <path d="M ${mid(0)} ${y3 + 42} L ${mid(0)} ${y3 + 66} L ${mid(2)} ${y3 + 66} L ${mid(2)} ${y3 + 50}"
        fill="none" stroke="#000" stroke-width="1" marker-end="url(#arrow)"/>
</svg>`;
})();

// ── Отрисовка ───────────────────────────────────────────────────────────────
const SHEETS = [
  [FIG_USECASE, 'fig-3-1-usecase.png', 640, 312],
  [FIG_COMPONENTS, 'fig-3-2-components.png', 640, 294],
  [FIG_CLASSES, 'fig-3-3-classes.png', 652, 306],
];

// Снимки экрана обесцвечиваются: методичка запрещает цвет в работе. Тёмная
// хрома интерфейса при этом сливается в пятно, в котором белые подписи
// заплывают, поэтому тени поднимаются до уровня, читаемого в печати.
const SHADOW_FLOOR = 70;          // куда поднимается чистый чёрный
const SHADOW_KNEE = 128;          // выше этого уровня тон не меняется

/** Обесцвечивание и подъём теней прямо по пикселям — предсказуемо и в sRGB. */
function convertInPage({ width, height, floor, knee }) {
  const image = document.querySelector('img');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, width, height);
  const frame = context.getImageData(0, 0, width, height);
  const pixels = frame.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const grey = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    const lifted = grey < knee ? floor + grey * (knee - floor) / knee : grey;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.round(lifted);
  }
  context.putImageData(frame, 0, 0);
  canvas.style.display = 'block';
  image.replaceWith(canvas);
}

const GRAYSCALE = [
  ['fig-02-overview.png', 'fig-3-4-viewer.png'],
  ['fig-09-iteration-inspector.png', 'fig-3-5-inspector.png'],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ deviceScaleFactor: SCALE });

  console.log('рисунки раздела 3:');
  for (const [svg, file, width, height] of SHEETS) {
    await page.setViewportSize({ width, height });
    await page.setContent(`<body style="margin:0;background:#fff">${svg}</body>`, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(OUT, file), clip: { x: 0, y: 0, width, height } });
    console.log('  ', file);
  }

  const shot = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [source, file] of GRAYSCALE) {
    const data = fs.readFileSync(path.join(SHOTS, source)).toString('base64');
    await shot.setViewportSize({ width: 1600, height: 900 });
    await shot.setContent(
      `<body style="margin:0"><img src="data:image/png;base64,${data}"` +
      ` style="display:block;width:1600px;height:900px"></body>`, { waitUntil: 'load' });
    await shot.evaluate(convertInPage,
      { width: 1600, height: 900, floor: SHADOW_FLOOR, knee: SHADOW_KNEE });
    await shot.screenshot({ path: path.join(OUT, file), clip: { x: 0, y: 0, width: 1600, height: 900 } });
    console.log('  ', file);
  }

  await browser.close();
})();
