# Green Skyline 3D

Mô hình 3D dự án căn hộ Green Skyline (Dĩ An, Bình Dương): quản lý tầng và căn hộ trên web.
Chạy hoàn toàn trên trình duyệt (Three.js, MapLibre GL), không cần máy chủ riêng hay khoá API.

Ảnh vệ tinh © Esri, Maxar, Earthstar Geographics. Bản đồ nền và khối nhà xung quanh © OpenStreetMap contributors (ODbL), OpenFreeMap.

![Bản đồ 3D](docs/anh/shophouse_ban_do.png)

## Hai trang

| Trang | Nội dung |
|---|---|
| `index.html` | Trình xem chi tiết (Three.js): 4 toà T1, T2, T3A, T3B, khối đế shophouse, sân cảnh quan tầng 3, cầu nối tầng 20, nền ảnh vệ tinh và khối nhà 3D xung quanh (tải trực tiếp từ vector tile OpenFreeMap, bán kính ~1,3 km). Bấm toà → tầng → căn để xem và sửa trạng thái. |
| `map.html` | Bản đồ 3D (MapLibre + OpenFreeMap): mô hình đặt đúng vị trí thật, bấm tầng để xem mặt bằng, bấm căn để xem thông tin, mở trình xem chi tiết trong khung nổi. |

Mở thẳng một căn: `index.html#T3A.12.05`.

## Chạy thử

Cần mở qua một máy chủ web tĩnh (không mở trực tiếp bằng `file://`), máy có Internet để tải thư viện, nền bản đồ và ảnh vệ tinh.

```bash
python -m http.server 8000
```

Rồi vào http://localhost:8000/ (trình xem) hoặc http://localhost:8000/map.html (bản đồ).
Có thể bật GitHub Pages cho repo để xem trực tuyến.

## Cấu trúc

```
index.html      trình xem chi tiết (Three.js, tải từ unpkg)
map.html        trang bản đồ 3D độc lập
gs-data.js      số liệu toà/tầng/căn, đường bao CAD, hàm toạ độ (sinh từ tools/)
gs-map3d.js     lớp Green Skyline cho bản đồ MapLibre (dùng được trong trang bản đồ khác: GSMap3D.attach(map, maplibregl))
img/            ảnh mặt bằng cảnh quan tầng 3 (nền trong suốt)
docs/anh/       ảnh chụp màn hình
tools/          script Python dựng lại gs-data.js từ bản vẽ CAD và ảnh mặt bằng
```

## Dựng lại dữ liệu (`tools/`)

Cần Python 3 với `ezdxf`, `shapely`, `numpy`, `pillow`.

1. `extract_units.py <tang3.dxf> <thư mục làm việc>/cad`: tách đường bao toà và ranh căn.
2. `deck_mask.py`: tách ranh sàn tầng 3 từ ảnh mặt bằng cảnh quan.
3. `make_plan2.py <thư mục làm việc>`: ghép vào `gs-data.template.js` và ghi ra `gs-data.js`.
