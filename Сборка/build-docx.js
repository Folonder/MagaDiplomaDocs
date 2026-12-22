/**
 * Сборка раздела ПЗ из markdown в .docx по оформлению кафедры ПОАС ВолгГТУ.
 *
 * Запуск:  npm install docx  (один раз, в любой папке с package.json)
 *          node "Сборка/build-docx.js" <раздел.md> [раздел.md …] <результат.docx>
 * Несколько входных файлов собираются в один документ со сквозной
 * нумерацией страниц; каждый следующий раздел начинается с новой страницы.
 *
 * Поля 3/1,5/2/2 см, Times New Roman 14, интервал 1,5, абзац 1,25 см,
 * по ширине, только чёрный. Заголовки с абзацного отступа, по левому краю,
 * номер входит в текст заголовка. Разделы с новой страницы не начинаются.
 * Номер страницы внизу по центру. Широкая таблица выносится на альбомную
 * страницу отдельным разделом Word.
 */
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, Tab,
  ImageRun,
  AlignmentType, WidthType, TabStopType, PageOrientation, PageNumber,
  Footer, Header, HeadingLevel, BorderStyle, TableLayoutType, TableOfContents,
  Math: OfficeMath, MathRun, MathFraction, MathRadical, MathSubScript, MathSuperScript, MathSubSuperScript, MathSum,
} = require('docx');

// ── Параметры страницы и текста (DXA) ────────────────────────────────────────
const PAGE = { width: 11906, height: 16838 };
const MARGIN = { top: 1134, bottom: 1134, left: 1701, right: 850, header: 567, footer: 567 };
const TEXT_WIDTH = PAGE.width - MARGIN.left - MARGIN.right;            // 9355
const TEXT_WIDTH_LAND = PAGE.height - MARGIN.left - MARGIN.right;      // 14287
const FONT = 'Times New Roman';
const SIZE = 28;          // полуразмеры = 14 пт
// ГОСТ 7.32-2017, п. 6.6.7: в таблице допускается кегль меньше, чем в тексте.
// Методичка кафедры о кегле таблиц молчит, а при 14 пт широкие таблицы
// выходят за поле набора.
const SIZE_TABLE = 24;    // 12 пт
const LINE = 360;         // полуторный интервал
const FIRST_LINE = 709;   // абзацный отступ 1,25 см
// Высота одного «интервала» — пустой строки основного стиля: 14 пт при
// полуторном междустрочии. Вокруг заголовков интервалы задаются отступами
// самого заголовка: пустые абзацы Word поглощает на границе страницы, и
// keepNext на них не держит — заголовок отрывается от своего текста.
const GAP = 480;
const WIDE_TABLE = 'Таблица 1.5';   // не помещается на книжную страницу

// Готовые рисунки: номер -> файл и ширина на странице в пикселях при 96 dpi
// (16 см поля набора = 605 px). Высота считается по пропорциям исходника.
const FIGURES = {
  '1.1': { file: 'fig-1-1-phases.png',   width: 530, source: [640, 232] },
  '1.2': { file: 'fig-1-2-existing.png', width: 530, source: [960, 490] },
  '1.3': { file: 'fig-1-3-layouts.png',  width: 530, source: [640, 200] },
  '2.1': { file: 'fig-2-1-intervals.png',  width: 530, source: [640, 215] },
  '3.1': { file: 'fig-3-1-usecase.png',    width: 560, source: [640, 312] },
  '3.2': { file: 'fig-3-2-components.png', width: 580, source: [640, 294] },
  '3.3': { file: 'fig-3-3-classes.png',    width: 600, source: [652, 306] },
  '3.4': { file: 'fig-3-4-viewer.png',     width: 530, source: [1600, 900] },
  '3.5': { file: 'fig-3-5-inspector.png',  width: 530, source: [1600, 900] },
  '2.2': { file: 'fig-2-2-zoom.png',       width: 530, source: [640, 212] },
  '2.3': { file: 'fig-2-3-tone.png',       width: 530, source: [640, 205] },
  '2.4': { file: 'fig-2-4-hysteresis.png', width: 460, source: [600, 230] },
  '2.5': { file: 'fig-2-5-retro.png',      width: 530, source: [640, 150] },
  '2.6': { file: 'fig-2-6-tasks.png',      width: 530, source: [640, 215] },
};
const FIGURE_DIR = path.join(__dirname, '..', 'Диплом', 'Рисунки');

const SOURCES = process.argv.slice(2, -1);
const TARGET = process.argv[process.argv.length - 1];

// ── Разбор markdown в блоки ──────────────────────────────────────────────────
function parse(markdown) {
  const lines = markdown.split('\n');
  const blocks = [];
  let i = 0;
  // В списке литературы номер источника пишется с точкой, а не как «1)»:
  // это нумерация записей, а не перечисление внутри текста
  let bibliography = false;

  while (i < lines.length) {
    const line = lines[i];
    const text = line.trim();

    if (!text) { i += 1; continue; }

    // Горизонтальный разделитель markdown в записке не изображается
    if (/^-{3,}$/.test(text)) { i += 1; continue; }

    if (/^#{1,3} Список использованных источников/.test(text)) bibliography = true;

    // Оглавление — поле Word: номера страниц проставляет сам Word при обновлении
    if (text === '[Оглавление]') { blocks.push({ kind: 'toc' }); i += 1; continue; }

    // Слово «Содержание» стоит над оглавлением и в него самого себя не включает
    if (text === '# Содержание') { blocks.push({ kind: 'title', text: text.slice(2) }); i += 1; continue; }

    if (text.startsWith('### ')) { blocks.push({ kind: 'h3', text: text.slice(4) }); i += 1; continue; }
    if (text.startsWith('## '))  { blocks.push({ kind: 'h2', text: text.slice(3) }); i += 1; continue; }
    if (text.startsWith('# '))   { blocks.push({ kind: 'h1', text: text.slice(2) }); i += 1; continue; }

    if (/^Таблица\s/.test(text)) { blocks.push({ kind: 'tableCaption', text: dashInCaption(text) }); i += 1; continue; }

    if (text.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().slice(1, -1).split('|').map(c => c.trim());
        if (!cells.every(c => /^:?-{2,}:?$/.test(c))) rows.push(cells);   // строка-разделитель
        i += 1;
      }
      blocks.push({ kind: 'table', rows });
      continue;
    }

    if (text.startsWith('[Рисунок')) {
      const whole = text.replace(/^\[/, '').replace(/\]$/, '');
      const [caption, content] = splitFigure(whole);
      blocks.push({ kind: 'figure', caption: dashInCaption(caption), content });
      i += 1;
      continue;
    }

    if (/\(\d+\.\d+\)\s*$/.test(text) && !/^\d+\.\s/.test(text)) {
      const number = text.match(/\((\d+\.\d+)\)\s*$/)[0];
      blocks.push({ kind: 'formula', text: text.slice(0, text.length - number.length).trim(), number });
      i += 1;
      continue;
    }

    if (/^\d+\.\s/.test(text)) {
      blocks.push({ kind: 'item', text: bibliography ? text : text.replace(/^(\d+)\.\s/, '$1) ') });
      i += 1;
      continue;
    }

    if (text.startsWith('- ')) { blocks.push({ kind: 'bullet', text: text.slice(2) }); i += 1; continue; }

    blocks.push({ kind: 'para', text });
    i += 1;
  }
  return blocks;
}

function splitFigure(whole) {
  const at = whole.indexOf('Содержание:');
  if (at < 0) return [whole.trim(), ''];
  return [whole.slice(0, at).trim().replace(/\.$/, ''), whole.slice(at + 'Содержание:'.length).trim()];
}

/** В подписях методичка требует дефис, а не тире. */
function dashInCaption(text) {
  return text.replace(/^(Таблица|Рисунок)(\s[\d.]+)\s[–—-]\s/, '$1$2 - ');
}

// ── Построение абзацев ───────────────────────────────────────────────────────
const runs = (text, extra = {}) => {
  const out = [];
  for (const piece of text.split(/(\*\*[^*]+\*\*)/)) {
    if (!piece) continue;
    const bold = piece.startsWith('**');
    const body = bold ? piece.slice(2, -2) : piece.replace(/`/g, '');
    out.push(...indexedRuns(body, { bold, ...extra }));
  }
  return out;
};

/**
 * Переменные с индексами внутри абзаца: «s_{min}», «T_t», «V^+».
 * Индекс передаётся начертанием знака, а не объектом формулы: редактор формул
 * методичка требует только для вынесенных формул, но не для текста.
 */
function indexedRuns(text, extra) {
  const out = [];
  const push = (string, mark) => {
    if (!string) return;
    out.push(new TextRun({
      text: string, font: FONT, size: SIZE, color: '000000',
      subScript: mark === '_', superScript: mark === '^', ...extra,
    }));
  };

  let plain = '';
  let at = 0;
  while (at < text.length) {
    const mark = text[at];
    const next = text[at + 1];
    const braced = next === '{' && text.indexOf('}', at + 2) > 0;
    const starts = (mark === '_' || mark === '^') && plain && next && next !== ' '
      && (braced || next !== '{');
    if (!starts) { plain += mark; at += 1; continue; }

    let index;
    if (braced) {
      const close = text.indexOf('}', at + 2);
      index = text.slice(at + 2, close);
      at = close + 1;
    } else {
      index = next;
      at += 2;
    }
    push(plain, null);
    plain = '';
    push(index, mark);
  }
  push(plain, null);
  return out;
}

const empty = (keepNext = false) => new Paragraph({ keepNext, children: runs('') });

const body = (text, options = {}) => new Paragraph({
  alignment: options.alignment ?? AlignmentType.JUSTIFIED,
  indent: { firstLine: options.firstLine ?? FIRST_LINE },
  spacing: { line: LINE, before: 0, after: 0 },
  children: runs(text),
});

const heading = (text, level, before, after, newPage = false) => new Paragraph({
  heading: level,
  alignment: AlignmentType.LEFT,
  indent: { firstLine: FIRST_LINE },
  spacing: { line: LINE, before: newPage ? 0 : before, after },
  pageBreakBefore: newPage,
  keepNext: true,
  children: runs(text),
});

const caption = (text, alignment) => new Paragraph({
  alignment,
  indent: { firstLine: 0 },
  spacing: { line: LINE, before: 0, after: 0 },
  keepNext: alignment === AlignmentType.LEFT,
  children: runs(text),
});

/**
 * Формулы набираются средствами Word (объект OMML), а не строкой текста:
 * методичка требует редактор формул. Разметка каждой формулы задаётся здесь
 * по её номеру, прочие выводятся одной строкой внутри того же объекта.
 */
// Индекс строится ТОЛЬКО вместе со своим основанием: пустое основание Word
// показывает квадратиком-заполнителем, а не пропуском.
const sub = (base, index) => new MathSubScript({
  children: [new MathRun(base)],
  subScript: [new MathRun(index)],
});

function mathOf(text, number) {
  if (number === '(1.2)') {
    return [
      sub('UCT', 'j'),
      new MathRun(' = '),
      sub('X̄', 'j'),
      new MathRun(' + C'),
      new MathRadical({
        children: [new MathFraction({
          numerator: [new MathRun('ln N')],
          denominator: [sub('n', 'j')],
        })],
      }),
    ];
  }
  if (number === '(1.3)') {
    return [
      new MathRun('E(S) = '),
      new MathFraction({
        numerator: [new MathRun('1')],
        denominator: [sub('s', 'max'), new MathRun(' · 100')],
      }),
      new MathSum({
        children: [
          new MathRun('score(S, '), sub('k', 'i'), new MathRun(') · '), sub('w', 'i'),
        ],
        subScript: [new MathRun('i = 1')],
        superScript: [new MathRun('12')],
      }),
    ];
  }
  if (number === '(1.1)') {
    return [
      new MathRun('G = ⟨R, S, '), sub('s', '0'),
      new MathRun(', A, noop, terminal(·), '), sub('legal', 'i'),
      new MathRun('(·), next(·), payoff(·)⟩'),
    ];
  }
  return mathRuns(text);
}

/** Позиция парной закрывающей скобки для открывающей в позиции `open`. */
function matchingBrace(source, open) {
  let depth = 0;
  for (let at = open; at < source.length; at += 1) {
    if (source[at] === '{') depth += 1;
    if (source[at] === '}') {
      depth -= 1;
      if (depth === 0) return at;
    }
  }
  return source.length;
}

/**
 * Разбор разметки формулы: «_x» и «_{…}» — подстрочный индекс, «^x» и «^{…}» —
 * надстрочный; основанием индекса служит предшествующий знак. Индексы могут
 * быть вложенными, поэтому содержимое скобок разбирается тем же правилом.
 */
function mathRuns(source) {
  const out = [];
  let plain = '';
  let at = 0;

  while (at < source.length) {
    const mark = source[at + 1];
    if (mark !== '_' && mark !== '^') { plain += source[at]; at += 1; continue; }

    const base = source[at];
    at += 1;
    let sub = null;
    let sup = null;
    while (source[at] === '_' || source[at] === '^') {
      const kind = source[at];
      let index;
      if (source[at + 1] === '{') {
        const close = matchingBrace(source, at + 1);
        index = source.slice(at + 2, close);
        at = close + 1;
      } else {
        index = source[at + 1] || '';
        at += 2;
      }
      if (kind === '_') sub = index; else sup = index;
    }

    if (plain) { out.push(new MathRun(plain)); plain = ''; }
    out.push(script(base, sub, sup));
  }

  if (plain) out.push(new MathRun(plain));
  return out;
}

/** Знак с подстрочным и(или) надстрочным индексом. */
function script(base, sub, sup) {
  const children = [new MathRun(base)];
  if (sub !== null && sup !== null) {
    return new MathSubSuperScript({
      children, subScript: mathRuns(sub), superScript: mathRuns(sup),
    });
  }
  if (sub !== null) return new MathSubScript({ children, subScript: mathRuns(sub) });
  return new MathSuperScript({ children, superScript: mathRuns(sup) });
}

const formula = (text, number, width) => new Paragraph({
  indent: { firstLine: 0 },
  spacing: { line: LINE, before: 0, after: 0 },
  tabStops: [
    { type: TabStopType.CENTER, position: Math.round(width / 2) },
    { type: TabStopType.RIGHT, position: width },
  ],
  children: [
    new TextRun({ children: [new Tab()], font: FONT, size: SIZE }),
    new OfficeMath({ children: mathOf(text, number) }),
    new TextRun({ children: [new Tab()], font: FONT, size: SIZE }),
    ...runs(number),
  ],
});

/** Рисунок с подписью под ним по центру; при отсутствии файла — рамка. */
function figure(block) {
  const number = (block.caption.match(/Рисунок\s+([\d.]+)/) || [])[1];
  const spec = FIGURES[number];
  const file = spec && path.join(FIGURE_DIR, spec.file);
  if (!spec || !fs.existsSync(file)) return figurePlaceholder(block);

  const height = Math.round(spec.width * spec.source[1] / spec.source[0]);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      indent: { firstLine: 0 },
      spacing: { line: LINE, before: 0, after: 0 },
      keepNext: true,
      children: [new ImageRun({
        type: 'png',
        data: fs.readFileSync(file),
        transformation: { width: spec.width, height },
      })],
    }),
    caption(block.caption, AlignmentType.CENTER),
  ];
}

/** Место под ещё не нарисованный рисунок: рамка с описанием и подпись. */
const figurePlaceholder = (block) => {
  const frame = new Paragraph({
    alignment: AlignmentType.CENTER,
    indent: { firstLine: 0 },
    spacing: { line: LINE, before: 0, after: 0 },
    border: {
      top: { style: BorderStyle.DASHED, size: 6, color: '000000' },
      bottom: { style: BorderStyle.DASHED, size: 6, color: '000000' },
      left: { style: BorderStyle.DASHED, size: 6, color: '000000' },
      right: { style: BorderStyle.DASHED, size: 6, color: '000000' },
    },
    children: runs(`[место для рисунка] ${block.content}`),
  });
  return [frame, caption(block.caption, AlignmentType.CENTER)];
};

const table = (rows, width) => {
  // У широкой таблицы крайние столбцы держат текст, средние — по одному знаку,
  // поэтому равное деление их бы переполнило, а крайние оставило бы пустыми.
  const columns = rows[0].length;
  let widths;
  if (columns > 8) {
    const head = 2200;
    const tail = 1300;
    const middle = Math.floor((width - head - tail) / (columns - 2));
    widths = [head, ...Array(columns - 2).fill(middle), tail];
  } else if (columns <= 4) {
    // Столбец «Задача» или «Вес, %» не должен занимать ту же долю, что столбец
    // с описанием, поэтому доли берутся по самой длинной ячейке столбца.
    const longest = Array.from({ length: columns }, (unused, column) =>
      Math.max(...rows.map((cells) => (cells[column] || '').length)));
    const total = longest.reduce((a, b) => a + b, 0);
    const shares = longest.map((length) => Math.min(0.55, Math.max(0.16, length / total)));
    const sum = shares.reduce((a, b) => a + b, 0);
    widths = shares.map((share) => Math.floor(width * share / sum));
  } else {
    const first = Math.round(width * 0.22);
    widths = [first, ...Array(columns - 1).fill(Math.floor((width - first) / (columns - 1)))];
  }
  widths[columns - 1] += width - widths.reduce((a, b) => a + b, 0);

  return new Table({
    columnWidths: widths,
    width: { size: width, type: WidthType.DXA },
    // Без фиксированной раскладки Word подгоняет столбцы под содержимое и
    // выносит таблицу за правое поле
    layout: TableLayoutType.FIXED,
    // У широкой таблицы обычные поля ячеек съедают треть столбца и заголовки
    // вида k10 переносятся на вторую строку
    ...(columns > 8 ? { margins: { top: 0, bottom: 0, left: 28, right: 28 } } : {}),
    rows: rows.map((cells, index) => new TableRow({
      tableHeader: index === 0,
      children: cells.map((cell, column) => new TableCell({
        width: { size: widths[column], type: WidthType.DXA },
        children: [new Paragraph({
          alignment: column === 0 && columns > 2 ? AlignmentType.LEFT : AlignmentType.CENTER,
          indent: { firstLine: 0 },
          spacing: { line: LINE, before: 0, after: 0 },
          children: runs(cell, { size: SIZE_TABLE }),
        })],
      })),
    })),
  });
};

// ── Сборка потока элементов ──────────────────────────────────────────────────
function render(blocks, width) {
  const out = [];
  blocks.forEach((block, index) => {
    const next = blocks[index + 1];
    const previous = blocks[index - 1];

    if (block.kind.startsWith('h')) {
      const level = { h1: HeadingLevel.HEADING_1, h2: HeadingLevel.HEADING_2, h3: HeadingLevel.HEADING_3 }[block.kind];
      // Перед заголовком 2 интервала, но между заголовком и подзаголовком —
      // ровно 1: его отступ снизу печатает предыдущий заголовок
      const before = !previous || previous.kind.startsWith('h') ? 0 : 2 * GAP;
      // После заголовка 2 интервала до текста и 1 до подзаголовка
      const after = next && next.kind.startsWith('h') ? GAP : 2 * GAP;
      out.push(heading(block.text, level, before, after, Boolean(block.newPage)));
      return;
    }

    if (block.kind === 'title') { out.push(body(block.text, { alignment: AlignmentType.LEFT })); return; }
    if (block.kind === 'toc') {
      out.push(empty(), new TableOfContents('Содержание', { hyperlink: false, headingStyleRange: '1-3' }));
      return;
    }

    if (block.kind === 'tableCaption') { out.push(empty(), caption(block.text, AlignmentType.LEFT)); return; }
    if (block.kind === 'table') { out.push(table(block.rows, width), empty()); return; }
    if (block.kind === 'figure') { out.push(empty(), ...figure(block), empty()); return; }
    if (block.kind === 'formula') { out.push(empty(), formula(block.text, block.number, width), empty()); return; }
    if (block.kind === 'item' || block.kind === 'bullet') { out.push(body(block.text)); return; }
    out.push(body(block.text));
  });
  return out;
}

/** Широкая таблица и её подпись выносятся в альбомный раздел. */
function split(blocks) {
  const parts = [];
  let current = { landscape: false, blocks: [] };
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const wide = block.kind === 'tableCaption' && block.text.startsWith(WIDE_TABLE);
    if (wide) {
      parts.push(current);
      current = { landscape: true, blocks: [block, blocks[i + 1]] };
      parts.push(current);
      current = { landscape: false, blocks: [] };
      i += 1;
      continue;
    }
    current.blocks.push(block);
  }
  parts.push(current);
  return parts.filter(part => part.blocks.length);
}

// Обозначение документа в верхнем колонтитуле: шифр специальности,
// номер группы и номер студента по приказу.
const DOC_CODE = 'МД\u201309.04.04\u201310.19\u201306\u201327\u201381';

const header = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    indent: { firstLine: 0 },
    children: [new TextRun({ text: DOC_CODE, font: FONT, size: SIZE, color: '000000' })],
  })],
});

const footer = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    indent: { firstLine: 0 },
    children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: SIZE, color: '000000' })],
  })],
});

// Список источников каждого раздела собирается отдельным файлом
const blocks = SOURCES.flatMap((source, index) => {
  const chapter = fs.readFileSync(source, 'utf8').split('## Источники')[0];
  const parsed = parse(chapter);
  if (index > 0 && parsed.length) parsed[0].newPage = true;
  parsed.forEach(block => { if (block.kind === 'h1' && /^Приложение /.test(block.text)) block.newPage = true; });
  return parsed;
});
const parts = [{ landscape: false, blocks }];   // всё книжной ориентацией

const headingStyle = {
  run: { font: FONT, size: SIZE, bold: false, color: '000000' },
  paragraph: { spacing: { before: 0, after: 0, line: LINE }, indent: { firstLine: FIRST_LINE }, alignment: AlignmentType.LEFT, keepNext: true },
};

const document = new Document({
  features: { updateFields: true },      // поле оглавления пересчитывается при открытии
  styles: {
    default: {
      document: {
        run: { font: FONT, size: SIZE, color: '000000', language: { value: 'ru-RU' } },
        paragraph: { spacing: { line: LINE, before: 0, after: 0 }, indent: { firstLine: FIRST_LINE }, alignment: AlignmentType.JUSTIFIED },
      },
      heading1: headingStyle,
      heading2: headingStyle,
      heading3: headingStyle,
    },
  },
  sections: parts.map(part => ({
    properties: {
      page: {
        size: part.landscape
          ? { width: PAGE.width, height: PAGE.height, orientation: PageOrientation.LANDSCAPE }
          : { width: PAGE.width, height: PAGE.height },
        margin: { ...MARGIN, header: 567, footer: 567 },
      },
    },
    headers: { default: header() },
    footers: { default: footer() },
    children: render(part.blocks, part.landscape ? TEXT_WIDTH_LAND : TEXT_WIDTH),
  })),
});

Packer.toBuffer(document).then(buffer => {
  fs.writeFileSync(TARGET, buffer);
  console.log('собрано:', path.basename(TARGET), (buffer.length / 1024).toFixed(0) + ' КБ');
});
