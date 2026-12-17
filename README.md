# grid-board

An accessible, framework free custom element for draggable and resizable dashboard grids.

## Why

grid-board is inspired by [GridStack](https://gridstackjs.com). It shares no code with it.

It was built from the ground up because GridStack is not accessible. Moving and resizing only work with a mouse or touch drag, layout changes are not announced to screen reader users, there is no single pointer alternative to dragging, and items are placed with absolute positioning, which leaves the DOM order out of sync with the visual order and fights your own CSS.

grid-board lays items out with CSS grid, keeps the DOM in reading order, and can be fully operated with a keyboard or with single clicks.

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
    href="https://cdn.jsdelivr.net/npm/@grimlink/grid-board/dist/grid-board.min.css"
>
<script
    src="https://cdn.jsdelivr.net/npm/@grimlink/grid-board/dist/grid-board.iife.min.js"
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
- [Labels](docs/labels.md) to translate the announcements and controls
- [Styling](docs/styling.md) with custom properties and state attributes

## Demo

See the [live demo on grimlink.com](https://grimlink.com/grid-board/).

## Browser support

Evergreen browsers. Requires CSS grid, `inert` and `:where()`.

## License

MIT, copyright grimlink.
