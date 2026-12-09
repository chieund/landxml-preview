# LandXML Preview — 2D/3D LandXML viewer for civil, survey & infrastructure

<p align="center">
  <img src="media/icon.png" width="128" height="128" alt="LandXML Preview logo — view alignments, TIN surfaces and survey points" />
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-0.0.1-blue" />
  <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-green" />
  <img alt="VS Code 1.95+" src="https://img.shields.io/badge/VS%20Code-%5E1.95-007ACC" />
  <img alt="100% offline" src="https://img.shields.io/badge/offline-100%25-success" />
</p>

**LandXML Preview** is a VS Code extension to **open and visually inspect LandXML files** (`.landxml`, `.xml`) used in **road design, land surveying, infrastructure and GIS**: a 2D plan view for **alignments**, a **3D TIN surface** viewer, plus **parcels**, **plan features**, **survey points (CgPoint)** and a full **XML structure tree**.

The extension runs **completely offline**, sends no data anywhere, follows the VS Code light/dark theme, and understands **metric / VN-2000** data — a natural fit for files exported from **Autodesk Civil 3D, 12d Model, Bentley** and other survey and design tools.

> Lightweight, dependency-free LandXML viewer for VS Code. Open a `.landxml` (or a `.xml` that contains `<LandXML>`) and get instant 2D alignment geometry and an interactive 3D terrain model — no CAD required.

---

## Screenshots

### 2D plan view: alignments, curves, parcels and survey points

![LandXML 2D plan view — curved alignment, parcels and survey points](media/screenshots/2d-plan.png)

### 3D TIN surface model

![3D TIN model — terrain surface colored by elevation](media/screenshots/3d-tin.png)

### Real-world alignment with Spiral + Curve (exported from Planmind)

![LandXML alignment with clothoid transitions and a circular curve](media/screenshots/alignment-curves.png)

### Light theme

![LandXML Preview in the VS Code light theme](media/screenshots/light-theme.png)

---

## Key features

- **2D plan view (Canvas)** — draws **Alignment** geometry including `Line`, `Curve` (circular arcs interpolated through the center point), `Spiral` and `IrregularLine`; **Parcel** areas with fill and computed area; **PlanFeature**; **CgPoint**.
- **3D TIN surface (three.js)** — builds triangle meshes from `Pnts`/`Faces`, colors by elevation, orbit/zoom with the mouse, and toggles the wireframe.
- **XML structure tree** — file header (version, date, project, application, coordinate system, units) and object lists with metadata; click an item to zoom to it.
- **Live updates** — edit the XML in another tab and the preview re-parses automatically (150 ms debounce).
- **Automatic `.xml` detection** — `.xml` files whose content contains `<LandXML>` open in the preview instead of the text editor (can be disabled in Settings).
- **Correct LandXML coordinates** — reads **Northing, Easting, Elevation** order (north first), so models are never flipped.
- **Theme-aware UI** — light/dark, scale bar, coordinate grid, north arrow, keyboard shortcuts `1` / `2` / `F`.
- **Friendly XML errors** — reports `Line x, column y` instead of dumping the raw browser parser error.

---

## Quick start

### Install from a `.vsix`

```bash
code --install-extension landxml-preview-0.0.1.vsix
```

### Try the sample data

1. Open the extension folder in VS Code.
2. Open `samples/demo-road.landxml` (opens in the preview by default) or `samples/sample.alignments.xml`.
3. Switch between **2D / 3D** in the top-right corner; drag to pan, scroll to zoom, double-click to fit.

### Development

```bash
npm install
npm run compile     # one-off build
npm run watch       # build + watch
npm run typecheck   # type check
npm run vsix        # package a .vsix
```

Press **F5** to launch the Extension Development Host.

---

## Commands

| Command | Description |
| --- | --- |
| `LandXML: Open Preview` | Open the current file in LandXML Preview |
| `LandXML: Open Preview to the Side` | Open the preview in a side column next to the XML |
| Editor title button | Quickly open the preview for the current `.xml` / `.landxml` file |

Preview keyboard shortcuts: `1` → 2D, `2` → 3D, `F` → fit.

---

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `landxml.preview.autoOpen` | `true` | Automatically open `.xml` files that contain `<LandXML>` in the preview. Disable it to keep opening `.xml` files in the text editor and preview only on demand. |

To view the raw XML: click **"Open XML source"** in the sidebar, or right-click the file → **Reopen Editor With… → Text Editor**.

---

## Supported content

| LandXML group | Status |
| --- | --- |
| `Alignments` — `Line`, `Curve` | ✅ Drawn accurately (interpolated circular arcs) |
| `Alignments` — `Spiral`, `IrregularLine` | ⚠️ Approximated as a polyline between the start/end points |
| `Surfaces` — TIN (`Pnts`/`Faces`) | ✅ 3D view |
| `Parcels` | ✅ 2D + area |
| `PlanFeatures` | ✅ 2D |
| `CgPoints` | ✅ 2D |
| `Profile` / vertical alignment | ❌ PVI is parsed but not drawn yet |
| `PipeNetwork`, `Superelevation` | ❌ Not supported yet |
| Metric / imperial units | ✅ Shown as declared |

---

## FAQ

### What is LandXML?

**LandXML** is an open XML format for exchanging design and survey data in infrastructure construction: road alignments, terrain surfaces, parcels, survey points, culverts, subgrades and more. This extension reads LandXML directly — no CAD software needed.

### How do I open a `.xml` file with LandXML Preview?

Just open any `.xml` file — if its content contains a `<LandXML>` tag, the extension opens the preview automatically. If it does not, use **Command Palette → "LandXML: Open Preview"** or right-click → **Open With… → LandXML Preview**.

### Why does my `.xml` file still open in the text editor?

Make sure `landxml.preview.autoOpen` is enabled and that the file has a `<LandXML …>` root element within roughly the first 50 lines. You can also set it as default: right-click the file → **Open With… → LandXML Preview → Set as default**.

### In what order does LandXML store coordinates?

**Northing, Easting, Elevation** — north first, the opposite of the usual X/Y order. The extension reads this order correctly, so models are never flipped or rotated by 90°.

### Does the extension send data over the network?

No. All parsing and rendering happen locally in the webview; three.js is bundled, not loaded from a CDN.

### Can it open very large files?

It can, but a TIN with hundreds of thousands of triangles will need a lot of RAM/GPU. The structure tree caps each group at 400 items to stay responsive; a future version will add a web worker and level of detail.

---

## Technical notes

- **LandXML coordinate order is Northing, Easting, Elevation** (north first); the parser normalizes to an internal `{ e, n, z }` convention.
- The webview uses the browser `DOMParser`, so no XML library is needed on the extension host.
- `dist/webview.js` bundles three.js → **works offline**, no CDN dependency.
- The extension is a **Custom Text Editor**, so the underlying file stays plain text: editing, Git and diff all keep working normally.

---

## Roadmap

1. **Profile** (vertical alignment) and cross-section views.
2. **Contours**, elevation shading, and distance/area measurement in 2D.
3. Overlay **alignments/parcels on the 3D model**.
4. Sync object selection with the location in the XML file.
5. Large-file support: **web worker + level of detail** for TIN.
6. Support for **PipeNetwork**, **Superelevation** and quantity tables.

---

## Contributing

Issues and pull requests are welcome. When reporting a bug, please include:

- Extension and VS Code versions.
- A minimal LandXML file that reproduces the issue (coordinates may be masked).
- A screenshot and the error message shown in the preview.

---

## License

[MIT](LICENSE) © 2026 chieund.

**Keywords:** LandXML, LandXML viewer, LandXML preview, Civil 3D, 12d Model, TIN surface, terrain, alignment, spiral, clothoid, parcel, COGO point, survey, VN-2000, TCVN, infrastructure, 3D, VS Code extension.
