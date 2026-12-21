# Styling

The library CSS does layout only. Every selector is wrapped in `:where()`, so any class you add wins.

## Custom properties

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
| `--grid-focus-ring`         | `2px solid currentColor`         | Outline of a focused item                                      |
| `--grid-handle-size`        | `24px`                           | Size of the corner handles                                     |
| `--grid-resize-edge`        | `8px`                            | Thickness of the edge handles                                  |
| `--grid-resize-icon`        | grip lines                       | Mask image of the corner grip, drawn for the south east corner |
| `--grid-resize-icon-size`   | `14px`                           | Size of the corner grip                                        |
| `--grid-resize-icon-inset`  | `4px`                            | Distance of the corner grip from the corner                    |
| `--grid-duration`           | `200ms`                          | Duration of the slide animation                                |
| `--grid-easing`             | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Easing of the slide animation                                  |

The resize grips take the text color, so set `color` on `[data-grid-handle="resize"]` to tint them. The south east grip is always visible while editing, the other corners show when an item is hovered or focused.

## State attributes

The grid sets state attributes you can style:

| Selector                     | State                               |
| ---------------------------- | ----------------------------------- |
| `grid-board[editing]`        | Edit mode                           |
| `grid-board[data-grid-busy]` | A pointer drag is in progress       |
| `[data-grid-active]`         | The item being moved or resized     |
| `[data-grid-placeholder]`    | The drop placeholder                |
| `[data-grid-cells]`          | The empty cells shown while editing |

## Motion

Items slide to their new place when the layout changes. Set `--grid-duration: 0s` to turn it off. With `prefers-reduced-motion: reduce` nothing slides.

## Tailwind CSS

With Tailwind CSS v4, import the grid CSS into a cascade layer. Tailwind utilities live in layers, and unlayered rules always beat layered ones, whatever their specificity.

```css
@import "tailwindcss";
@import "@grimlink/grid-board/grid-board.css" layer(components);
```

## Stacking on small screens

With `stack-below="40rem"`, items stack in one column in reading order when the grid is narrower than that. This is a CSS container query on the grid. A query cannot read an attribute, so the element adds one shared rule per distinct value.

Stacked items keep their row span, so each one is still `h` cells tall.

### Editing on small screens

Edit mode never stacks, as moving and resizing need the cells. Below the `stack-below` width, the grid is instead laid out at that width while editing and zoomed out to fit, so each item looks like a small copy of its wide screen version. The zoom follows the grid width, so turning a phone while editing just rescales it. Keep the value at or below any `max-inline-size` of the grid.

While zoomed, the grid sets `--grid-zoom` to the zoom factor. The resize grips undo it, so they keep their full size. Do the same for your own controls inside the items:

```css
.item-actions {
    zoom: calc(1 / var(--grid-zoom, 1));
}
```

To not allow editing on small screens at all, hide the button that turns on edit mode, and turn it off when the screen gets narrow while editing:

```js
const narrow = matchMedia("(width < 40rem)");

narrow.addEventListener("change", () => {
    if (narrow.matches) grid.editing = false;
});
```

### Stacking with content height

To let stacked items take the height of their content, add your own rule next to `stack-below`. The grid rows have to switch to `auto`, and a container query cannot restyle its own container, so put the query on a parent of the grid. Your rule is more specific than the built in one, so it wins, while `stack-below` still zooms edit mode:

```css
.dashboard {
    container-type: inline-size;
}

@container (inline-size < 40rem) {
    grid-board:not([editing]) {
        grid-template-rows: none;
        grid-auto-rows: auto;
    }

    grid-board:not([editing]) > [data-grid-item] {
        grid-column: 1 / -1;
        grid-row: auto;
    }
}
```

Items then stack in reading order and ignore their `h`.

## Content Security Policy

The grid needs no `unsafe-inline` for scripts or styles. It positions items through the CSSOM (`style.setProperty`) and adds the `stack-below` rule through a constructed stylesheet, and a `style-src` policy blocks neither.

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
