# Changelog

All notable changes to the **LandXML Preview** extension are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/).

## [0.0.2] — 2026-12-10

### Changed

- Full English UI: toolbar, sidebar tree, status bar, error messages and command titles.
- English documentation: `README.md` (SEO-focused for the Marketplace), `CHANGELOG.md`, `PUBLISHING.md` and the extension description/settings.
- Numbers now use `en-US` formatting (decimal point).
- Regenerated the sample dataset and all screenshots in English.

## [0.0.1] — 2026-12-10

### Added

- Custom editor for `*.landxml` (default) and `*.xml` (via *Open With…*).
- 2D plan view: Alignment (`Line`, `Curve`, `Spiral`, `IrregularLine`), Parcel, PlanFeature, CgPoint.
- **3D TIN surface** view powered by three.js, colored by elevation, with a wireframe toggle.
- XML structure tree with file info, units and coordinate system; click an object to zoom to it.
- Live updates while editing the file (150 ms debounce).
- Auto-detects `<LandXML>` content in `.xml` files and opens the preview (setting `landxml.preview.autoOpen`).
- Reads coordinates in the correct LandXML order: Northing – Easting – Elevation.
- Theme-aware UI, scale bar, coordinate grid, north arrow.
- Line/column XML error reporting.

### Notes

- `Spiral` and `IrregularLine` are currently approximated as polylines.
- Profile drawing, PipeNetwork and Superelevation are not yet supported.
