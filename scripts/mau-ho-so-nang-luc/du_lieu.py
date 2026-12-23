# -*- coding: utf-8 -*-
"""Danh sách dòng của mẫu hồ sơ năng lực thống nhất. Mỗi tiêu chí SSM nằm ở đúng một dòng."""
import json, os
SCR = os.path.dirname(os.path.abspath(__file__)) + "/"
_d = json.load(open(SCR + "tieu_chi.json", encoding="utf8"))
LES = json.load(open(SCR + "bai_sgk.json", encoding="utf8"))
LO = {l["loCode"][-5:]: dict(l, khoi=int(g)) for g in _d["los"] for l in _d["los"][g]}
C = {c["id"]: c for g in _d["comps"] for c in _d["comps"][g]}

GIU, MO, WEB, MOI, K12 = "Giữ nguyên mẫu trường", "Mẫu trường, mở rộng cho khớp SSM", "Thêm mới, lấy từ khung trên web", "Thêm mới, cần thầy duyệt câu chữ", "Lấy từ bản lớp 12 đã chỉnh 30/9"

def r(cid, los, nguon=GIU, ten=None, nl=None, muc=None):
    c = C.get(cid, {})
    return dict(id=cid, ten=ten or c["topic"], nl=nl or c["competency"], muc=muc or c["rubric"], los=los.split(), nguon=nguon)

KHUNG = [
 (10, "Đại số", [
  r("g10-tap-hop-va-menh-de", "34344"),
  r("g10-phep-toan-tren-tap-hop", "34345"),
  r("g10-bpt-bac-nhat-hai-an", "34346", MO, nl="Giải bất phương trình, hệ bất phương trình bậc nhất hai ẩn; biểu diễn miền nghiệm và vận dụng vào bài toán thực tiễn"),
  r("g10-ham-so-va-do-thi", "34347", WEB),
  r("g10-ham-so-bac-hai", "34348"),
  r("g10-dau-tam-thuc-bpt-bac-hai", "34349", WEB),
  r("g10-quy-tac-dem-to-hop", "34350", WEB),
  r("g10-nhi-thuc-newton", "34351", WEB)]),
 (10, "Hình học", [
  r("g10-gia-tri-luong-giac-0-180", "34352", WEB),
  r("g10-he-thuc-luong-tam-giac", "34353"),
  r("g10-vecto-va-phep-toan", "34354 34355"),
  r("g10-vecto-mat-phang-toa-do", "34356 34357", WEB, nl="Biểu diễn vectơ bằng tọa độ; dùng tích vô hướng để tính góc và giải các bài toán trên mặt phẳng tọa độ"),
  r("g10-pt-duong-thang", "34358", WEB),
  r("g10-pt-duong-tron", "34359", WEB),
  r("g10-ba-duong-conic", "34360", WEB)]),
 (10, "Thống kê - Xác suất", [
  r("g10-so-gan-dung-sai-so", "34361", MO, ten="Số gần đúng, sai số và các số đặc trưng",
    nl="Tính và giải thích sai số; tính các số đặc trưng đo xu thế trung tâm và mức độ phân tán của mẫu số liệu không ghép nhóm",
    muc=["Giải thích đúng, tính chính xác sai số và các số đặc trưng, nêu được ý nghĩa trong thực tiễn",
         "Tính đúng sai số và các số đặc trưng nhưng giải thích chưa rõ ràng",
         "Hiểu và tính được nhưng còn mắc lỗi nhỏ",
         "Không tính được sai số và các số đặc trưng, hoặc không giải thích được"]),
  r("g10-xac-suat-co-dien", "34362")]),
 (11, "Đại số và Giải tích", [
  r("g11-ham-va-pt-luong-giac", "34745 34746", MO, nl="Tính giá trị lượng giác, vận dụng công thức lượng giác; đọc đồ thị hàm số lượng giác và giải phương trình lượng giác cơ bản"),
  r("g11-day-so-cap-so", "34747 34748"),
  r("g11-gioi-han", "34749 34750", MO, nl="Tính giới hạn của dãy số, hàm số và xét tính liên tục của hàm số"),
  r("g11-ham-mu-va-logarit", "34751 34752 34753 34754", MO, nl="Tính lũy thừa, lôgarit; đọc đồ thị hàm số mũ, hàm số lôgarit; giải phương trình, bất phương trình mũ và lôgarit"),
  r("g11-dao-ham", "34755")]),
 (11, "Hình học", [
  r("g11-duong-thang-mat-phang-kg", "34756", MO, nl="Nhận biết quan hệ giữa đường thẳng và mặt phẳng; giải bài toán hai đường thẳng song song, đường thẳng song song với mặt phẳng"),
  r("g11-quan-he-song-song", "34757", MO, nl="Nhận biết và áp dụng tính chất của hai mặt phẳng song song, phép chiếu song song"),
  r("g11-quan-he-vuong-goc", "34758 34759", MO, nl="Nhận biết và áp dụng quan hệ vuông góc; tính góc, khoảng cách và thể tích")]),
 (11, "Thống kê và Xác suất", [
  r("g11-phan-tich-du-lieu", "34760"),
  r("g11-xac-suat-co-dien-quy-tac", "34761 34762 34763", MO, nl="Nhận biết biến cố hợp, giao, độc lập; vận dụng công thức cộng và công thức nhân xác suất")]),
 (11, "Thực hành và trải nghiệm", [
  dict(ten="Hoạt động thực hành và trải nghiệm", nl="Vận dụng kiến thức Toán để hoàn thành một nhiệm vụ thực hành, dự án hoặc hoạt động trải nghiệm", los=["34764"], nguon=MOI,
    muc=["Tự xây dựng phương án, dùng đúng dữ liệu, giải thích rõ kết quả và nêu được hạn chế",
         "Hoàn thành đúng nhiệm vụ và trình bày được kết quả, còn thiếu phần nhận xét",
         "Hoàn thành phần chính khi có hướng dẫn, còn sai sót nhỏ",
         "Chưa hoàn thành nhiệm vụ hoặc chưa biết dùng kiến thức nào"])]),
 (12, "Đại số và Giải tích", [
  dict(id="g12-khao-sat-ham-so", ten=C["g12-khao-sat-ham-so"]["topic"], los="34383 34384 34385 34386 34387".split(), nguon=K12,
    nl="Khảo sát hàm số; xét đơn điệu, cực trị, giá trị lớn nhất, giá trị nhỏ nhất, tiệm cận và khai thác đồ thị",
    muc=["Vận dụng chính xác đạo hàm để khảo sát và giải bài toán thực tiễn, bài toán phối hợp nhiều dữ kiện",
         "Khảo sát đúng hàm số và giải được các bài toán chuẩn",
         "Thực hiện được quy trình cơ bản nhưng còn lỗi tính toán hoặc lập luận",
         "Chưa nắm quy trình khảo sát hoặc chưa xác định đúng các yếu tố của đồ thị"]),
  r("g12-nguyen-ham-tich-phan", "34388", MO, nl="Tính nguyên hàm và tích phân bằng bảng nguyên hàm và các phép biến đổi phù hợp",
    muc=["Tính linh hoạt nguyên hàm, tích phân của biểu thức phức hợp và giải thích được phương pháp",
         "Tính đúng các nguyên hàm, tích phân chuẩn và bài toán biến đổi quen thuộc",
         "Nhận biết được dạng nhưng còn sai công thức hoặc biến đổi",
         "Chưa nhận ra dạng nguyên hàm hoặc áp dụng sai công thức cơ bản"]),
  r("g12-ung-dung-tich-phan", "34389", MO, nl="Vận dụng tích phân để tính diện tích, thể tích và giải bài toán thực tiễn"),
  ]),
 (12, "Vectơ và phương pháp tọa độ trong không gian", [
  dict(id="g12-toa-do-khong-gian", ten="Vectơ và hệ tọa độ trong không gian", los="34390 34391 34392".split(), nguon=K12,
    nl="Biểu diễn tọa độ điểm, vectơ; thực hiện các phép toán vectơ và vận dụng trong không gian",
    muc=["Vận dụng linh hoạt tọa độ và vectơ để giải bài toán hình học không gian tổng hợp",
         "Tính đúng tọa độ và giải được các bài toán chuẩn",
         "Hiểu khái niệm nhưng còn lỗi dấu, công thức hoặc biến đổi tọa độ",
         "Chưa xác định đúng tọa độ hoặc quan hệ vectơ cơ bản"]),
  dict(id="g12-pt-mat-phang", ten="Phương trình mặt phẳng", los=["34393"], nguon=K12,
    nl="Thiết lập và khai thác phương trình mặt phẳng; tính khoảng cách, xét vị trí tương đối",
    muc=["Giải chính xác bài toán tổng hợp về mặt phẳng, khoảng cách và quan hệ trong không gian",
         "Lập đúng phương trình mặt phẳng và giải được bài toán chuẩn",
         "Nắm dạng cơ bản nhưng còn nhầm vectơ pháp tuyến hoặc điểm đi qua",
         "Chưa lập được phương trình mặt phẳng trong trường hợp cơ bản"]),
  dict(id="g12-pt-duong-thang", ten="Phương trình đường thẳng", los="34394 34395".split(), nguon=K12,
    nl="Thiết lập phương trình đường thẳng; xét vị trí tương đối và tính góc trong không gian",
    muc=["Vận dụng linh hoạt các dạng phương trình và quan hệ giữa đường thẳng với mặt phẳng",
         "Lập đúng phương trình đường thẳng và giải được bài toán chuẩn",
         "Hiểu dạng phương trình nhưng còn lỗi chọn vectơ chỉ phương hoặc tham số",
         "Chưa thiết lập được phương trình đường thẳng trong trường hợp cơ bản"]),
  dict(id="g12-pt-mat-cau", ten="Phương trình mặt cầu", los=["34396"], nguon=K12,
    nl="Xác định tâm, bán kính; lập phương trình mặt cầu và vận dụng quan hệ hình học liên quan",
    muc=["Giải chính xác bài toán tổng hợp giữa mặt cầu với mặt phẳng, đường thẳng",
         "Xác định đúng tâm, bán kính và lập được phương trình mặt cầu",
         "Nắm dạng cơ bản nhưng còn lỗi hoàn thành bình phương hoặc xác định bán kính",
         "Chưa nhận dạng hoặc chưa lập được phương trình mặt cầu cơ bản"])]),
 (12, "Thống kê và Xác suất", [
  dict(id="g12-phan-tich-du-lieu", ten="Các số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm", los=["34397"], nguon=K12,
    nl="Tính và giải thích khoảng biến thiên, khoảng tứ phân vị, phương sai, độ lệch chuẩn",
    muc=["Tính chính xác, so sánh nhiều mẫu và diễn giải ý nghĩa trong bối cảnh thực tiễn",
         "Tính đúng các số đặc trưng và giải thích được ý nghĩa cơ bản",
         "Nắm công thức nhưng còn lỗi xác định nhóm, giá trị đại diện hoặc tính toán",
         "Chưa xác định đúng công thức hoặc chưa hiểu ý nghĩa các số đặc trưng"]),
  dict(id="g12-xac-suat-dieu-kien-bayes", ten="Xác suất có điều kiện, xác suất toàn phần và công thức Bayes", los="34398 34399".split(), nguon=K12,
    nl="Tính xác suất có điều kiện; vận dụng công thức nhân, xác suất toàn phần và Bayes",
    muc=["Mô hình hóa đúng tình huống, chọn công thức phù hợp và giải chính xác bài toán nhiều bước",
         "Giải đúng các bài toán chuẩn về xác suất có điều kiện, toàn phần, Bayes",
         "Hiểu công thức nhưng còn nhầm điều kiện, biến cố hoặc sơ đồ",
         "Chưa phân biệt được xác suất có điều kiện và các công thức liên quan"])]),
 (12, "Ôn thi tốt nghiệp THPT", [
  dict(ten="Ôn tập liên kết kiến thức theo chuyên đề", los=[], nguon=K12,
    nl="Kết nối kiến thức lớp 12 với nền tảng lớp 10 và 11 để xử lí bài toán tổng hợp",
    muc=["Nhận diện nhanh kiến thức liên quan, chọn cách giải tối ưu và giải thích rõ",
         "Kết nối đúng các kiến thức cần thiết trong bài toán tổng hợp quen thuộc",
         "Nhận diện được một phần nhưng cần gợi ý để kết nối kiến thức",
         "Học rời rạc, khó xác định kiến thức nền cần dùng"]),
  dict(ten="Luyện đề theo cấu trúc thi tốt nghiệp THPT", los=[], nguon=K12,
    nl="Vận dụng kiến thức toàn chương trình, quản lí thời gian và kiểm soát lỗi trong bài thi",
    muc=["Hoàn thành đề đúng chiến lược, ổn định điểm mục tiêu và tự phân tích lỗi sau mỗi đề",
         "Hoàn thành phần lớn câu theo mục tiêu và kiểm soát thời gian tương đối tốt",
         "Đạt một phần mục tiêu nhưng còn bỏ sót câu cơ bản hoặc phân bổ thời gian chưa hợp lí",
         "Chưa có chiến lược làm đề ổn định, mất điểm nhiều ở câu nền tảng"])]),
]
NGAN = {"34344":"Mệnh đề","34345":"Tập hợp","34346":"Bất phương trình bậc nhất hai ẩn","34347":"Hàm số và đồ thị","34348":"Hàm số bậc hai","34349":"Bất phương trình bậc hai","34350":"Quy tắc đếm, tổ hợp","34351":"Nhị thức Newton","34352":"Giá trị lượng giác","34353":"Hệ thức lượng trong tam giác","34354":"Khái niệm vectơ","34355":"Các phép toán vectơ","34356":"Tọa độ vectơ","34357":"Tích vô hướng","34358":"Phương trình đường thẳng","34359":"Phương trình đường tròn","34360":"Ba đường conic","34361":"Số gần đúng và số đặc trưng","34362":"Xác suất cổ điển",
"34745":"Giá trị, công thức và hàm số lượng giác","34746":"Phương trình lượng giác","34747":"Dãy số","34748":"Cấp số cộng, cấp số nhân","34749":"Giới hạn","34750":"Hàm số liên tục","34751":"Lũy thừa","34752":"Lôgarit","34753":"Hàm số mũ, hàm số lôgarit","34754":"Phương trình, bất phương trình mũ và lôgarit","34755":"Đạo hàm","34756":"Đường thẳng song song, đường thẳng và mặt phẳng","34757":"Hai mặt phẳng song song","34758":"Quan hệ vuông góc và góc","34759":"Khoảng cách, thể tích","34760":"Mẫu số liệu ghép nhóm","34761":"Biến cố hợp, giao, độc lập","34762":"Công thức cộng xác suất","34763":"Công thức nhân xác suất","34764":"Thực hành và trải nghiệm",
"34383":"Đồng biến, nghịch biến","34384":"Cực trị","34385":"Giá trị lớn nhất, nhỏ nhất","34386":"Tiệm cận","34387":"Khảo sát và vẽ đồ thị","34388":"Nguyên hàm, tích phân","34389":"Ứng dụng tích phân","34390":"Vectơ trong không gian","34391":"Hệ trục tọa độ","34392":"Phép toán vectơ theo tọa độ","34393":"Phương trình mặt phẳng","34394":"Phương trình đường thẳng","34395":"Góc trong không gian","34396":"Phương trình mặt cầu","34397":"Mức độ phân tán","34398":"Xác suất có điều kiện","34399":"Xác suất toàn phần, Bayes"}
_i = {}
for g, _, rows in KHUNG:
    for x in rows:
        _i[g] = _i.get(g, 0) + 1
        x["ma"] = f"{g}.{_i[g]:02d}"
if __name__ == "__main__":
    used = [l for _, _, rs in KHUNG for x in rs for l in x["los"]]
    assert sorted(used) == sorted(LO) and len(used) == len(set(used)) == 56 and set(NGAN) == set(LO)
    for g, _, rs in KHUNG:
        for x in rs:
            assert len(x["muc"]) == 4 and all(LO[l]["khoi"] == g for l in x["los"]), x["ten"]
    assert all(x["id"] in C for _, _, rs in KHUNG for x in rs if x.get("id"))
    print("Du 56 tieu chi, moi tieu chi mot dong. So dong:", _i, sum(_i.values()))
