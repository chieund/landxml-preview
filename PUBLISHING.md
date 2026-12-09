# Publishing to the VS Code Marketplace

A short maintainer guide. Not shown on the Marketplace page.

## 1. Prepare your account

1. Create a **publisher** at <https://marketplace.visualstudio.com/manage> (for example `bumkom`).
2. Create a **Personal Access Token (PAT)** on Azure DevOps:
   - Organization: any organization you have access to.
   - Scopes: **Marketplace → Manage**.
   - Store the token somewhere safe.

## 2. Verify metadata before publishing

Open `package.json` and make sure it matches reality:

- `publisher` — must match the publisher you created.
- `repository.url`, `bugs.url`, `homepage` — point these at your real public GitHub repo (currently `chieund/landxml-preview`). vsce uses this URL to rewrite images in the README; if the repo does not exist, images on the Marketplace will 404. The GitHub owner does **not** have to match the Marketplace publisher ID.
- `version` — bump following Semantic Versioning.
- `engines.vscode` — minimum supported VS Code version.

Quick check:

```bash
npm run typecheck
npm run vsix
```

Open the generated `.vsix` to confirm the file list (icon, README, media…).

## 3. Log in and publish

```bash
npx @vscode/vsce login bumkom
# paste the PAT when prompted

npx @vscode/vsce publish
# or publish a patch / minor release
npx @vscode/vsce publish patch
npx @vscode/vsce publish minor
```

If you only want to package for manual installation:

```bash
npm run vsix
code --install-extension landxml-preview-0.0.2.vsix
```

## 4. Pre-publish checklist

- [ ] `version` is bumped and `CHANGELOG.md` is updated.
- [ ] `repository` points to the correct public repo.
- [ ] `media/icon.png` is a PNG ≥ 128×128 (currently 256×256).
- [ ] Images in `media/screenshots/` exist and match the paths in the README.
- [ ] The README has no broken links or placeholders.
- [ ] `README.md` has a description, features, screenshots, FAQ and license.
- [ ] `LICENSE` matches the `license` field.
- [ ] You have installed from the `.vsix` and opened both `.landxml` and `.xml` files.

## 5. README images

- The README uses relative paths: `media/screenshots/2d-plan.png`.
- With `repository` set, vsce rewrites them to `https://raw.githubusercontent.com/<owner>/<repo>/<branch>/media/screenshots/...` automatically.
- If you are not using GitHub, pass base URLs when packaging:

```bash
npx @vscode/vsce package \
  --baseContentUrl https://your-host/landxml-preview/ \
  --baseImagesUrl https://your-host/landxml-preview/
```

## 6. Open VSX (optional)

For VS Code distributions that do not use the Marketplace (VSCodium, Gitpod…):

```bash
npx ovsx publish landxml-preview-0.0.2.vsix -p <token>
```

## 7. Note on package size

`dist/webview.js` is ~522 KB because it bundles three.js so everything runs offline. This is a deliberate trade-off; to shrink it you could split three.js into a lazily loaded chunk or use a slimmer build.
