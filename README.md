# LandXML Preview — Xem LandXML 2D/3D cho cầu đường, khảo sát & hạ tầng

<p align="center">
  <img src="media/icon.png" width="128" height="128" alt="LandXML Preview logo — xem tuyến, bề mặt TIN và điểm khảo sát" />
</p>

<p align="center">
  <img alt="Phiên bản" src="https://img.shields.io/badge/version-0.0.1-blue" />
  <img alt="Giấy phép MIT" src="https://img.shields.io/badge/license-MIT-green" />
  <img alt="VS Code 1.95+" src="https://img.shields.io/badge/VS%20Code-%5E1.95-007ACC" />
  <img alt="Chạy offline" src="https://img.shields.io/badge/offline-100%25-success" />
</p>

**LandXML Preview** là extension VS Code để **mở và xem trực quan tệp LandXML** (`.landxml`, `.xml`) dùng trong **cầu đường, khảo sát địa hình, thiết kế hạ tầng và GIS**: bản đồ mặt bằng 2D cho **tuyến (Alignment)**, **bề mặt TIN 3D**, **thửa đất (Parcel)**, **đường địa hình (PlanFeature)** và **điểm khảo sát (CgPoint)**, kèm cây cấu trúc XML.

Extension chạy **hoàn toàn offline**, không gửi dữ liệu ra ngoài, hỗ trợ giao diện sáng/tối theo theme VS Code và nhận diện đơn vị **mét / VN-2000**, phù hợp với dữ liệu xuất từ **Autodesk Civil 3D, 12d Model, Bentley** và các phần mềm khảo sát – thiết kế khác.

> **English:** LandXML Preview is a lightweight VS Code extension to visualize LandXML files — 2D plan view of alignments, parcels, plan features and COGO points, a 3D TIN surface viewer, and an XML structure tree. 100% offline, theme-aware, and built for civil engineering and land surveying workflows.

---

## Ảnh chụp

### Mặt bằng 2D: tuyến, đường cong, thửa đất, điểm đo

![Mặt bằng 2D LandXML — tuyến đường cong, thửa đất, điểm khảo sát](media/screenshots/2d-plan.png)

### Mô hình bề mặt TIN 3D

![Mô hình TIN 3D — bề mặt địa hình tô màu theo cao độ](media/screenshots/3d-tin.png)

### Tuyến thực tế với Spiral + Curve (xuất từ Planmind)

![Tuyến LandXML với đoạn chuyển tiếp clothoid và đường cong tròn](media/screenshots/alignment-curves.png)

### Theme sáng

![LandXML Preview ở theme sáng của VS Code](media/screenshots/light-theme.png)

---

## Tính năng chính

- **Mặt bằng 2D (Canvas)** — vẽ tuyến **Alignment** gồm `Line`, `Curve` (nội suy cung tròn qua tâm), `Spiral`, `IrregularLine`; **Parcel** có tô màu và diện tích; **PlanFeature**; **CgPoint**.
- **Bề mặt TIN 3D (three.js)** — dựng lưới tam giác từ `Pnts`/`Faces`, tô màu theo cao độ, quay/zoom bằng chuột, bật/tắt lưới tam giác.
- **Cây cấu trúc XML** — thông tin tệp (phiên bản, ngày, dự án, ứng dụng, hệ tọa độ, đơn vị) và danh sách đối tượng có metadata; chọn một mục để tự zoom tới đối tượng.
- **Cập nhật trực tiếp** — sửa XML ở tab khác, preview tự phân tích lại (debounce 150 ms).
- **Tự nhận diện tệp `.xml`** — tệp có nội dung `<LandXML>` được mở bằng preview thay vì editor văn bản (có thể tắt trong Settings).
- **Đọc toạ độ đúng chuẩn LandXML** — thứ tự **Northing, Easting, Elevation** (Bắc trước), không bị lật mô hình.
- **Giao diện theo theme** — sáng/tối, thước tỉ lệ, lưới toạ độ, mũi Bắc, phím tắt `1` / `2` / `F`.
- **Báo lỗi XML thân thiện** — hiển thị `Dòng x, cột y` thay vì đổ nguyên thông báo của trình duyệt.

---

## Bắt đầu nhanh

### Cài từ file `.vsix`

```bash
code --install-extension landxml-preview-0.0.1.vsix
```

### Mở thử dữ liệu mẫu

1. Mở thư mục extension trong VS Code.
2. Mở `samples/demo-road.landxml` (mặc định sẽ vào preview) hoặc `samples/sample.alignments.xml`.
3. Chuyển **2D / 3D** ở góc phải; kéo để pan, lăn chuột để zoom, nhấp đúp để vừa khung.

### Phát triển

```bash
npm install
npm run compile     # build một lần
npm run watch       # build + theo dõi thay đổi
npm run typecheck   # kiểm tra kiểu
npm run vsix        # đóng gói .vsix
```

Nhấn **F5** để chạy Extension Development Host.

---

## Lệnh

| Lệnh | Mô tả |
| --- | --- |
| `LandXML: Mở xem trước` | Mở tệp hiện tại bằng LandXML Preview |
| `LandXML: Mở xem trước sang bên` | Mở preview ở cột bên cạnh để đối chiếu với XML |
| Nút trên thanh editor | Mở nhanh preview cho tệp `.xml` / `.landxml` đang mở |

Phím tắt trong preview: `1` → 2D, `2` → 3D, `F` → vừa khung.

---

## Cài đặt

| Thiết lập | Mặc định | Mô tả |
| --- | --- | --- |
| `landxml.preview.autoOpen` | `true` | Tự mở preview cho tệp `.xml` có nội dung `<LandXML>`. Tắt nếu bạn muốn mở `.xml` bằng editor văn bản và chỉ xem trước khi cần. |

Muốn xem XML gốc: bấm **“Mở XML nguồn”** trong sidebar hoặc chuột phải tệp → **Reopen Editor With… → Text Editor**.

---

## Định dạng hỗ trợ

| Nhóm LandXML | Trạng thái |
| --- | --- |
| `Alignments` — `Line`, `Curve` | ✅ Vẽ chính xác (cung tròn nội suy) |
| `Alignments` — `Spiral`, `IrregularLine` | ⚠️ Xấp xỉ polyline theo điểm đầu–cuối |
| `Surfaces` — TIN (`Pnts`/`Faces`) | ✅ Xem 3D |
| `Parcels` | ✅ 2D + diện tích |
| `PlanFeatures` | ✅ 2D |
| `CgPoints` | ✅ 2D |
| `Profile` / trắc dọc | ❌ Mới đọc PVI, chưa vẽ |
| `PipeNetwork`, `Superelevation` | ❌ Chưa hỗ trợ |
| Đơn vị mét / imperial | ✅ Hiển thị theo khai báo |

---

## Câu hỏi thường gặp

### LandXML là gì?

**LandXML** là định dạng XML mở dùng để trao đổi dữ liệu thiết kế – khảo sát trong xây dựng hạ tầng: tuyến đường, bề mặt địa hình, thửa đất, điểm đo, cống, nền đường… Extension này đọc trực tiếp nội dung LandXML mà không cần phần mềm CAD.

### Làm sao mở file `.xml` bằng LandXML Preview?

Mở tệp `.xml` bất kỳ — nếu nội dung có thẻ `<LandXML>`, extension sẽ tự mở preview. Nếu không tự mở, dùng **Command Palette → “LandXML: Mở xem trước”** hoặc chuột phải → **Open With… → LandXML Preview**.

### Tại sao file `.xml` của tôi vẫn mở bằng editor văn bản?

Kiểm tra `landxml.preview.autoOpen` có đang bật, và tệp có phần tử gốc `<LandXML …>` trong ~50 dòng đầu hay không. Bạn cũng có thể đặt mặc định: chuột phải tệp → **Open With… → LandXML Preview → Set as default**.

### Tọa độ trong LandXML được ghi theo thứ tự nào?

**Northing, Easting, Elevation** — Bắc trước, ngược với thứ tự X/Y thông thường. Extension đọc đúng thứ tự này nên mô hình không bị lật hoặc xoay 90°.

### Extension có gửi dữ liệu lên mạng không?

Không. Mọi phân tích và hiển thị diễn ra cục bộ trong webview; three.js được bundle sẵn, không tải từ CDN.

### File rất lớn có xem được không?

Có thể xem, nhưng tệp TIN hàng trăm nghìn tam giác sẽ cần nhiều RAM/GPU. Cây cấu trúc giới hạn 400 mục mỗi nhóm để giữ phản hồi; phiên bản tương lai sẽ thêm web worker và Level of Detail.

---

## Ghi chú kỹ thuật

- **Thứ tự toạ độ LandXML là Northing, Easting, Elevation** (Bắc trước); parser chuẩn hoá về `{ e, n, z }` nội bộ.
- Webview dùng `DOMParser` của trình duyệt, không cần thư viện XML ở extension host.
- `dist/webview.js` đã bundle three.js → **chạy offline**, không phụ thuộc CDN.
- Extension dùng **Custom Text Editor**, nên dữ liệu vẫn là tệp văn bản gốc: chỉnh sửa, Git, diff đều hoạt động bình thường.

---

## Lộ trình

1. View **trắc dọc (Profile)** và trắc ngang.
2. **Đường đồng mức**, tô màu cao độ, đo khoảng cách/diện tích trên 2D.
3. Chồng **tuyến/thửa lên mô hình 3D**.
4. Đồng bộ chọn đối tượng với vị trí trong tệp XML.
5. Xử lý tệp lớn: **web worker + Level of Detail** cho TIN.
6. Hỗ trợ **PipeNetwork**, **Superelevation**, bảng khối lượng.

---

## Đóng góp

Issues và pull request đều được hoan nghênh. Khi báo lỗi, vui lòng kèm:

- Phiên bản extension và VS Code.
- Tệp LandXML tối giản tái hiện lỗi (che bớt toạ độ nếu cần).
- Ảnh chụp màn hình và thông báo lỗi trong preview.

---

## Giấy phép

[MIT](LICENSE) © 2026 chieund.

**Từ khoá:** LandXML, LandXML viewer, LandXML preview, Civil 3D, 12d Model, TIN surface, terrain, alignment, spiral, clothoid, parcel, COGO point, survey, khảo sát, cầu đường, VN-2000, TCVN, hạ tầng, 3D, VS Code extension.
