# Green Skyline 3D

Nguyên mẫu nghiên cứu WebGIS 3D cho nhà chung cư Green Skyline: liên kết thửa đất → dự án → tòa → tầng → căn hộ → hồ sơ, mỗi trường kèm nguồn và trạng thái xác minh. Không phải hệ thống của cơ quan nhà nước.
Chạy hoàn toàn trên trình duyệt (Three.js, MapLibre GL), không cần máy chủ riêng hay khoá API.

Ảnh vệ tinh © Esri, Maxar, Earthstar Geographics. Bản đồ nền và khối nhà xung quanh © OpenStreetMap contributors (ODbL), OpenFreeMap.

![Thông tin căn trên bản đồ](docs/anh/thong_tin_can.png)

## Các trang

| Trang | Nội dung |
|---|---|
| `index.html` | Trang chủ: tìm căn, chọn thử căn ở tầng 3, lối vào các công việc, tình trạng dữ liệu. |
| `map.html` | Bản đồ 2D: thửa đất, tòa, tầng, căn, các lớp quy hoạch và giá đất. |
| `mo-hinh.html` | Mô hình 3D chi tiết của 4 tòa. |
| `thu-tuc.html` | Thủ tục cấp Giấy chứng nhận lần đầu và đăng ký chuyển nhượng: các bước, danh mục giấy tờ, tính hạn trả. |
| `tien-kiem.html` | Kiểm tra bộ hồ sơ mô phỏng bằng quy tắc cố định và hỏi đáp theo từ khóa (chế độ mock, chưa có mô hình AI). |
| `du-lieu.html` | Nguồn, mức tin cậy và vấn đề chưa xác minh. |

Thêm lớp quy hoạch hoặc giá đất: chép tệp GeoJSON (vùng, WGS84) vào `data/` rồi ghi tên tệp vào `gs-lop-ban-do.js`. Tên các thuộc tính ghi ở đầu tệp đó.

Thanh điều hướng nằm ở mảng `NAV` trong `gs-site.js`. Nội dung thủ tục nằm riêng ở `gs-thu-tuc.js`, khi quy định đổi chỉ sửa tệp này.

Mở thẳng một căn: `mo-hinh.html#T3A.03.05` hoặc `map.html#T3A.03.05` (liên kết cũ dạng `index.html#T3A.03.05` vẫn chạy). Chỉ tầng 3 có mặt bằng nguồn nên chỉ tầng 3 chọn được từng căn.

Thêm `?xem=congkhai` vào địa chỉ trang để mở chế độ công khai. Chế độ này chỉ ẩn thông tin trên giao diện, không phải lớp bảo mật. Mọi tệp trong kho mã đều xem được, nên không đưa hồ sơ thật vào đây.

## Bổ sung thửa đất

`data/parcel.geojson` đang chứa một thửa giả định (`SIM-PARCEL-001`, nét đứt màu tím) do `tools/make_sim_parcel.js` dựng quanh 4 tòa, không phải ranh địa chính. Khi có thửa thật:

1. Thay bằng ranh thửa (hệ tọa độ WGS84) trong `data/parcel.geojson`, mỗi thửa có các thuộc tính `parcel_id`, `map_sheet`, `parcel_no`, `source`, `source_version`, `data_status`.
2. Điền các trường tương ứng ở `PROJECT.parcel` trong `gs-registry.js`.
3. Chạy `node tools/export_registers.js`.

## Chạy thử

Cần mở qua một máy chủ web tĩnh (không mở trực tiếp bằng `file://`), máy có Internet để tải thư viện, nền bản đồ và ảnh vệ tinh.

```bash
python -m http.server 8000
```

Rồi vào http://localhost:8000/.
Có thể bật GitHub Pages cho repo để xem trực tuyến.

## Cấu trúc

```
index.html        trang chủ
mo-hinh.html      mô hình 3D chi tiết (Three.js)
thu-tuc.html      thủ tục cấp Giấy chứng nhận, chuyển nhượng
du-lieu.html      nguồn và phạm vi dữ liệu
gs-site.css/.js   đầu trang, chân trang, kiểu chữ dùng chung
gs-thu-tuc.js     nội dung hai thủ tục, cách tính hạn
map.html          bản đồ 2D (Leaflet)
gs-lop-ban-do.js  khai báo lớp quy hoạch, giá đất
tien-kiem.html    tiền kiểm hồ sơ mô phỏng, hỏi đáp mock
gs-registry.js    mã định danh, nguồn, trạng thái dữ liệu, vấn đề chưa xác minh
gs-data.js        hình học tòa/tầng/căn, hàm tọa độ (sinh từ tools/)
gs-precheck.js    trích trường và bộ quy tắc tiền kiểm
gs-dossiers.js    nạp hồ sơ mô phỏng, bảng thông tin căn
gs-explorer.js    khung chọn Thửa, Tòa, Tầng, Căn dùng chung cho 2D và 3D
gs-map3d.js       lớp Green Skyline cho MapLibre
data/             ranh thửa đất (đang là thửa giả định)
ho_so_mo_phong/   hồ sơ mô phỏng và kết quả mong đợi
img/, docs/anh/   ảnh
tools/            script dựng dữ liệu và kiểm thử
```

## Dựng lại dữ liệu (`tools/`)

Cần Python 3 với `ezdxf`, `shapely`, `numpy`, `pillow`.

1. `extract_units.py <tang3.dxf> <thư mục làm việc>/cad`: tách đường bao toà và ranh căn.
2. `deck_mask.py`: tách ranh sàn tầng 3 từ ảnh mặt bằng cảnh quan.
3. `make_plan2.py <thư mục làm việc>`: ghép vào `gs-data.template.js` và ghi ra `gs-data.js`.

## Thửa mô phỏng xung quanh

`data/thua_mo_phong.geojson` là bản đồ thửa mô phỏng quanh dự án, sinh bằng `tools/make_sim_cadastre.py`, hiển thị bằng `gs-cadastre.js`. Đường và ranh bệnh viện, siêu thị, công viên, nhà thờ, chùa theo OpenStreetMap (© OpenStreetMap contributors, ODbL). Các lô đất ở được chia tự động, chỗ nhiều cây trên ảnh vệ tinh gán CLN. Mã `MP-…` không phải số thửa; loại đất là giả định. Màu theo Thông tư 08/2024/TT-BTNMT, Phụ lục V, mục 9.7.

### Liên kết 2D, 3D và tòa, tầng, căn

`gs-explorer.js` giữ một lựa chọn chung theo chuỗi Thửa → Tòa → Tầng → Căn. Bản đồ 2D và 3D chỉ vẽ lại theo lựa chọn này, nên bấm ở đâu cũng đồng bộ và đổi 2D/3D không mất chỗ đang xem. Mỗi cấp có liên kết riêng: `#thua`, `#T1`, `#T1-15`, `#T1.03.05`. Chỉ tầng 3 có ranh từng căn.
