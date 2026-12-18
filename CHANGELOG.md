# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

## 0.1.0 - 2026-12-18

Initial release.

### Added

- `<grid-board>` custom element with free placement on a CSS grid, keeping the DOM in reading order
- Drag and resize with mouse, touch or pen, with autoscroll near the top and bottom edges
- Keyboard support to pick up, move and resize items, plus a single pointer alternative to dragging
- Screen reader announcements for every layout change, with translatable labels
- `compact()` to close gaps on request
- Works under a strict Content Security Policy
- Styling through custom properties and state attributes, with recipes for stacking on small screens
- ESM and IIFE builds, each with a minified version, plus TypeScript types
