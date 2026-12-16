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

Call `compact()` to close all gaps on request.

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

### Grid attributes

| Attribute       | Default   | Description                                                                                 |
| --------------- | --------- | ------------------------------------------------------------------------------------------- |
| `columns`       | `12`      | Number of columns                                                                           |
| `max-row`       | none      | Maximum number of rows. Items that do not fit are not added                                 |
| `min-row`       | `1`       | Minimum number of rows the grid renders, even when empty                                    |
| `editing`       | off       | Makes the items movable and resizable                                                       |
| `labels`        | English   | JSON with the strings to translate, see [Labels](#labels)                                   |
| `stack-below`   | none      | Stacks the items in one column below this width, see [Stacking](#stacking-on-small-screens) |
| `inert-content` | `true`    | Set to `false` to keep item content interactive while editing                               |
| `resize-edges`  | all eight | Edges and corners that get a resize handle, such as `se e s`                                |

### Item attributes

| Attribute                  | Description                                                       |
| -------------------------- | ----------------------------------------------------------------- |
| `data-grid-item`           | Marks a child as an item. Its value is the id, generated if empty |
| `data-x`, `data-y`         | Column and row, starting at 0                                     |
| `data-w`, `data-h`         | Width and height in cells, 1 by default                           |
| `data-min-w`, `data-max-w` | Width limits                                                      |
| `data-min-h`, `data-max-h` | Height limits                                                     |
| `data-locked`              | Cannot be moved or resized, and others cannot push it             |
| `data-no-move`             | Can be resized, not moved                                         |
| `data-no-resize`           | Can be moved, not resized                                         |
| `data-grid-keep`           | On content inside an item: stays interactive while editing        |
| `data-grid-drag`           | On content inside an item: a surface that starts a touch drag     |

Add your own resize handle with `data-grid-handle="resize"` and `data-grid-edge="se"` (or any other edge) inside an item, and the grid adds none of its own.

### Properties

| Property  | Type            | Description                                                                 |
| --------- | --------------- | --------------------------------------------------------------------------- |
| `editing` | `boolean`       | Reflects the `editing` attribute                                            |
| `columns` | `number`        | Reflects the `columns` attribute                                            |
| `labels`  | `object`        | The current strings. Set a partial object to change some                    |
| `items`   | `HTMLElement[]` | Items in reading order, read only                                           |
| `engine`  | `GridEngine`    | The layout engine, read only. Change the layout through the element methods |

### Methods

| Method                           | Description                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `addItem(el)`                    | Adds an element, appending it when it lives elsewhere. Without a position it takes the first free spot |
| `removeItem(el, { removeDOM })`  | Takes an item out of the layout, and out of the DOM unless `removeDOM` is `false`                      |
| `removeAll({ removeDOM })`       | Clears the layout                                                                                      |
| `updateItem(el, { x, y, w, h })` | Moves or resizes an item, pushing others out of the way                                                |
| `compact()`                      | Moves every item up into free space, closing all gaps                                                  |
| `serialize()`                    | Returns the layout in reading order, as `{ id, x, y, w, h }` objects                                   |
| `load(layout)`                   | Applies a saved layout to the items with matching ids                                                  |
| `startMove(el)`                  | Picks an item up and focuses it, as if it was activated                                                |
| `cancel()`                       | Cancels an active move or resize and restores the layout                                               |
| `nodeOf(el)`                     | Returns the layout node of an item                                                                     |

Save and restore a layout:

```js
const grid = document.querySelector("grid-board");

localStorage.setItem("layout", JSON.stringify(grid.serialize()));
grid.load(JSON.parse(localStorage.getItem("layout") ?? "[]"));
```

### Events

All events bubble and are prefixed with `grid:`.

| Event                                | Detail                | When                                     |
| ------------------------------------ | --------------------- | ---------------------------------------- |
| `grid:added`                         | `{ items }`           | Items joined the layout                  |
| `grid:removed`                       | `{ items }`           | Items left the layout                    |
| `grid:change`                        | `{ items }`           | Items moved or resized                   |
| `grid:movestart`, `grid:resizestart` | `{ item }`            | A pointer drag starts                    |
| `grid:moveend`, `grid:resizeend`     | `{ item, cancelled }` | A pointer drag ends                      |
| `grid:pickup`                        | `{ item }`            | An item is picked up with a key or click |
| `grid:drop`                          | `{ item, cancelled }` | A picked up item is dropped              |

`items` holds layout nodes (`{ id, el, x, y, w, h }`), `item` is the element.

```js
grid.addEventListener("grid:change", () => save(grid.serialize()));
```

### Labels

Every announcement and control name can be translated. Pass the strings you want to change, the rest stays English. `%1`, `%2` and `%3` are replaced with the item name, then the row and column, or the width and height.

```html
<grid-board
    labels='{"moved": "%1 verplaatst naar rij %2, kolom %3."}'
></grid-board>
```

The keys are `item`, `roledescription`, `controls`, `moveLeft`, `moveUp`, `moveDown`, `moveRight`, `wider`, `narrower`, `taller`, `shorter`, `instructions`, `pickedUp`, `moved`, `resized`, `dropped` and `cancelled`.

## Styling

The library CSS does layout only. Every selector is wrapped in `:where()`, so any class you add wins.

Set these custom properties on the grid:

| Property                    | Default                          | Description                                                    |
| --------------------------- | -------------------------------- | -------------------------------------------------------------- |
| `--grid-cell-height`        | `5rem`                           | Height of one row, including its share of the gap              |
| `--grid-gap`                | `1rem`                           | Gap between items                                              |
| `--grid-active-shadow`      | `none`                           | Shadow of the item being moved                                 |
| `--grid-placeholder-bg`     | `transparent`                    | Fill of the drop placeholder                                   |
| `--grid-placeholder-stroke` | `currentColor`                   | Dashed border of the drop placeholder                          |
| `--grid-placeholder-radius` | `0`                              | Radius of the placeholder and the cells                        |
| `--grid-cell-stroke`        | `currentColor`                   | Dashed border of the empty cells while editing                 |
| `--grid-cell-opacity`       | `0.2`                            | Opacity of the empty cells                                     |
| `--grid-focus-ring`         | `2px solid currentColor`         | Outline of a focused item or toolbar button                    |
| `--grid-handle-size`        | `24px`                           | Size of the corner handles and toolbar buttons                 |
| `--grid-resize-edge`        | `8px`                            | Thickness of the edge handles                                  |
| `--grid-resize-icon`        | grip lines                       | Mask image of the corner grip, drawn for the south east corner |
| `--grid-resize-icon-size`   | `14px`                           | Size of the corner grip                                        |
| `--grid-resize-icon-inset`  | `4px`                            | Distance of the corner grip from the corner                    |
| `--grid-toolbar-gap`        | `0.5rem`                         | Space between the move and resize buttons                      |
| `--grid-duration`           | `200ms`                          | Duration of the slide animation                                |
| `--grid-easing`             | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Easing of the slide animation                                  |

The resize grips take the text color, so set `color` on `[data-grid-handle="resize"]` to tint them. The south east grip is always visible while editing, the other corners show when an item is hovered or focused.

The grid sets state attributes you can style:

| Selector                     | State                                                      |
| ---------------------------- | ---------------------------------------------------------- |
| `grid-board[editing]`        | Edit mode                                                  |
| `grid-board[data-grid-busy]` | A move or resize is in progress (`pointer` while dragging) |
| `[data-grid-active]`         | The item being moved or resized                            |
| `[data-grid-placeholder]`    | The drop placeholder                                       |
| `[data-grid-cells]`          | The empty cells shown while editing                        |
| `[data-grid-controls]`       | The move and resize toolbar                                |

Items slide to their new place when the layout changes. Set `--grid-duration: 0s` to turn it off. With `prefers-reduced-motion: reduce` nothing slides.

With Tailwind CSS v4, import the grid CSS into a cascade layer. Tailwind utilities live in layers, and unlayered rules always beat layered ones, whatever their specificity.

```css
@import "tailwindcss";
@import "@grimlink/grid-board/grid-board.css" layer(components);
```

### Stacking on small screens

With `stack-below="40rem"`, items stack in one column in reading order when the grid is narrower than that, in view mode only. This is a CSS container query on the grid. A query cannot read an attribute, so the element adds one shared rule per distinct value. You can also write your own `@container` rule instead.

## Demo

See the [live demo on grimlink.com](https://grimlink.com/grid-board/).

## Browser support

Evergreen browsers. Requires CSS grid, `inert` and `:where()`.

## License

MIT, copyright grimlink.
