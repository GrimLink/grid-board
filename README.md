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

A UMD build covers plain script tags and AMD loaders. It exposes a `GridBoard` global.

```html
<link
    rel="stylesheet"
    href="https://cdn.jsdelivr.net/npm/@grimlink/grid-board/dist/grid-board.min.css"
>
<script
    src="https://cdn.jsdelivr.net/npm/@grimlink/grid-board/dist/grid-board.umd.min.js"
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

## Keyboard and pointer

In edit mode each item is the control itself. It takes focus, is named after its label or first heading, and describes how to use it. Content inside an item is inert while editing, except elements marked `data-grid-keep` (such as a remove button), so each item adds one or two tab stops.

On a focused item:

| Input                | Action                                  |
| -------------------- | --------------------------------------- |
| Arrow keys           | Move one cell                           |
| Shift and arrow keys | Resize by one cell                      |
| Home, End            | Move to the first or last column        |
| Page Up, Page Down   | Move to the top or bottom               |
| Space or Enter       | Pick up, or drop                        |
| Escape               | Cancel a pick up and restore the layout |
| Tab away             | Drop a picked up item in place          |

Moving and resizing work straight away. Picking up is optional: it groups several steps into one move that Escape can undo, and it enables placing by click.

With a mouse or pen:

| Action                 | Result                                                                 |
| ---------------------- | ---------------------------------------------------------------------- |
| Drag an item           | Move it. It stays where you drop it, items it lands on are pushed down |
| Drag an edge or corner | Resize from that side, the opposite side stays in place                |

Touch drags only start from a `data-grid-drag` surface, so the rest of the page still scrolls. Set `resize-edges="se e s"` to pick which edges get a resize handle (all eight by default).

### Placement

Items stay where you put them, and gaps are allowed (GridStack `float: true`). Moving an item onto others pushes them down, and they return to the row they were put on once it moves away again. Removing an item collapses any row it leaves completely empty. Moving up or sideways onto a neighbour only makes it give way once it is half covered, so small pointer movements never shuffle the layout. Arrow keys and the toolbar arrows step one cell and push the same way, and when a neighbour would hold an item back it is pushed down too, so an item never gets stuck.

Call `compact()` to close all gaps on request. Add the `gravity` attribute to make every item float up into free space after each change instead (GridStack `float: false`).

Single pointer, without dragging (WCAG 2.5.7):

| Action                           | Result                                      |
| -------------------------------- | ------------------------------------------- |
| Click an item                    | Pick it up, or drop it when it is picked up |
| Arrow buttons in the toolbar     | Move the picked up item one cell            |
| Wider, narrower, taller, shorter | Resize the picked up item one cell          |
| Click anywhere else in the grid  | Drop the item where it is                   |
| Escape                           | Cancel and restore the layout               |

The toolbar floats over the bottom edge of the picked up item. It lives in the grid rather than in the item, so it is never clipped, however small the item is. Every change is announced in a polite live region.

## Attributes, properties, methods, events

To do.

## Styling

The library CSS does layout only. Every selector is wrapped in `:where()`, so any class you add wins. To do: custom properties and state attributes.

Items slide to their new place when the layout changes. Set `--grid-duration` (default `200ms`) and `--grid-easing` on the grid to tune it, or `--grid-duration: 0s` to turn it off. With `prefers-reduced-motion: reduce` nothing slides.

With Tailwind CSS v4, import the grid CSS into a cascade layer. Tailwind utilities live in layers, and unlayered rules always beat layered ones, whatever their specificity.

```css
@import "tailwindcss";
@import "@grimlink/grid-board/grid-board.css" layer(components);
```

### Stacking on small screens

With `stack-below="40rem"`, items stack in one column in reading order when the grid is narrower than that, in view mode only. This is a CSS container query on the grid. A query cannot read an attribute, so the element adds one shared rule per distinct value. You can also write your own `@container` rule instead.

## Demos

`npm run dev`, then open `/demo/`. The same dashboard is styled once with Fylgja CSS and once with Tailwind CSS.

## GridStack compat adapter

To do.

## Browser support

Evergreen browsers. Requires CSS grid, `inert` and `:where()`.

## License

MIT, copyright grimlink.
