"""
Pustaka pembantu pembuatan laporan .docx (python-docx).

Berisi: pengaturan gaya & lembar, penomoran halaman per bagian,
field otomatis (TOC, SEQ, PAGE), tabel berbingkai, gambar, dan
placeholder bertanda bila berkas gambar belum tersedia.
"""

from __future__ import annotations

import os
import re
from typing import Iterable, Sequence

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor, Emu

FONT = "Times New Roman"
GRAY_HEADER = "D9D9D9"
CONTENT_WIDTH_CM = 14.0  # A4 21cm - margin kiri 4cm - margin kanan 3cm


# ---------------------------------------------------------------- utilitas dasar


def _rfonts(rpr, name: str = FONT) -> None:
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = OxmlElement("w:rFonts")
        rpr.insert(0, rf)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rf.set(qn(attr), name)


def style_font(style, size: float = 12, bold: bool | None = None, italic: bool | None = None,
               color: str = "000000") -> None:
    style.font.name = FONT
    style.font.size = Pt(size)
    if bold is not None:
        style.font.bold = bold
    if italic is not None:
        style.font.italic = italic
    style.font.color.rgb = RGBColor.from_string(color)
    rpr = style.element.get_or_add_rPr()
    _rfonts(rpr)


def run_font(run, size: float | None = None, bold: bool | None = None,
             italic: bool | None = None, color: str | None = None) -> None:
    run.font.name = FONT
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    if italic is not None:
        run.font.italic = italic
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)
    rpr = run._r.get_or_add_rPr()
    _rfonts(rpr)


# ---------------------------------------------------------------- field (TOC/SEQ/PAGE)


def add_field(paragraph, instr: str, result: str = "", bold: bool = False,
              size: float | None = None):
    """Sisipkan field Word sederhana pada satu paragraf."""
    r = paragraph.add_run()
    r._r.append(_fld_char("begin"))
    r = paragraph.add_run()
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = instr
    r._r.append(it)
    r = paragraph.add_run()
    r._r.append(_fld_char("separate"))
    res = paragraph.add_run(result)
    run_font(res, size=size, bold=bold)
    r = paragraph.add_run()
    r._r.append(_fld_char("end"))
    return res


def _fld_char(kind: str):
    el = OxmlElement("w:fldChar")
    el.set(qn("w:fldCharType"), kind)
    return el


def add_seq_field(paragraph, label: str, result: str, size: float | None = None):
    """Field penomoran otomatis: Tabel 1 / Gambar 1 (SEQ <label>)."""
    run = paragraph.add_run(f"{label} ")
    run_font(run, size=size)
    add_field(paragraph, f" SEQ {label} \\* ARABIC ", result=result, size=size)
    return paragraph


class TocField:
    """Field TOC multi-paragraf (Daftar Isi / Tabel / Gambar / Lampiran)."""

    def __init__(self, instr: str):
        self.instr = instr
        self.entries: list[tuple[int, str, str]] = []  # (level, teks, nomor_halaman)

    def add(self, level: int, text: str, page: str = "1") -> "TocField":
        self.entries.append((level, text, page))
        return self

    def render(self, doc) -> None:
        # paragraf pembuka field
        p0 = doc.add_paragraph()
        p0.paragraph_format.space_after = Pt(0)
        p0.paragraph_format.line_spacing = 1.0
        r = p0.add_run()
        r._r.append(_fld_char("begin"))
        r = p0.add_run()
        it = OxmlElement("w:instrText")
        it.set(qn("xml:space"), "preserve")
        it.text = self.instr
        r._r.append(it)
        r = p0.add_run()
        r._r.append(_fld_char("separate"))

        last_p = p0
        for level, text, page in self.entries:
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.line_spacing = 1.5
            pf.space_after = Pt(0)
            pf.space_before = Pt(0)
            pf.left_indent = Cm(0.0 if level == 1 else (0.6 if level == 2 else 1.2))
            pf.tab_stops.add_tab_stop(Cm(CONTENT_WIDTH_CM), WD_TAB_ALIGNMENT.RIGHT,
                                      WD_TAB_LEADER.DOTS)
            run = p.add_run(text)
            run_font(run, bold=(level == 1))
            run = p.add_run("\t" + str(page))
            run_font(run, bold=(level == 1))
            last_p = p

        r = last_p.add_run()
        r._r.append(_fld_char("end"))


# ---------------------------------------------------------------- gaya & lembar


def setup_document() -> Document:
    doc = Document()
    st = doc.styles

    normal = st["Normal"]
    style_font(normal, 12)
    pf = normal.paragraph_format
    pf.line_spacing = 1.5
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    # Heading 1: kapital, tebal, rata tengah, mulai halaman baru
    h1 = st["Heading 1"]
    style_font(h1, 12, bold=True)
    h1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h1.paragraph_format.page_break_before = True
    h1.paragraph_format.keep_with_next = True
    h1.paragraph_format.space_before = Pt(0)
    h1.paragraph_format.space_after = Pt(12)
    h1.paragraph_format.line_spacing = 1.5
    _set_outline_level(h1, 0)

    h2 = st["Heading 2"]
    style_font(h2, 12, bold=True)
    h2.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    h2.paragraph_format.keep_with_next = True
    h2.paragraph_format.space_before = Pt(12)
    h2.paragraph_format.space_after = Pt(6)
    h2.paragraph_format.line_spacing = 1.5
    _set_outline_level(h2, 1)

    h3 = st["Heading 3"]
    style_font(h3, 12, bold=True)
    h3.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    h3.paragraph_format.keep_with_next = True
    h3.paragraph_format.space_before = Pt(6)
    h3.paragraph_format.space_after = Pt(3)
    h3.paragraph_format.line_spacing = 1.5
    _set_outline_level(h3, 2)

    for name in ("Heading 4", "Heading 5"):
        try:
            s = st[name]
        except KeyError:
            continue
        style_font(s, 12, bold=True, italic=True)
        s.paragraph_format.line_spacing = 1.5

    # Caption (untuk field SEQ Tabel / Gambar -> Daftar Tabel & Daftar Gambar)
    try:
        cap = st["Caption"]
    except KeyError:
        from docx.enum.style import WD_STYLE_TYPE
        cap = st.add_style("Caption", WD_STYLE_TYPE.PARAGRAPH)
        cap.base_style = normal
    style_font(cap, 12, bold=False)
    cap.paragraph_format.line_spacing = 1.5
    cap.paragraph_format.space_before = Pt(6)
    cap.paragraph_format.space_after = Pt(6)
    cap.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.keep_with_next = True

    _make_paragraph_style(doc, "JudulDepan", bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER,
                          page_break=True, space_after=12, caps=True)
    _make_paragraph_style(doc, "Lampiran", bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER,
                          page_break=True, space_after=12, caps=True)
    _make_paragraph_style(doc, "TanpaIndent", align=WD_ALIGN_PARAGRAPH.JUSTIFY)

    _ensure_settings(doc)
    return doc


def _set_outline_level(style, level: int) -> None:
    ppr = style.element.get_or_add_pPr()
    el = ppr.find(qn("w:outlineLvl"))
    if el is None:
        el = OxmlElement("w:outlineLvl")
        ppr.append(el)
    el.set(qn("w:val"), str(level))


def _make_paragraph_style(doc, name: str, bold: bool = False, size: float = 12,
                          align=WD_ALIGN_PARAGRAPH.LEFT, page_break: bool = False,
                          space_after: int = 0, caps: bool = False):
    from docx.enum.style import WD_STYLE_TYPE
    try:
        s = doc.styles[name]
    except KeyError:
        s = doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
        s.base_style = doc.styles["Normal"]
    style_font(s, size, bold=bold)
    s.paragraph_format.alignment = align
    s.paragraph_format.line_spacing = 1.5
    s.paragraph_format.space_after = Pt(space_after)
    s.paragraph_format.space_before = Pt(0)
    s.paragraph_format.page_break_before = page_break
    s.paragraph_format.keep_with_next = True
    s.font.all_caps = caps
    # tidak memakai outline level agar tidak ikut masuk Daftar Isi
    return s


def _ensure_settings(doc) -> None:
    """Minta Word/LibreOffice memperbarui field saat dokumen dibuka."""
    settings = doc.settings.element
    if settings.find(qn("w:updateFields")) is None:
        el = OxmlElement("w:updateFields")
        el.set(qn("w:val"), "true")
        settings.append(el)


def setup_page(section, margins=(3, 3, 3, 4)) -> None:
    """A4; margin atas, kanan, bawah, kiri (cm)."""
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    top, right, bottom, left = margins
    section.top_margin = Cm(top)
    section.right_margin = Cm(right)
    section.bottom_margin = Cm(bottom)
    section.left_margin = Cm(left)
    section.header_distance = Cm(2.0)
    section.footer_distance = Cm(1.5)


_PAGENUM_TAGS = (
    "w:cols", "w:formProt", "w:vAlign", "w:noEndnote", "w:titlePg", "w:textDirection",
    "w:bidi", "w:rtlGutter", "w:docGrid", "w:printerSettings", "w:sectPrChange",
)


def set_page_numbering(section, fmt: str, start: int) -> None:
    sectPr = section._sectPr
    old = sectPr.find(qn("w:pgNumType"))
    if old is not None:
        sectPr.remove(old)
    el = OxmlElement("w:pgNumType")
    el.set(qn("w:fmt"), fmt)
    el.set(qn("w:start"), str(start))
    sectPr.insert_element_before(el, *_PAGENUM_TAGS)


def set_footer_page_number(section) -> None:
    """Nomor halaman rata tengah bawah (field PAGE)."""
    section.footer.is_linked_to_previous = False
    footer = section.footer
    for p in list(footer.paragraphs):
        p._element.getparent().remove(p._element)
    p = footer.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.line_spacing = 1.0
    add_field(p, " PAGE ", result="1")
    for r in p.runs:
        run_font(r, size=12)


def clear_footer(section) -> None:
    section.footer.is_linked_to_previous = False
    footer = section.footer
    for p in list(footer.paragraphs):
        p._element.getparent().remove(p._element)
    footer.add_paragraph()


# ---------------------------------------------------------------- konten teks


_PARA_RE = re.compile(r"(\*[^*]+\*)")


def _emit_runs(paragraph, text: str, size: float | None = None, bold: bool = False) -> None:
    for chunk in _PARA_RE.split(text):
        if not chunk:
            continue
        if chunk.startswith("*") and chunk.endswith("*") and len(chunk) > 2:
            r = paragraph.add_run(chunk[1:-1])
            run_font(r, size=size, bold=bold, italic=True)
        else:
            r = paragraph.add_run(chunk)
            run_font(r, size=size, bold=bold)


def para(doc, text: str, indent: bool = True, align=None, bold: bool = False,
         size: float | None = None, style: str | None = None, space_after: float | None = None):
    p = doc.add_paragraph(style=style)
    if align is not None:
        p.alignment = align
    if indent:
        p.paragraph_format.first_line_indent = Cm(1.25)
    if space_after is not None:
        p.paragraph_format.space_after = Pt(space_after)
    _emit_runs(p, text, size=size, bold=bold)
    return p


def numbered(doc, items: Sequence[str], start: int = 1, indent: float = 1.25,
             size: float | None = None, marker: str | None = None):
    """Daftar bernomor (manual, rapi dengan hanging indent)."""
    out = []
    for i, item in enumerate(items, start=start):
        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.left_indent = Cm(indent + 0.75)
        pf.first_line_indent = Cm(-0.75)
        pf.line_spacing = 1.5
        pf.space_after = Pt(0)
        label = f"{marker}{i}." if marker else f"{i}."
        r = p.add_run(label + "\t")
        run_font(r, size=size)
        pf.tab_stops.add_tab_stop(Cm(indent + 0.75), WD_TAB_ALIGNMENT.LEFT)
        _emit_runs(p, item, size=size)
        out.append(p)
    return out


def bullets(doc, items: Sequence[str], indent: float = 1.25, size: float | None = None):
    out = []
    for item in items:
        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.left_indent = Cm(indent + 0.5)
        pf.first_line_indent = Cm(-0.5)
        pf.line_spacing = 1.5
        pf.space_after = Pt(0)
        r = p.add_run("•\t")
        run_font(r, size=size)
        pf.tab_stops.add_tab_stop(Cm(indent + 0.5), WD_TAB_ALIGNMENT.LEFT)
        _emit_runs(p, item, size=size)
        out.append(p)
    return out


# ---------------------------------------------------------------- tabel


def _shade(cell, fill: str) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tcPr.append(shd)
    shd.set(qn("w:fill"), fill)
    shd.set(qn("w:val"), "clear")


def _repeat_header(row) -> None:
    trPr = row._tr.get_or_add_trPr()
    el = OxmlElement("w:tblHeader")
    el.set(qn("w:val"), "true")
    trPr.append(el)


def _cell_text(cell, text: str, bold: bool = False, align=WD_ALIGN_PARAGRAPH.LEFT,
               size: float = 12) -> None:
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    parts = str(text).split("\n")
    for i, part in enumerate(parts):
        if i:
            p = cell.add_paragraph()
            p.alignment = align
            p.paragraph_format.line_spacing = 1.15
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(2)
        _emit_runs(p, part, size=size, bold=bold)


def caption_tabel(doc, text: str, number: int) -> None:
    """Caption tabel — berada DI ATAS tabel (nomor otomatis SEQ Tabel)."""
    p = doc.add_paragraph(style="Caption")
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.keep_with_next = True
    add_seq_field(p, "Tabel", str(number))
    r = p.add_run(f" {text}")
    run_font(r)


def caption_gambar(doc, text: str, number: int) -> None:
    """Caption gambar — berada DI BAWAH gambar (nomor otomatis SEQ Gambar)."""
    p = doc.add_paragraph(style="Caption")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_seq_field(p, "Gambar", str(number))
    r = p.add_run(f" {text}")
    run_font(r)


def add_table(doc, headers: Sequence[str], rows: Sequence[Sequence[str]],
              widths: Sequence[float] | None = None, caption: str | None = None,
              caption_no: int | None = None, font_size: float = 12,
              center_cols: Iterable[int] = ()) -> None:
    if caption is not None:
        caption_tabel(doc, caption, caption_no if caption_no is not None else 1)

    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    tblPr = table._tbl.tblPr
    layout = tblPr.find(qn("w:tblLayout"))
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tblPr.append(layout)
    layout.set(qn("w:type"), "fixed")

    hdr = table.rows[0]
    _repeat_header(hdr)
    for i, h in enumerate(headers):
        _cell_text(hdr.cells[i], h, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER,
                   size=font_size)
        _shade(hdr.cells[i], GRAY_HEADER)

    center_cols = set(center_cols)
    for row in rows:
        cells = table.add_row().cells
        for i, val in enumerate(row):
            align = WD_ALIGN_PARAGRAPH.CENTER if i in center_cols else WD_ALIGN_PARAGRAPH.LEFT
            _cell_text(cells[i], val, size=font_size, align=align)

    if widths:
        total = sum(widths)
        for row in table.rows:
            for i, w in enumerate(widths):
                row.cells[i].width = Cm(CONTENT_WIDTH_CM * w / total)

    # spasi setelah tabel
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.space_before = Pt(0)
    for r in p.runs:
        run_font(r, size=6)


# ---------------------------------------------------------------- gambar


def placeholder_png(path: str, text: str, width: int = 900, height: int = 520,
                    title: str = "") -> str:
    """Membuat gambar placeholder bertanda (bila asli belum tersedia)."""
    from PIL import Image, ImageDraw, ImageFont

    os.makedirs(os.path.dirname(path), exist_ok=True)
    img = Image.new("RGB", (width, height), "white")
    d = ImageDraw.Draw(img)
    d.rectangle([2, 2, width - 3, height - 3], outline=(90, 90, 90), width=3)
    d.rectangle([2, 2, width - 3, 60], fill=(230, 230, 230), outline=(90, 90, 90), width=3)

    def font(sz: int):
        for cand in ("arial.ttf", "arialbd.ttf", "segoeui.ttf", "calibri.ttf"):
            try:
                return ImageFont.truetype(cand, sz)
            except OSError:
                continue
        return ImageFont.load_default()

    if title:
        f = font(26)
        d.text((16, 16), title, fill=(30, 30, 30), font=f)

    f = font(24)
    max_w = width - 60
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if d.textlength(trial, font=f) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    line_h = 34
    total_h = line_h * len(lines)
    y = (height + 60) / 2 - total_h / 2
    for ln in lines:
        wpx = d.textlength(ln, font=f)
        d.text(((width - wpx) / 2, y), ln, fill=(60, 60, 60), font=f)
        y += line_h

    img.save(path)
    return path


def add_gambar(doc, path: str, caption: str, caption_no: int, width_cm: float = 14.0,
               alt_text: str = "") -> str | None:
    """Sisipkan gambar rata tengah + caption. Bila berkas hilang, pakai placeholder."""
    from docx.shared import Cm as _Cm

    target = path
    if not os.path.exists(path):
        base, _ = os.path.splitext(path)
        target = base + ".png"
        if not os.path.exists(target):
            placeholder_png(target, f"[Gambar {caption_no}: {caption}]",
                            title="PLACEHOLDER — gambar belum tersedia")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.keep_with_next = True
    run = p.add_run()
    run.add_picture(target, width=_Cm(width_cm))
    caption_gambar(doc, caption, caption_no)
    return target


def add_kotak_placeholder(doc, text: str, height_cm: float = 4.0,
                          caption: str | None = None, caption_no: int | None = None) -> None:
    """Kotak kosong bertanda bila gambar/logo belum tersedia."""
    from docx.shared import Cm as _Cm

    t = doc.add_table(rows=1, cols=1)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = t.cell(0, 0)
    cell.width = _Cm(10)
    _cell_text(cell, text, align=WD_ALIGN_PARAGRAPH.CENTER, size=12)
    t.rows[0].height = _Cm(height_cm)
    if caption is not None:
        caption_gambar(doc, caption, caption_no if caption_no is not None else 1)


# ---------------------------------------------------------------- section


def new_section(doc, start_type=WD_SECTION.NEW_PAGE):
    sec = doc.add_section(start_type)
    setup_page(sec)
    return sec
