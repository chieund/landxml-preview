# Changelog

Mọi thay đổi đáng chú ý của extension **LandXML Preview** được ghi ở đây.

Định dạng dựa trên [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/) và tuân theo [Semantic Versioning](https://semver.org/lang/vi/).

## [0.0.1] — 2026-12-10

### Thêm mới

- Custom editor cho `*.landxml` (mặc định) và `*.xml` (qua *Open With…*).
- Bản đồ mặt bằng 2D: Alignment (`Line`, `Curve`, `Spiral`, `IrregularLine`), Parcel, PlanFeature, CgPoint.
- Xem bề mặt **TIN 3D** bằng three.js, tô màu theo cao độ, bật/tắt lưới tam giác.
- Cây cấu trúc XML kèm thông tin tệp, đơn vị, hệ tọa độ; chọn đối tượng để zoom.
- Cập nhật trực tiếp khi sửa tệp (debounce 150 ms).
- Tự nhận diện nội dung `<LandXML>` trong tệp `.xml` và mở preview (thiết lập `landxml.preview.autoOpen`).
- Đọc toạ độ đúng chuẩn LandXML: Northing – Easting – Elevation.
- Giao diện theo theme sáng/tối, thước tỉ lệ, lưới toạ độ, mũi Bắc.
- Báo lỗi XML theo dòng/cột.

### Ghi chú

- `Spiral` và `IrregularLine` hiện được xấp xỉ bằng polyline.
- Chưa hỗ trợ vẽ trắc dọc, PipeNetwork và Superelevation.
