# Bộ hồ sơ mô phỏng Green Skyline

> MÔ PHỎNG – KHÔNG CÓ GIÁ TRỊ PHÁP LÝ

Bộ này dùng để thử việc quản lý, liên kết và tiền kiểm hồ sơ căn hộ. Không có quy trình mua bán hay chuyển nhượng, không có thông tin cá nhân, con dấu, chữ ký hay mẫu Giấy chứng nhận.

## Danh sách tệp

| Tệp | Nội dung |
|---|---|
| `project_register.json` | Sổ dự án: 4 tòa, nguồn, số căn theo từng nguồn, thửa giả định (số tờ, số thửa để trống), vấn đề chưa xác minh |
| `unit_register.csv` | Sổ căn: 35 căn tầng 3 có hình học trong CAD (T1 12, T2 7, T3A 8, T3B 8) |
| `bo_01_day_du/` | Đủ 3 tài liệu, các trường khớp sổ căn |
| `bo_02_thieu/` | Thiếu phiếu trích mặt bằng, thiếu mã tòa và nguồn bản vẽ |
| `bo_03_mau_thuan/` | Mã căn và diện tích không khớp nhau |
| `expected_results.json` | Kết quả mong đợi của từng bộ |
| `index.json` | Danh mục để trang web nạp các bộ hồ sơ |
| `tham_chieu/` | Tóm tắt số liệu nguồn cho phần hỏi đáp |

## Trường nào có nguồn

| Trường | Căn cứ | Trạng thái |
|---|---|---|
| Ranh căn, diện tích tim tường tầng 3 | `Tang 3.dwg` | Nguồn chưa kiểm tra |
| Số tầng, số căn theo tháp, diện tích khu đất | GPXD 1713/GPXD ngày 09/5/2023, trang 2–4 | Nguồn chưa kiểm tra |
| Tài sản gắn liền với đất (`land_assets` trong sổ dự án) | GPXD 1713, trang 2–4, theo thiết kế được cấp phép | Nguồn chưa kiểm tra |
| Loại đất, phần sở hữu chung và riêng | Chưa có | Thiếu dữ liệu |
| Mã dự án, tòa, tầng, căn (`GSL-...`) | Mã nội bộ của nguyên mẫu | Giả định |
| Vị trí mô hình trên bản đồ | OpenStreetMap, ảnh vệ tinh | Giả định |
| Ranh thửa `SIM-PARCEL-001` | Tự dựng quanh 4 tòa cho đủ 12.030,52 m² | Giả định |
| Số tờ, số thửa | Chưa có bản đồ địa chính | Thiếu dữ liệu |
| Diện tích thông thủy, mặt bằng các tầng khác tầng 3 | Chưa có | Thiếu dữ liệu |
| Mọi tài liệu có mã `SIM-...` | Tự tạo để kiểm thử | Mô phỏng |

Chưa có trường nào đạt mức "Đã đối chiếu nguồn".

## Chạy kiểm thử

```bash
node tools/export_registers.js   # sinh lại sổ dự án và sổ căn từ dữ liệu của web
node tools/run_precheck.js       # chạy 3 bộ và so với expected_results.json
```

## Giới hạn

Lỗi trong bộ 2, bộ 3 và bộ quy tắc do cùng một phía soạn. Kết quả 3/3 chỉ cho thấy chương trình chạy đúng thiết kế, không phải độ chính xác trên hồ sơ thật. Khi đánh giá cho luận văn, nên nhờ người khác cài lỗi.

Tài liệu ở đây là tệp chữ sạch nên chưa thử được OCR.
