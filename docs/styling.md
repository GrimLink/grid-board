# Styling

The library CSS does layout only. Every selector is wrapped in `:where()`, so any class you add wins.

## Custom properties

Set these custom properties on the grid:

| Property                    | Default                          | Description                                                               |
| --------------------------- | -------------------------------- | ------------------------------------------------------------------------- |
| `--grid-cell-height`        | `5rem`                           | Height of one row, including its share of the gap                         |
| `--grid-gap`                | `1rem`                           | Gap between items                                                         |
| `--grid-stack-columns`      | `1`                              | Columns of the stacked layout, see [Stacking](#stacking-on-small-screens) |
| `--grid-active-shadow`      | `none`                           | Shadow of the item being moved                                            |
| `--grid-placeholder-bg`     | `transparent`                    | Fill of the drop placeholder                                              |
| `--grid-placeholder-stroke` | `currentColor`                   | Dashed border of the drop placeholder                                     |
| `--grid-placeholder-radius` | `0`                              | Radius of the placeholder and the cells                                   |
| `--grid-cell-stroke`        | `currentColor`                   | Dashed border of the empty cells while editing                            |
| `--grid-cell-opacity`       | `0.2`                            | Opacity of the empty cells                                                |
| `--grid-focus-ring`         | `2px solid currentColor`         | Outline of a focused item                                                 |
| `--grid-handle-size`        | `24px`                           | Size of the corner handles                                                |
| `--grid-resize-edge`        | `8px`                            | Thickness of the edge handles                                             |
| `--grid-resize-icon`        | grip lines                       | Mask image of the corner grip, drawn for the south east corner            |
| `--grid-resize-icon-size`   | `14px`                           | Size of the corner grip                                                   |
| `--grid-resize-icon-inset`  | `4px`                            | Distance of the corner grip from the corner                               |
| `--grid-duration`           | `200ms`                          | Duration of the slide animation                                           |
| `--grid-easing`             | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Easing of the slide animation                                             |

The resize grips take the text color, so set `color` on `[data-grid-handle="resize"]` to tint them. The south east grip is always visible while editing, the other corners show when an item is hovered or focused.

## State attributes

The grid sets state attributes you can style:

| Selector                        | State                                                      |
| ------------------------------- | ---------------------------------------------------------- |
| `grid-board[editing]`           | Edit mode                                                  |
| `grid-board[data-grid-busy]`    | A pointer drag is in progress                              |
| `grid-board[data-grid-stacked]` | Narrower than the `stack-below` width, so edit mode is off |
| `[data-grid-active]`            | The item being moved or resized                            |
| `[data-grid-placeholder]`       | The drop placeholder                                       |
| `[data-grid-cells]`             | The empty cells shown while editing                        |

## Motion

Items slide to their new place when the layout changes. Set `--grid-duration: 0s` to turn it off. With `prefers-reduced-motion: reduce` nothing slides.

## Tailwind CSS

With Tailwind CSS v4, import the grid CSS into a cascade layer. Tailwind utilities live in layers, and unlayered rules always beat layered ones, whatever their specificity.

```css
@import "tailwindcss";
@import "@grimlink/grid-board/grid-board.css" layer(components);
```

## Stacking on small screens

`stack-below` sets the narrowest width the full layout and edit mode need. With `stack-below="40rem"`, the grid gets `data-grid-stacked` when its content box is narrower than that, and the items flow in reading order in one column.

Stacked items keep their row span, so each one is still `h` cells tall.

Set `--grid-stack-columns` for more than one column. Each item spans its own width up to that count, so with `2` an item of `w="1"` takes half the row and wider items the full row:

```css
grid-board {
    --grid-stack-columns: 2;
}
```

To use two columns only once a stacked row has room for them, set it from a container query on a parent of the grid:

```css
.dashboard {
    container-type: inline-size;
}

@container (inline-size >= 24rem) {
    grid-board {
        --grid-stack-columns: 2;
    }
}
```

The stacked layout is plain CSS on `grid-board[data-grid-stacked]`, so you can replace it with your own.

### Editing on small screens

Moving and resizing need the cells, so edit mode is off while the grid is stacked. Setting `editing` then does nothing. Hide your edit button with the `data-grid-stacked` state:

```css
.dashboard:has(grid-board[data-grid-stacked]) .edit-button {
    display: none;
}
```

When the grid gets narrower while editing, for example when a phone is turned, edit mode ends with the layout as it is. `grid:stackchange` tells you, so you can explain why:

```js
grid.addEventListener("grid:stackchange", (event) => {
    if (event.detail.endedEditing) {
        showMessage("Editing is available on wider screens");
    }
});
```

### Stacking with content height

To let stacked items take the height of their content, switch the rows to `auto` and drop the row span:

```css
grid-board[data-grid-stacked] {
    grid-template-rows: none;
    grid-auto-rows: auto;
}

grid-board[data-grid-stacked] > [data-grid-item] {
    grid-row: auto;
}
```

## Content Security Policy

The grid needs no `unsafe-inline` for scripts or styles. It positions items through the CSSOM (`style.setProperty`), which a `style-src` policy does not block.

The default resize grip is a `data:` SVG used as a mask, so it needs `img-src data:`. Under a stricter `img-src`, set `--grid-resize-icon` to an image from your own origin, or to a gradient:

```css
grid-board {
    --grid-resize-icon: linear-gradient(
        135deg,
        transparent 56%,
        #000 0 62%,
        transparent 0 75%,
        #000 0 81%,
        transparent 0
    );
}
```
