# -*- coding: utf-8 -*-
"""Dựng mẫu trống và bản ví dụ của hồ sơ năng lực Toán THPT (chủ máy duyệt mẫu 23/12/2026)."""
import json, math, os, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles.differential import DifferentialStyle
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.drawing.line import LineProperties
from openpyxl.chart import LineChart, Reference
from openpyxl.worksheet.pagebreak import Break
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.utils import get_column_letter as L
from du_lieu import KHUNG, LO, LES, NGAN

OUT = os.path.dirname(os.path.abspath(__file__))
MUC = ["Xuất sắc", "Tốt", "Đạt yêu cầu", "Chưa đạt yêu cầu"]
DOT = [("F1", "Đầu kì I"), ("IA1", "Giữa kì I"), ("F2", "Tháng 11"), ("SE1", "Cuối kì I"),
       ("F3", "Đầu kì II"), ("IA2", "Giữa kì II"), ("F4", "Tháng 4"), ("SE2", "Cuối kì II")]
THANG = ["Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12", "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Hè"]
TIENDO = ["Chưa thực hiện", "Đang thực hiện", "Đã hoàn thành"]
KHONG = "Không có tiêu chí SSM"

XANH, NHAT, XAM, TRANG = "1F3864", "DCE6F1", "F2F2F2", "FFFFFF"
VANG, VANGN, LUC, LUCN = "FFEB3B", "FFF9DB", "A9D18E", "E6F2DE"
fill = lambda c: PatternFill("solid", fgColor=c)
vien = Border(*[Side(style="thin", color="BFBFBF")] * 4)
def F(size=10, bold=False, color="222222", italic=False): return Font(name="Arial", size=size, bold=bold, color=color, italic=italic)
GIUA, TRAI = Alignment("center", "center", wrap_text=True), Alignment("left", "center", wrap_text=True, indent=1)

def o(ws, ref, v=None, font=None, nen=None, can=TRAI, khung=True):
    c = ws[ref]
    if v is not None: c.value = v
    c.font, c.alignment = font or F(), can
    if nen: c.fill = fill(nen)
    if khung: c.border = vien
    return c

def dai(ws, a, b, r, v, font, nen, can=TRAI):
    for c in range(a, b + 1): o(ws, f"{L(c)}{r}", nen=nen, font=font)
    ws.merge_cells(start_row=r, end_row=r, start_column=a, end_column=b)
    o(ws, f"{L(a)}{r}", v, font, nen, can)

def cao(cap, toi_thieu=30):
    """Chiều cao dòng đủ chứa ô dài nhất. cap = [(chữ, độ rộng cột)]."""
    n = max(sum(math.ceil(max(len(p), 1) / (w * 0.93)) for p in str(t).split("\n")) for t, w in cap if t)
    return max(toi_thieu, n * 13.5 + 8)

def chon(ws, ds, vung, chan=True):
    dv = DataValidation(type="list", formula1='"' + ",".join(ds) + '"', allow_blank=True)
    dv.showErrorMessage = chan
    dv.error, dv.errorTitle = "Hãy chọn một giá trị trong danh sách.", "Giá trị không hợp lệ"
    ws.add_data_validation(dv)
    for v in vung: dv.add(v)

def rong(ws, ds):
    for i, w in enumerate(ds, 1): ws.column_dimensions[L(i)].width = w

def trang(ws, ngang=True, kho=9, lap=None):
    ws.page_setup.orientation = "landscape" if ngang else "portrait"
    ws.page_setup.paperSize = kho
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_margins.left = ws.page_margins.right = 0.4
    ws.page_margins.top = ws.page_margins.bottom = 0.5
    ws.oddFooter.center.text = "Trang &P/&N"
    if lap: ws.print_title_rows = lap
    ws.sheet_view.showGridLines = False

def dung(ten_file, hs=None, nhap=False):
    hs = hs or {}
    wb = Workbook()
    tq = wb.active; tq.title = "Tổng quan"
    lop = {g: wb.create_sheet(f"Lớp {g}") for g in (10, 11, 12)}
    kh, dt, tc, hd = [wb.create_sheet(t) for t in ("Kế hoạch học tập", "Điểm theo dõi", "Tiêu chí SSM", "Hướng dẫn")]
    for ws, mau in [(tq, XANH), *[(w, "2E75B6") for w in lop.values()], (kh, "BF9000"), (dt, "BF9000"), (tc, "7F7F7F"), (hd, "7F7F7F")]:
        ws.sheet_properties.tabColor = mau

    # ── Hướng dẫn ───────────────────────────────────────────
    ws = hd; rong(ws, [34, 16, 78]); trang(ws, False)
    dai(ws, 1, 3, 1, "HƯỚNG DẪN SỬ DỤNG HỒ SƠ", F(14, True, TRANG), XANH); ws.row_dimensions[1].height = 30
    dai(ws, 1, 3, 3, "Ai điền phần nào", F(11, True), NHAT)
    bang = [("Học sinh", VANG, "Tự đánh giá, mục tiêu, phương án, thời gian, khó khăn, tiến độ. Chọn mức trước khi xem gợi ý từ SSM."),
            ("Giáo viên", LUC, "Mức chốt, ý kiến góp ý, nhận xét chung ở tab Tổng quan."),
            ("Hệ thống", "D9D9D9", "Điểm từng tiêu chí, mức gợi ý và căn cứ. Các ô này tự tính, không cần sửa.")]
    for i, (a, m, t) in enumerate(bang, 4):
        o(ws, f"A{i}", a, F(bold=True)); o(ws, f"B{i}", nen=m); o(ws, f"C{i}", t); ws.row_dimensions[i].height = 34
    dai(ws, 1, 3, 8, "Màu trong bốn cột mô tả năng lực", F(11, True), NHAT)
    for i, (a, m, t) in enumerate([("Nền vàng", VANG, "Mức học sinh tự đánh giá."), ("Nền xanh", LUC, "Mức giáo viên chốt."),
                                   ("Nền vàng, chữ xanh đậm", VANG, "Học sinh và giáo viên chọn cùng một mức.")], 9):
        o(ws, f"A{i}", a, F(bold=True)); o(ws, f"B{i}", "Ví dụ" if i == 11 else None, F(bold=True, color="38761D"), m, GIUA); o(ws, f"C{i}", t); ws.row_dimensions[i].height = 24
    dai(ws, 1, 3, 13, "Quy đổi điểm tiêu chí SSM (thang 4) sang mức gợi ý", F(11, True), NHAT)
    for i, (m, n, t) in enumerate([(MUC[0], 3.5, "Trung bình các tiêu chí từ mốc này trở lên."), (MUC[1], 3, "Từ mốc này đến dưới mốc Xuất sắc."),
                                   (MUC[2], 2, "Từ mốc này đến dưới mốc Tốt."), (MUC[3], None, "Thấp hơn mốc Đạt yêu cầu.")], 14):
        o(ws, f"A{i}", m, F(bold=True)); c = o(ws, f"B{i}", n, F(color="0000FF"), VANGN if n else None, GIUA); c.number_format = "0.0"; o(ws, f"C{i}", t); ws.row_dimensions[i].height = 22
    ghi = ["Có thể sửa ba mốc màu xanh ở trên, mọi mức gợi ý sẽ tính lại.",
           "“Đạt yêu cầu” trong hồ sơ là mức mô tả năng lực, không đồng nghĩa với đạt chuẩn 2,6 của SSM.",
           "Điểm mỗi tiêu chí lấy kết quả cao nhất trong năm, kể cả bài làm ngoài đợt đánh giá tiêu chí đó. Mức gợi ý của một nội dung là trung bình các tiêu chí đã có điểm.",
           "Ô ghi N nghĩa là chưa đủ minh chứng, không tính là điểm 0. Dấu — nghĩa là tiêu chí không đánh giá ở đợt đó.",
           "Điểm tiêu chí do hệ thống ước tính từ các bài đã duyệt. Điểm chính thức xem trên SSM.",
           "Giáo viên có thể chốt khác mức gợi ý. Khi đó ghi lí do ở cột Ý kiến của giáo viên.",
           "Hồ sơ đi theo mã học sinh trong cả ba năm. Khi đổi lớp, chỉ thêm tên lớp mới ở tab Tổng quan."]
    dai(ws, 1, 3, 19, "Cần nhớ", F(11, True), NHAT)
    for i, t in enumerate(ghi, 20): dai(ws, 1, 3, i, t, F(), None); ws.row_dimensions[i].height = cao([(t, 124)], 24)

    # ── Tiêu chí SSM ────────────────────────────────────────
    ws = tc; rong(ws, [8, 30, 27, 46, 40] + [9] * 8 + [10, 17, 14, 14]); trang(ws, True, 8, "4:4")
    dai(ws, 1, 17, 1, "ĐIỂM TỪNG TIÊU CHÍ SSM (THANG 4)", F(14, True, TRANG), XANH); ws.row_dimensions[1].height = 28
    dai(ws, 1, 17, 2, "Hệ thống điền từ các bài đã duyệt. N: chưa đủ minh chứng. Dấu —: không đánh giá ở đợt này. Điểm chính thức xem trên SSM.", F(italic=True, color="555555"), None)
    for i, t in enumerate(["Mã dòng", "Nội dung trong hồ sơ", "Tiêu chí", "Mô tả tiêu chí trên SSM", "Bài trong SGK Kết nối tri thức"] + [f"{b}\n({a})" for a, b in DOT] + ["Cao nhất năm", "Mã tiêu chí", "Học sinh tự đánh giá", "Giáo viên chốt"], 1):
        o(ws, f"{L(i)}4", t, F(10, True, TRANG), XANH, GIUA)
    ws.row_dimensions[4].height = 44; ws.freeze_panes = "D5"
    r = 5; vung = {}; hang_tc = {}; hang = {}
    for g in (10, 11, 12):
        dai(ws, 1, 17, r, f"Lớp {g}", F(11, True), NHAT); r += 1
        for gg, _, rows in KHUNG:
            if gg != g: continue
            for x in rows:
                if not x["los"]: continue
                dau = r
                for l in x["los"]:
                    lo = LO[l]
                    o(ws, f"A{r}", x["ma"], can=GIUA); o(ws, f"B{r}", x["ten"]); o(ws, f"C{r}", NGAN[l], F(bold=True)); o(ws, f"D{r}", lo["description"]); o(ws, f"E{r}", LES[lo["loCode"]].replace(" · ", "\n"))
                    for k, (d, _) in enumerate(DOT):
                        c = o(ws, f"{L(6 + k)}{r}", can=GIUA)
                        if d not in lo["periods"]: c.value, c.font, c.fill = "—", F(color="A6A6A6"), fill(XAM)
                        else:
                            v = hs.get("diem", {}).get(l, {}).get(d)
                            if v is not None: c.value = v
                            c.number_format = "0.0"
                    c = o(ws, f"N{r}", f'=IF(COUNT(F{r}:M{r})=0,"",MAX(F{r}:M{r}))', F(bold=True), XAM, GIUA); c.number_format = "0.0"
                    o(ws, f"O{r}", lo["loCode"], F(8, color="7F7F7F"), can=GIUA)
                    o(ws, f"P{r}", font=F(9), nen=VANGN, can=GIUA); o(ws, f"Q{r}", font=F(9, True), nen=LUCN, can=GIUA)
                    hang_tc[lo["loCode"]] = r
                    ws.row_dimensions[r].height = cao([(x["ten"], 30), (NGAN[l], 25), (lo["description"], 46), (LES[lo["loCode"]].replace(" · ", "\n"), 40)], 28)
                    r += 1
                vung[x["ma"]] = (dau, r - 1)
    dv = DataValidation(type="custom", allow_blank=True, formula1='=OR(F6="N",F6="—",AND(ISNUMBER(F6),F6>=0,F6<=4,MOD(F6*2,1)=0))')
    dv.error = "Nhập điểm từ 0 đến 4, cách nhau 0,5; hoặc N."; ws.add_data_validation(dv); dv.add(f"F6:M{r-1}")
    chon(ws, MUC, [f"P6:Q{r-1}"])

    # ── Lớp 10, 11, 12 ──────────────────────────────────────
    W = [21, 31, 25, 25, 25, 25, 13, 13, 24, 13, 25, 25, 12, 23, 14, 28]
    cuoi = {}
    for g, ws in lop.items():
        rong(ws, W + [3, 9, 9]); trang(ws, True, 8, "3:4")
        dai(ws, 1, 6, 1, f"HỒ SƠ NĂNG LỰC TOÁN · LỚP {g}", F(15, True, TRANG), XANH)
        dai(ws, 7, 16, 1, "=\"Học sinh: \"&'Tổng quan'!B3&\"   ·   Mã học sinh: \"&'Tổng quan'!B4&\"   ·   Lớp: \"&'Tổng quan'!" + f"{L(g-8)}9", F(11, True, TRANG), XANH, TRAI)
        ws.row_dimensions[1].height = 32
        dai(ws, 1, 16, 2, "Nền vàng: học sinh tự đánh giá.   Nền xanh: giáo viên chốt.   Nền vàng, chữ xanh đậm: hai bên chọn cùng mức.", F(italic=True, color="555555"), None)
        dai(ws, 1, 6, 3, "Năng lực và mô tả từng mức", F(11, True), NHAT, GIUA)
        dai(ws, 7, 10, 3, "Đánh giá", F(11, True), NHAT, GIUA)
        dai(ws, 11, 16, 3, "Kế hoạch học tập cá nhân (học sinh tự lập, giáo viên góp ý)", F(11, True), NHAT, GIUA)
        ws.row_dimensions[3].height = 24
        dau = ["Nội dung", "Năng lực cần đạt"] + MUC + ["Học sinh tự đánh giá", "Gợi ý từ SSM", "Căn cứ", "Giáo viên chốt", "Mục tiêu", "Phương án tự đề xuất", "Thời gian thực hiện", "Khó khăn", "Tiến độ", "Ý kiến của giáo viên"]
        for i, t in enumerate(dau, 1):
            nen = VANG if i in (7, 11, 12, 13, 14, 15) else LUC if i in (10, 16) else "D9D9D9" if i in (8, 9) else XANH
            o(ws, f"{L(i)}4", t, F(10, True, TRANG if nen == XANH else "222222"), nen, GIUA)
        o(ws, "R4", "TB tiêu chí", F(8, color="7F7F7F"), can=GIUA, khung=False); o(ws, "S4", "Thứ tự", F(8, color="7F7F7F"), can=GIUA, khung=False)
        ws.row_dimensions[4].height = 36; ws.freeze_panes = "B5"
        r = 5
        for gg, mach, rows in KHUNG:
            if gg != g: continue
            dai(ws, 1, 16, r, mach, F(11, True, XANH), NHAT); ws.row_dimensions[r].height = 22; r += 1
            for x in rows:
                e = hs.get("muc", {}).get(x["ma"], {})
                o(ws, f"A{r}", x["ten"], F(10, True)); o(ws, f"B{r}", x["nl"])
                for k, t in enumerate(x["muc"]): o(ws, f"{L(3+k)}{r}", t, F(10))
                o(ws, f"G{r}", e.get("hs"), F(9), VANGN, GIUA); o(ws, f"J{r}", e.get("gv"), F(9, True), LUCN, GIUA)
                for col, k in zip("KLMNO", ("mt", "pa", "tg", "kk", "td")): o(ws, f"{col}{r}", e.get(k), F(9), can=GIUA if col in "MO" else TRAI)
                o(ws, f"P{r}", e.get("yk"), F(9))
                if x["los"]:
                    a, b = vung[x["ma"]]; v, n = f"'Tiêu chí SSM'!$N${a}:$N${b}", f"'Tiêu chí SSM'!$C${a}:$C${b}"
                    so = lambda f: f'SUBSTITUTE({f},".",",")'
                    ws[f"R{r}"] = f'=IF(COUNT({v})=0,"",AVERAGE({v}))'
                    ws[f"H{r}"] = f"=IF(R{r}=\"\",\"Chưa đủ dữ liệu\",IF(R{r}>='Hướng dẫn'!$B$14,\"{MUC[0]}\",IF(R{r}>='Hướng dẫn'!$B$15,\"{MUC[1]}\",IF(R{r}>='Hướng dẫn'!$B$16,\"{MUC[2]}\",\"{MUC[3]}\"))))"
                    if a == b: ws[f"I{r}"] = f'=IF(R{r}="","Chưa có điểm tiêu chí","Điểm tiêu chí: "&{so(f"MIN({v})")})'
                    else:
                        ten = f"INDEX({n},MATCH(MIN({v}),{v},0))"
                        ws[f"I{r}"] = (f'=IF(R{r}="","Chưa có điểm tiêu chí","Đã có điểm "&COUNT({v})&"/{b-a+1} tiêu chí"&IF(COUNT({v})=1,": "&{ten}&" ("&{so(f"MIN({v})")}&")",'
                                       f'IF(MIN({v})=MAX({v}),", cùng mức "&{so(f"MIN({v})")},". Thấp nhất: "&{ten}&" ("&{so(f"MIN({v})")}&")")))')
                else:
                    ws[f"R{r}"] = '=""'; ws[f"H{r}"] = KHONG; ws[f"I{r}"] = "Căn cứ vào các bài thi thử"
                ws[f"S{r}"] = f'=IF(R{r}="","",R{r}+ROW()/1000000)'
                o(ws, f"H{r}", font=F(9), nen=XAM, can=GIUA); o(ws, f"I{r}", font=F(9), nen=XAM)
                for c in "RS": o(ws, f"{c}{r}", font=F(8, color="7F7F7F"), can=GIUA, khung=False); ws[f"{c}{r}"].number_format = "0.00"
                can_cu = "Đã có điểm 5/5 tiêu chí. Thấp nhất: " + max((NGAN[l] for l in x["los"]), key=len) + " (2,5)" if x["los"] else ""
                ws.row_dimensions[r].height = cao([(x["ten"], 19), (x["nl"], 31), (can_cu, 25), *[(t, 25) for t in x["muc"]], *[(e.get(k), w) for k, w in (("mt", 27), ("pa", 27), ("kk", 25), ("yk", 30))]], 44)
                hang.setdefault(g, []).append(dict(ma=x["ma"], id=x.get("id"), ten=x["ten"], hang=r, cao=ws.row_dimensions[r].height, los=[LO[l]["loCode"] for l in x["los"]], nganLo=[NGAN[l] for l in x["los"]]))
                r += 1
        cuoi[g] = r - 1
        for c in "QRS": ws.column_dimensions[c].hidden = True
        ws.print_area = f"A1:P{r-1}"
        chon(ws, MUC, [f"G5:G{r-1}", f"J5:J{r-1}"]); chon(ws, THANG, [f"M5:M{r-1}"], False); chon(ws, TIENDO, [f"O5:O{r-1}"])
        ln = Side(style="thin", color="38761D"); v = f"C5:F{r-1}"
        ws.conditional_formatting.add(v, FormulaRule(formula=['AND($G5=C$4,$J5=C$4)'], fill=PatternFill(bgColor=VANG), font=Font(bold=True, color="38761D"), border=Border(ln, ln, ln, ln), stopIfTrue=True))
        ws.conditional_formatting.add(v, FormulaRule(formula=['$J5=C$4'], fill=PatternFill(bgColor=LUC), stopIfTrue=True))
        ws.conditional_formatting.add(v, FormulaRule(formula=['$G5=C$4'], fill=PatternFill(bgColor=VANG), stopIfTrue=True))

    # ── Tổng quan ───────────────────────────────────────────
    ws = tq; rong(ws, [34, 30, 30, 30]); trang(ws, False)
    dai(ws, 1, 4, 1, "HỒ SƠ NĂNG LỰC TOÁN THPT", F(18, True, TRANG), XANH, GIUA); ws.row_dimensions[1].height = 42
    for i, (a, v) in enumerate([("Họ và tên", hs.get("ten")), ("Mã học sinh", hs.get("ma")), ("Cập nhật đến đợt", hs.get("dot"))], 3):
        o(ws, f"A{i}", a, F(11, True), NHAT); dai(ws, 2, 4, i, v, F(11, True), VANGN if nhap else None); ws.row_dimensions[i].height = 22
    ws["B4"].number_format = "@"
    chon(ws, ["Giữa kì I", "Cuối kì I", "Giữa kì II", "Cuối năm"], ["B5"], False)
    def dau_bang(r, t):
        o(ws, f"A{r}", t, F(11, True, TRANG), XANH)
        for g in (10, 11, 12): o(ws, f"{L(g-8)}{r}", f"Lớp {g}", F(11, True, TRANG), XANH, GIUA)
        ws.row_dimensions[r].height = 24
    dau_bang(7, "Quá trình học")
    for i, (t, k) in enumerate([("Năm học", "nam"), ("Lớp Toán", "lop"), ("Giáo viên Toán", "gv")], 8):
        o(ws, f"A{i}", t, F(bold=True)); ws.row_dimensions[i].height = 21
        for g in (10, 11, 12): o(ws, f"{L(g-8)}{i}", hs.get(k, {}).get(g), can=GIUA)
    dau_bang(12, "Kết quả giáo viên chốt")
    for i, t in enumerate(MUC + ["Chưa chốt", "Tổng số nội dung"], 13):
        o(ws, f"A{i}", t, F(bold=True)); ws.row_dimensions[i].height = 21
        for g in (10, 11, 12):
            v = f"'Lớp {g}'!$J$5:$J${cuoi[g]}"; c = L(g - 8); n = sum(len(x) for gg, _, x in KHUNG if gg == g)
            o(ws, f"{c}{i}", f'=COUNTIF({v},$A{i})' if i < 17 else f"={c}18-SUM({c}13:{c}16)" if i == 17 else f"=COUNTA('Lớp {g}'!$H$5:$H${cuoi[g]})", can=GIUA)
    dau_bang(20, "Nội dung cần ưu tiên")
    for i in range(3):
        o(ws, f"A{21+i}", f"Ưu tiên {i+1}", F(bold=True)); ws.row_dimensions[21 + i].height = 32
        for g in (10, 11, 12):
            s = f"'Lớp {g}'!$S$5:$S${cuoi[g]}"
            o(ws, f"{L(g-8)}{21+i}", f"=IF(COUNT({s})<{i+1},\"\",IF(SMALL({s},{i+1})>='Hướng dẫn'!$B$15,\"\",INDEX('Lớp {g}'!$A$5:$A${cuoi[g]},MATCH(SMALL({s},{i+1}),{s},0))))", can=GIUA)
    dai(ws, 1, 4, 24, "Chọn tự động ba nội dung có điểm tiêu chí thấp nhất và chưa tới mức Tốt. Ô trống nghĩa là chưa đủ dữ liệu hoặc không có nội dung nào dưới mức này.", F(9, italic=True, color="555555"), None); ws.row_dimensions[24].height = 28
    dau_bang(26, "Nhận xét chung")
    for i, t in enumerate(["Học sinh tự nhận xét", "Giáo viên nhận xét"]):
        o(ws, f"A{27+i}", t, F(bold=True)); nx = hs.get("nx", {}).get(i, {})
        for g in (10, 11, 12): o(ws, f"{L(g-8)}{27+i}", nx.get(g), F(9), (VANGN, LUCN)[i], Alignment("left", "top", wrap_text=True, indent=1))
        ws.row_dimensions[27 + i].height = 110
    ws.print_area = "A1:D28"; ws.page_setup.fitToHeight = 1

    # ── Kế hoạch học tập ────────────────────────────────────
    ws = kh; rong(ws, [13, 38, 38, 38, 38]); trang(ws, True)
    dai(ws, 1, 5, 1, "KẾ HOẠCH HỌC TẬP THEO THÁNG", F(14, True, TRANG), XANH); ws.row_dimensions[1].height = 28
    t = "Lập xong trước mỗi học kì. Mục tiêu phải cụ thể, đo được, có thời hạn. Cuối tháng ghi kết quả rồi điều chỉnh mục tiêu tháng sau nếu cần."
    dai(ws, 1, 5, 2, t, F(italic=True, color="555555"), None); ws.row_dimensions[2].height = 24
    r = 4
    for g in (10, 11, 12):
        dai(ws, 1, 5, r, f"Lớp {g}", F(11, True), NHAT); r += 1
        for i, t in enumerate(["Tháng", "Mục tiêu", "Việc học", "Ý thức, trao đổi với phụ huynh", "Kết quả cuối tháng"], 1): o(ws, f"{L(i)}{r}", t, F(10, True, TRANG), XANH, GIUA)
        r += 1
        for th in THANG:
            o(ws, f"A{r}", th, F(bold=True), can=GIUA); d = hs.get("kh", {}).get((g, th), [None] * 4)
            for i, v in enumerate(d): o(ws, f"{L(2+i)}{r}", v, F(9))
            ws.row_dimensions[r].height = cao([(v, 40) for v in d] + [("x", 9)], 30); r += 1
        ws.row_breaks.append(Break(id=r - 1)) if g < 12 else None
        r += 1

    # ── Điểm theo dõi ───────────────────────────────────────
    ws = dt; rong(ws, [36, 16, 16, 16]); trang(ws, False)
    dai(ws, 1, 4, 1, "ĐIỂM THEO DÕI", F(14, True, TRANG), XANH); ws.row_dimensions[1].height = 28
    for i, t in enumerate(["Mốc kiểm tra", "Lớp 10", "Lớp 11", "Lớp 12"], 1): o(ws, f"{L(i)}3", t, F(10, True, TRANG), XANH, GIUA)
    moc = ["Tháng 9, khảo sát đầu năm", "Tháng 10, giữa học kì I", "Tháng 11", "Tháng 12, cuối học kì I", "Tháng 1", "Tháng 2", "Tháng 3, giữa học kì II", "Tháng 4", "Tháng 5, cuối học kì II"]
    for i, t in enumerate(moc):
        o(ws, f"A{4+i}", t); ws.row_dimensions[4 + i].height = 21
        for g in (10, 11, 12):
            d = hs.get("dtd", {}).get(g, []); c = o(ws, f"{L(g-8)}{4+i}", d[i] if i < len(d) else None, can=GIUA); c.number_format = "0.0"
    ch = LineChart(); ch.title = "Điểm theo dõi (thang 10)"; ch.height, ch.width = 9, 16
    ch.add_data(Reference(ws, min_col=2, max_col=4, min_row=3, max_row=12), titles_from_data=True)
    ch.set_categories(Reference(ws, min_col=1, min_row=4, max_row=12))
    for s, m in zip(ch.series, ("7F7F7F", "2E75B6", "C55A11")):
        s.graphicalProperties.line.solidFill = m; s.graphicalProperties.line.width = 24000; s.smooth = False
        s.marker.symbol = "circle"; s.marker.size = 6; s.marker.graphicalProperties.solidFill = m; s.marker.graphicalProperties.line.solidFill = m
    ch.y_axis.scaling.min, ch.y_axis.scaling.max, ch.y_axis.majorUnit = 0, 10, 2
    ch.y_axis.majorGridlines.spPr = GraphicalProperties(ln=LineProperties(solidFill="D9D9D9"))
    ch.y_axis.number_format = "0"; ch.x_axis.delete = ch.y_axis.delete = False; ch.roundedCorners = False
    ch.legend.position, ch.legend.overlay, ch.title.overlay = "b", False, False
    ws.add_chart(ch, "A15")

    if nhap:
        ws = wb.create_sheet("Thầy duyệt", 0); ws.sheet_properties.tabColor = "C00000"
        rong(ws, [9, 38, 42, 46, 16, 34]); trang(ws, True, 9, "3:3")
        dai(ws, 1, 6, 1, "DANH SÁCH NỘI DUNG CẦN DUYỆT (xóa tab này trước khi dùng cho học sinh)", F(13, True, TRANG), "C00000"); ws.row_dimensions[1].height = 28
        for i, t in enumerate(["Mã dòng", "Nội dung", "So với mẫu trường", "Tiêu chí SSM tương ứng", "Duyệt", "Thầy sửa thành"], 1): o(ws, f"{L(i)}3", t, F(10, True, TRANG), XANH, GIUA)
        r = 4
        for g, mach, rows in KHUNG:
            for x in rows:
                s = ", ".join(NGAN[l] for l in x["los"]) or KHONG
                for c, v in zip("ABCDEF", (x["ma"], x["ten"], x["nguon"], s, None, None)): o(ws, f"{c}{r}", v, F(9, c == "B"), VANGN if c in "EF" else None, GIUA if c in "AE" else TRAI)
                if x["nguon"].startswith("Thêm"): ws[f"C{r}"].font = F(9, True, "C00000")
                ws.row_dimensions[r].height = cao([(x["ten"], 38), (s, 46)], 22); r += 1
        chon(ws, ["Đồng ý", "Cần sửa", "Bỏ"], [f"E4:E{r-1}"]); ws.freeze_panes = "A4"
    p = ten_file if os.path.isabs(ten_file) else os.path.join(OUT, ten_file); wb.save(p)
    return p, dict(nguong=[hd["B14"].value, hd["B15"].value, hd["B16"].value],
        tep={ws.title: f"xl/worksheets/sheet{i}.xml" for i, ws in enumerate(wb.worksheets, 1)},
        dot={d: dict(cot=L(6 + k), ten=t) for k, (d, t) in enumerate(DOT)},
        lop={g: dict(cuoi=cuoi[g], dong=hang[g]) for g in hang}, tieuChi=hang_tc)

# Học sinh hư cấu, chỉ để xem mẫu khi đã điền.
VD = dict(ten="Học sinh ví dụ (không có thật)", ma="HS000000", dot="Cuối kì I", nam={10: "2025–2026", 11: "2026–2027"}, lop={10: "10A", 11: "11B"}, gv={10: "Giáo viên A", 11: "Giáo viên B"},
  diem={"34745": {"F1": 2.5, "IA1": 3}, "34746": {"IA1": 2}, "34747": {"IA1": 3.5}, "34748": {"IA1": 3.5}, "34760": {"F2": 4, "SE1": 3.5}, "34756": {"IA1": 1.5, "SE1": 2}, "34757": {"SE1": 1.5}, "34749": {"SE1": 3}, "34750": {"SE1": "N"}},
  muc={"11.01": dict(hs="Tốt", gv="Đạt yêu cầu", mt="Giải đúng ít nhất 8/10 phương trình lượng giác cơ bản, ghi đủ các họ nghiệm.", pa="Mỗi tuần làm 5 câu, biểu diễn nghiệm trên đường tròn lượng giác rồi tự đối chiếu.", tg="Tháng 1", kk="Hay thiếu một họ nghiệm khi giải phương trình sin x = m.", td="Đang thực hiện", yk="Em tính giá trị lượng giác chắc. Phần cần sửa là viết đủ họ nghiệm; nộp lại 5 câu đã chữa."),
       "11.02": dict(hs="Xuất sắc", gv="Xuất sắc", td="Đã hoàn thành", yk="Nhận dạng nhanh, trình bày rõ. Em thử thêm bài toán lãi suất."),
       "11.03": dict(hs="Đạt yêu cầu", gv="Tốt", mt="Phân biệt được dạng 0/0 và ∞/∞ trước khi biến đổi.", pa="Lập bảng các dạng vô định, mỗi dạng tự tìm 3 ví dụ.", tg="Tháng 1", td="Đang thực hiện", yk="Em làm tốt hơn mức em tự chọn. Phần hàm số liên tục cần thêm bài để đánh giá."),
       "11.06": dict(hs="Đạt yêu cầu", gv="Đạt yêu cầu", mt="Chứng minh đúng đường thẳng song song với mặt phẳng trong 4/5 bài.", pa="Vẽ lại hình, tô màu đường thẳng nằm trong mặt phẳng trước khi viết lời giải.", tg="Tháng 2", kk="Chưa tìm được đường thẳng trung gian.", td="Chưa thực hiện"),
       "11.07": dict(hs="Đạt yêu cầu", gv="Chưa đạt yêu cầu", mt="Nêu đúng điều kiện hai mặt phẳng song song và áp dụng vào 3 bài hình chóp.", pa="Học lại bài 13, làm lại hai câu sai trong bài cuối kì.", tg="Tháng 1", kk="Nhầm giữa hai đường thẳng cắt nhau và hai đường thẳng bất kì.", td="Đang thực hiện", yk="Gặp thầy cô 15 phút sau giờ học để chữa hai câu sai.")},
  nx={0: {11: "Em làm tốt dãy số và thống kê. Em cần luyện thêm hình học không gian."}, 1: {11: "Học kì I có tiến bộ ở phần thống kê. Học kì II ưu tiên quan hệ song song trước khi sang quan hệ vuông góc."}},
  kh={(11, "Tháng 1"): ["Chữa xong 6 câu hình học sai trong bài cuối kì I trước 25/1.", "Mỗi tuần 3 câu quan hệ song song.", "Nộp bài đúng hạn 4/4 tuần.", None]},
  dtd={10: [6, 6.5, 7, 6.8, 7, 7.2, 7, 7.5, 7.4], 11: [7, 7.2, 7.5, 7.3]})

if __name__ == "__main__":
    if "--web" in sys.argv:   # sinh mẫu cho web: file Excel trống và vị trí từng ô
        goc = os.path.abspath(os.path.join(OUT, "..", ".."))
        _, vi_tri = dung(os.path.join(goc, "public", "mau", "ho-so-nang-luc-toan-thpt.xlsx"))
        with open(os.path.join(goc, "src", "lib", "classroom", "competency", "classPortfolioTemplate.json"), "w", encoding="utf8", newline="\n") as f:
            json.dump(vi_tri, f, ensure_ascii=False, indent=1); f.write("\n")
        print("Da sinh mau cho web")
    else:
        print(dung("Mau-ho-so-nang-luc-Toan-THPT-BAN-NHAP.xlsx", nhap=True)[0]); print(dung("Vi-du-ho-so-da-dien.xlsx", VD)[0])
