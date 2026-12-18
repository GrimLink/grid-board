# Grid Board

[![NPM version](https://img.shields.io/npm/v/@grimlink/grid-board)](https://www.npmjs.com/package/@grimlink/grid-board)
[![NPM Downloads](https://img.shields.io/npm/dt/%40grimlink%2Fgrid-board)](https://www.npmjs.com/package/@grimlink/grid-board)
[![CI](https://img.shields.io/github/actions/workflow/status/GrimLink/grid-board/ci.yml?branch=main&label=CI)](https://github.com/GrimLink/grid-board/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/GrimLink/grid-board?color=%23234)](https://github.com/GrimLink/grid-board/blob/main/LICENSE)

An accessible, framework free custom element for draggable and resizable dashboard grids.

Most dashboard grid libraries are not accessible, including the popular [GridStack](https://gridstackjs.com). Moving and resizing only work with a mouse or touch drag. Layout changes are not announced to screen reader users. There is no single pointer alternative to dragging. Items are placed with absolute positioning, so the DOM order drifts out of sync with the visual order and the layout fights your own CSS.

Grid Board is built from the ground up to fix that. It is inspired by GridStack but shares no code with it.

- Every move and resize works with a keyboard, with a drag, or with single click buttons you mark with `data-grid-action` or `data-grid-size`.
- Every change is announced to screen reader users, in your own language.
- Items are laid out with CSS grid, and the DOM stays in reading order.
- It is a plain custom element, so it works with any framework or none.

## Install

```sh
npm install @grimlink/grid-board
```

```js
import "@grimlink/grid-board";
import "@grimlink/grid-board/grid-board.css";
```

For plain script tags, the IIFE build defines the element and exposes a `GridBoard` global. It never calls `define`, so it is safe on pages that also run an AMD loader such as RequireJS.

```html
<link
    rel="stylesheet"
    href="https://cdn.jsdelivr.net/npm/@grimlink/grid-board@1/dist/grid-board.min.css"
>
<script
    src="https://cdn.jsdelivr.net/npm/@grimlink/grid-board@1/dist/grid-board.iife.min.js"
></script>
```

Every file in `dist` has a minified `.min` version next to it.

## Quick start

```html
<grid-board columns="12" stack-below="40rem">
    <section data-grid-item="sales" data-x="0" data-y="0" data-w="6" data-h="2">
        <h2>Sales</h2>
    </section>
    <section
        data-grid-item="orders"
        data-x="6"
        data-y="0"
        data-w="6"
        data-h="2"
    >
        <h2>Orders</h2>
    </section>
</grid-board>
```

Add the `editing` attribute to make items movable and resizable.

## Docs

- [Keyboard and pointer](docs/keyboard-and-pointer.md), every way to move and resize an item
- [Attributes](docs/attributes.md) of the grid and its items
- [Properties, methods and events](docs/api.md) to script the grid
- [Labels](docs/labels.md) to translate the announcements
- [Styling](docs/styling.md) with custom properties and state attributes

## Demo

See the [live demo on grimlink.com](https://grimlink.com/grid-board/).

## Browser support

Evergreen browsers. Requires CSS grid, `inert` and `:where()`.

## License

MIT, copyright Sean van Zuidam.
