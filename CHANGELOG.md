# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

## 1.1.1 - 2026-12-21

### Fixed

- A grid connected while hidden, such as inside an element with `display: none`, ignored `stack-below` and never stacked. The width is now read once the grid shows

## 1.1.0 - 2026-12-21

### Added

- `--grid-stack-columns`, to stack in more than one column, where an item of `w="1"` takes part of the row
- `stacked` property and `data-grid-stacked` state, set below the `stack-below` width
- `grid:stackchange` event, which tells when turning a screen ended edit mode

### Changed

- Edit mode is off below the `stack-below` width, as it squeezed every column into a narrow screen
- The stacked layout is plain CSS on `grid-board[data-grid-stacked]`, instead of a container query added through a constructed stylesheet, so it is easy to replace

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
