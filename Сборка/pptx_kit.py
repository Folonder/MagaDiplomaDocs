# -*- coding: utf-8 -*-
"""Сборка презентации к защите по разделам 1-3 пояснительной записки.

Оформление повторяет презентацию ВКР бакалавра: белый фон, заголовок
слева сверху, основной текст Calibri, номер слайда в правом нижнем углу.

Запуск:  python Сборка/build-pptx.py
"""

import os
import struct

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

# ─── геометрия слайда ────────────────────────────────────────────────────────
SLIDE_W = 13.333
SLIDE_H = 7.5

MARGIN_L = 0.45
BODY_W = SLIDE_W - 2 * MARGIN_L
TITLE_TOP = 0.12
TITLE_H = 0.95
BODY_TOP = 1.25
BODY_BOTTOM = 7.05
CAPTION_H = 0.55

# ─── типографика ─────────────────────────────────────────────────────────────
FONT_TITLE = "Calibri Light"
FONT_BODY = "Calibri"
FONT_MATH = "Cambria Math"

SIZE_BODY = 19
SIZE_SMALL = 16
SIZE_CAPTION = 16
SIZE_NUMBER = 18

BLACK = RGBColor(0x00, 0x00, 0x00)
GREY = RGBColor(0x80, 0x80, 0x80)
DARK = RGBColor(0x1F, 0x1F, 0x1F)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIGURES = os.path.join(ROOT, "Диплом", "Рисунки")
SCREENS = os.path.join(
    os.path.dirname(os.path.dirname(ROOT)), "Project", "source", "images", "figures"
)
PREZA = os.path.join(ROOT, "Диплом", "Рисунки презентации")
OUT = os.path.join(ROOT, "Диплом", "Готовое", "Презентация (разделы 1-3).pptx")


def png_aspect(path):
    """Отношение ширины к высоте PNG-файла без внешних библиотек."""
    with open(path, "rb") as handle:
        header = handle.read(26)
    width, height = struct.unpack(">II", header[16:24])
    return width / height


def figure(name):
    path = os.path.join(FIGURES, name)
    return path if os.path.exists(path) else None


def screen(name):
    path = os.path.join(SCREENS, name)
    return path if os.path.exists(path) else None


def preza(name):
    """Рисунки, подготовленные специально для презентации."""
    path = os.path.join(PREZA, name)
    return path if os.path.exists(path) else None


# ─── низкоуровневые примитивы ────────────────────────────────────────────────

prs = Presentation()
prs.slide_width = Inches(SLIDE_W)
prs.slide_height = Inches(SLIDE_H)
BLANK = prs.slide_layouts[6]


def new_slide():
    return prs.slides.add_slide(BLANK)


def textbox(slide, left, top, width, height):
    box = slide.shapes.add_textbox(
        Inches(left), Inches(top), Inches(width), Inches(height)
    )
    frame = box.text_frame
    frame.word_wrap = True
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    return frame


def style_run(run, size, font=FONT_BODY, bold=False, italic=False, color=BLACK):
    run.font.size = Pt(size)
    run.font.name = font
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color


def write_markup(paragraph, text, size, font=FONT_BODY, color=BLACK):
    """Разбирает разметку **полужирный** и наполняет абзац прогонами."""
    for index, chunk in enumerate(text.split("**")):
        if not chunk:
            continue
        run = paragraph.add_run()
        run.text = chunk
        style_run(run, size, font=font, bold=bool(index % 2), color=color)


def title_of(slide, text):
    frame = textbox(slide, MARGIN_L, TITLE_TOP, BODY_W, TITLE_H)
    frame.vertical_anchor = MSO_ANCHOR.BOTTOM
    size = 36 if len(text) <= 42 else (32 if len(text) <= 60 else 28)
    paragraph = frame.paragraphs[0]
    run = paragraph.add_run()
    run.text = text
    style_run(run, size, font=FONT_TITLE, color=DARK)


def number_of(slide, value):
    frame = textbox(slide, SLIDE_W - 1.3, SLIDE_H - 0.72, 0.85, 0.45)
    paragraph = frame.paragraphs[0]
    paragraph.alignment = PP_ALIGN.RIGHT
    run = paragraph.add_run()
    run.text = str(value)
    style_run(run, SIZE_NUMBER, color=GREY)


def fill_body(frame, lines, size):
    """Наполняет текстовый блок строками с разметкой.

    Префиксы строки: '• ' — маркер первого уровня, '– ' — второго,
    '$' — формула по центру, '' — пустая строка-отбивка.
    """
    first = True
    for line in lines:
        paragraph = frame.paragraphs[0] if first else frame.add_paragraph()
        first = False
        paragraph.space_after = Pt(6)
        paragraph.line_spacing = 1.0

        if line == "":
            run = paragraph.add_run()
            run.text = " "
            style_run(run, size // 2)
            continue

        if line.startswith("$"):
            paragraph.alignment = PP_ALIGN.CENTER
            paragraph.space_before = Pt(4)
            write_markup(paragraph, line[1:], size, font=FONT_MATH)
            continue

        if line.startswith("– "):
            paragraph.left_indent = Inches(0.62)
            paragraph.first_line_indent = Inches(-0.22)
            write_markup(paragraph, "– " + line[2:], size - 1)
            continue

        if line.startswith("• "):
            paragraph.left_indent = Inches(0.28)
            paragraph.first_line_indent = Inches(-0.28)
            write_markup(paragraph, "• " + line[2:], size)
            continue

        write_markup(paragraph, line, size)


def place_image(slide, path, left, top, max_w, max_h, valign="center"):
    """Вписывает картинку в прямоугольник, выравнивая по горизонтали по центру."""
    aspect = png_aspect(path)
    width = max_w
    height = width / aspect
    if height > max_h:
        height = max_h
        width = height * aspect
    offset_y = 0 if valign == "top" else (max_h - height) / 2
    picture = slide.shapes.add_picture(
        path,
        Inches(left + (max_w - width) / 2),
        Inches(top + offset_y),
        Inches(width),
        Inches(height),
    )
    return picture


def caption_under(slide, picture, text):
    top = Emu(picture.top + picture.height).inches + 0.12
    if top + CAPTION_H > SLIDE_H - 0.2:
        top = SLIDE_H - 0.2 - CAPTION_H
    # ширина уменьшена на колонку номера слайда, чтобы подпись в неё не заходила
    frame = textbox(slide, MARGIN_L + 0.55, top, BODY_W - 1.1, CAPTION_H)
    paragraph = frame.paragraphs[0]
    paragraph.alignment = PP_ALIGN.CENTER
    write_markup(paragraph, text, SIZE_CAPTION)


# ─── макеты слайдов ──────────────────────────────────────────────────────────

def slide_text(title, lines, size=SIZE_BODY):
    slide = new_slide()
    title_of(slide, title)
    frame = textbox(slide, MARGIN_L, BODY_TOP, BODY_W, BODY_BOTTOM - BODY_TOP)
    fill_body(frame, lines, size)
    return slide


def slide_two_columns(title, left_lines, right_lines, size=SIZE_SMALL,
                      gutter=0.5):
    """Две колонки текста — для плотных перечней вроде состава технологий."""
    slide = new_slide()
    title_of(slide, title)
    column_w = (BODY_W - gutter) / 2
    height = BODY_BOTTOM - BODY_TOP
    left = textbox(slide, MARGIN_L, BODY_TOP, column_w, height)
    right = textbox(slide, MARGIN_L + column_w + gutter, BODY_TOP,
                    column_w, height)
    fill_body(left, left_lines, size)
    fill_body(right, right_lines, size)
    return slide


def slide_text_image(title, lines, image, caption=None, size=SIZE_BODY,
                     text_share=0.42):
    """Текст слева, иллюстрация справа."""
    slide = new_slide()
    title_of(slide, title)
    text_w = BODY_W * text_share - 0.2
    frame = textbox(slide, MARGIN_L, BODY_TOP, text_w, BODY_BOTTOM - BODY_TOP)
    fill_body(frame, lines, size)
    if image:
        img_left = MARGIN_L + text_w + 0.3
        img_w = SLIDE_W - MARGIN_L - img_left
        img_h = (BODY_BOTTOM - BODY_TOP) - (CAPTION_H if caption else 0)
        picture = place_image(slide, image, img_left, BODY_TOP, img_w, img_h)
        if caption:
            top = Emu(picture.top + picture.height).inches + 0.1
            cap = textbox(slide, img_left, top, img_w, CAPTION_H)
            cap.paragraphs[0].alignment = PP_ALIGN.CENTER
            write_markup(cap.paragraphs[0], caption, SIZE_CAPTION)
    return slide


def slide_image_below(title, lines, image, caption=None, size=SIZE_BODY,
                      text_h=2.0):
    """Текст сверху, широкая иллюстрация под ним."""
    slide = new_slide()
    title_of(slide, title)
    frame = textbox(slide, MARGIN_L, BODY_TOP, BODY_W, text_h)
    fill_body(frame, lines, size)
    img_top = BODY_TOP + text_h + 0.12
    img_h = BODY_BOTTOM - img_top - (CAPTION_H if caption else 0)
    picture = place_image(slide, image, MARGIN_L, img_top, BODY_W, img_h,
                          valign="top")
    if caption:
        caption_under(slide, picture, caption)
    return slide


def slide_image(title, image, caption=None):
    """Крупная иллюстрация на весь слайд."""
    slide = new_slide()
    title_of(slide, title)
    img_h = BODY_BOTTOM - BODY_TOP - (CAPTION_H if caption else 0)
    picture = place_image(slide, image, MARGIN_L, BODY_TOP, BODY_W, img_h)
    if caption:
        caption_under(slide, picture, caption)
    return slide


def slide_table(title, header, rows, note=None, col_widths=None,
                size=13, header_size=13):
    slide = new_slide()
    title_of(slide, title)
    rows_count = len(rows) + 1
    height = min(BODY_BOTTOM - BODY_TOP - (0.5 if note else 0), 0.42 * rows_count)
    shape = slide.shapes.add_table(
        rows_count, len(header), Inches(MARGIN_L), Inches(BODY_TOP),
        Inches(BODY_W), Inches(height)
    )
    table = shape.table
    table.first_row = True
    if col_widths:
        total = sum(col_widths)
        for index, share in enumerate(col_widths):
            table.columns[index].width = Inches(BODY_W * share / total)

    for col, text in enumerate(header):
        cell = table.cell(0, col)
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        paragraph = cell.text_frame.paragraphs[0]
        paragraph.alignment = PP_ALIGN.CENTER
        run = paragraph.add_run()
        run.text = text
        style_run(run, header_size, bold=True)

    for row_index, row in enumerate(rows, start=1):
        for col, text in enumerate(row):
            cell = table.cell(row_index, col)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            paragraph = cell.text_frame.paragraphs[0]
            paragraph.alignment = PP_ALIGN.LEFT if col == 0 else PP_ALIGN.CENTER
            run = paragraph.add_run()
            run.text = text
            style_run(run, size)

    if note:
        frame = textbox(slide, MARGIN_L, BODY_TOP + height + 0.15, BODY_W, 0.5)
        write_markup(frame.paragraphs[0], note, SIZE_SMALL)
    return slide


def slide_title_page():
    slide = new_slide()
    frame = textbox(slide, 1.2, 0.55, SLIDE_W - 2.4, 1.9)
    head = [
        "Министерство науки и высшего образования Российской Федерации",
        "ФГБОУ ВО «Волгоградский государственный технический университет»",
        "Факультет электроники и вычислительной техники",
        "Кафедра «Программное обеспечение автоматизированных систем»",
    ]
    for index, line in enumerate(head):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.alignment = PP_ALIGN.CENTER
        paragraph.space_after = Pt(4)
        write_markup(paragraph, line, 18)

    frame = textbox(slide, 1.0, 2.85, SLIDE_W - 2.0, 2.0)
    paragraph = frame.paragraphs[0]
    paragraph.alignment = PP_ALIGN.CENTER
    paragraph.line_spacing = 1.1
    run = paragraph.add_run()
    run.text = ("Применение методов семантического масштабирования\n"
                "в программном модуле для визуализации поиска\n"
                "по дереву методом Монте-Карло")
    style_run(run, 32, font=FONT_TITLE, color=DARK)

    frame = textbox(slide, SLIDE_W / 2 - 0.4, 5.35, SLIDE_W / 2 - 0.9, 1.2)
    for index, line in enumerate([
        "Магистерская диссертация",
        "Руководитель работы: к.т.н., доцент кафедры «ПОАС» Литовкин Д. В.",
        "Исполнитель работы: магистрант Ролдугин О. Д.",
    ]):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.space_after = Pt(4)
        write_markup(paragraph, line, 18)
    return slide


def slide_thanks(text="Спасибо за внимание!"):
    slide = new_slide()
    frame = textbox(slide, 1.0, 3.1, SLIDE_W - 2.0, 1.2)
    paragraph = frame.paragraphs[0]
    paragraph.alignment = PP_ALIGN.CENTER
    run = paragraph.add_run()
    run.text = text
    style_run(run, 40, font=FONT_TITLE, color=DARK)
    return slide


def save():
    """Сохраняет презентацию и возвращает число слайдов."""
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    prs.save(OUT)
    return len(prs.slides._sldIdLst)
