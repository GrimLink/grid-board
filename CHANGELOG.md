# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

### Added

- `--grid-zoom` custom property, set while zoomed out, so controls can keep their full size

### Changed

- Below the `stack-below` width, edit mode zooms the grid out instead of squeezing its columns, so items keep their wide screen shape

### Fixed

- Dragging and the slide animation in a zoomed grid

## 1.0.1 - 2026-12-18

### Added

- `data-grid-action` and `data-grid-size` buttons, to move and resize an item with a single click

### Removed

- Picking an item up with Space, Enter or a click, and the move and resize toolbar that came with it. Enter, Space and Escape are left to the page again, so it can use them to save or cancel an edit

## 1.0.0 - 2026-12-18

First stable release. The API is now covered by semantic versioning.

### Changed

- Releases are published through GitHub Actions with npm provenance

## 0.1.0 - 2026-12-18

Initial release 🎉
