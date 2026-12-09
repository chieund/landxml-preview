# Phát hành lên VS Code Marketplace

Tài liệu ngắn cho người bảo trì. Không hiển thị trên trang Marketplace.

## 1. Chuẩn bị tài khoản

1. Tạo **publisher** tại <https://marketplace.visualstudio.com/manage> (ví dụ `chieund`).
2. Tạo **Personal Access Token (PAT)** trên Azure DevOps:
   - Organization: bất kỳ organization bạn có quyền.
   - Scopes: **Marketplace → Manage**.
   - Lưu token ở nơi an toàn.

## 2. Kiểm tra metadata trước khi publish

Mở `package.json` và cập nhật cho đúng thực tế:

- `publisher` — phải trùng publisher đã tạo.
- `repository.url`, `bugs.url`, `homepage` — **thay `chieund/landxml-preview` bằng repo GitHub thật của bạn**. vsce dùng URL này để rewrite ảnh trong README; nếu repo không tồn tại, ảnh trên Marketplace sẽ bị 404.
- `version` — tăng theo Semantic Versioning.
- `engines.vscode` — phiên bản VS Code tối thiểu.

Kiểm tra nhanh:

```bash
npm run typecheck
npm run vsix
```

Mở file `.vsix` vừa tạo để xem danh sách tệp có đúng không (icon, README, media…).

## 3. Đăng nhập và publish

```bash
npx @vscode/vsce login chieund
# dán PAT khi được hỏi

npx @vscode/vsce publish
# hoặc publish bản vá / bản phụ
npx @vscode/vsce publish patch
npx @vscode/vsce publish minor
```

Nếu chỉ muốn đóng gói để cài thủ công:

```bash
npm run vsix
code --install-extension landxml-preview-0.0.1.vsix
```

## 4. Checklist trước khi publish

- [ ] `version` đã tăng và `CHANGELOG.md` đã cập nhật.
- [ ] `repository` trỏ đúng repo công khai.
- [ ] `media/icon.png` là PNG ≥ 128×128 (hiện tại 256×256).
- [ ] Ảnh trong `media/screenshots/` tồn tại và đúng đường dẫn trong README.
- [ ] README không còn đường dẫn/placeholder sai.
- [ ] `README.md` có mô tả, tính năng, ảnh chụp, FAQ, giấy phép.
- [ ] `LICENSE` khớp với trường `license`.
- [ ] Đã thử cài từ `.vsix` và mở cả `.landxml` lẫn `.xml`.

## 5. Ảnh trong README

- README dùng đường dẫn tương đối: `media/screenshots/2d-plan.png`.
- Khi có `repository`, vsce tự rewrite sang `https://raw.githubusercontent.com/<owner>/<repo>/<branch>/media/screenshots/...`.
- Nếu không dùng GitHub, có thể truyền URL gốc khi đóng gói:

```bash
npx @vscode/vsce package \
  --baseContentUrl https://your-host/landxml-preview/ \
  --baseImagesUrl https://your-host/landxml-preview/
```

## 6. Open VSX (tuỳ chọn)

Với các bản phân phối VS Code không dùng Marketplace (VSCodium, Gitpod…):

```bash
npx ovsx publish landxml-preview-0.0.1.vsix -p <token>
```

## 7. Ghi chú về kích thước gói

`dist/webview.js` ~522 KB vì đã bundle three.js để chạy offline. Đây là đánh đổi có chủ đích; nếu cần giảm, có thể tách three.js thành chunk tải riêng hoặc dùng bản build gọn hơn.
