# Attributes

The grid and its items are set up with HTML attributes, so a layout works without any script of your own.

## Grid attributes

| Attribute       | Default   | Description                                                                                                                    |
| --------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `columns`       | `12`      | Number of columns                                                                                                              |
| `max-row`       | none      | Maximum number of rows. Items that do not fit are not added                                                                    |
| `min-row`       | `1`       | Minimum number of rows the grid renders, even when empty                                                                       |
| `editing`       | off       | Makes the items movable and resizable                                                                                          |
| `labels`        | English   | JSON with the strings to translate, see [Labels](labels.md)                                                                    |
| `stack-below`   | none      | Stacks the items in one column below this width, and zooms edit mode out, see [Stacking](styling.md#stacking-on-small-screens) |
| `inert-content` | `true`    | Set to `false` to keep item content interactive while editing                                                                  |
| `resize-edges`  | all eight | Edges and corners that get a resize handle, such as `se e s`                                                                   |

## Item attributes

| Attribute                  | Description                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `data-grid-item`           | Marks a child as an item. Its value is the id, generated if empty                                                      |
| `data-x`, `data-y`         | Column and row, starting at 0                                                                                          |
| `data-w`, `data-h`         | Width and height in cells, 1 by default                                                                                |
| `data-min-w`, `data-max-w` | Width limits                                                                                                           |
| `data-min-h`, `data-max-h` | Height limits                                                                                                          |
| `data-locked`              | Cannot be moved or resized, and others cannot push it                                                                  |
| `data-no-move`             | Can be resized, not moved                                                                                              |
| `data-no-resize`           | Can be moved, not resized                                                                                              |
| `data-grid-keep`           | On content inside an item: stays interactive while editing                                                             |
| `data-grid-drag`           | On content inside an item: a surface that starts a touch drag                                                          |
| `data-grid-action`         | On a button inside an item: moves or resizes it one cell, see [Single pointer](keyboard-and-pointer.md#single-pointer) |
| `data-grid-size`           | On a button inside an item: resize to `w` or `wxh` cells                                                               |

Add your own resize handle with `data-grid-handle="resize"` and `data-grid-edge="se"` (or any other edge) inside an item, and the grid adds none of its own.
