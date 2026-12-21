# Properties, methods and events

Script the grid through its properties and methods, and follow every change with its events.

## Properties

| Property  | Type            | Description                                                                                          |
| --------- | --------------- | ---------------------------------------------------------------------------------------------------- |
| `editing` | `boolean`       | Reflects the `editing` attribute                                                                     |
| `stacked` | `boolean`       | Whether the grid is narrower than its `stack-below` width, read only. Edit mode is off while stacked |
| `columns` | `number`        | Reflects the `columns` attribute                                                                     |
| `labels`  | `object`        | The current strings. Set a partial object to change some                                             |
| `items`   | `HTMLElement[]` | Items in reading order, read only                                                                    |
| `engine`  | `GridEngine`    | The layout engine, read only. Change the layout through the element methods                          |

## Methods

| Method                           | Description                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `addItem(el)`                    | Adds an element, appending it when it lives elsewhere. Without a position it takes the first free spot |
| `removeItem(el, { removeDOM })`  | Takes an item out of the layout, and out of the DOM unless `removeDOM` is `false`                      |
| `removeAll({ removeDOM })`       | Clears the layout                                                                                      |
| `updateItem(el, { x, y, w, h })` | Moves or resizes an item, pushing others out of the way                                                |
| `compact()`                      | Moves every item up into free space, closing all gaps                                                  |
| `serialize()`                    | Returns the layout in reading order, as `{ id, x, y, w, h }` objects                                   |
| `load(layout)`                   | Applies a saved layout to the items with matching ids                                                  |
| `cancel()`                       | Cancels an active pointer drag and restores the layout                                                 |
| `nodeOf(el)`                     | Returns the layout node of an item                                                                     |

Save and restore a layout:

```js
const grid = document.querySelector("grid-board");

localStorage.setItem("layout", JSON.stringify(grid.serialize()));
grid.load(JSON.parse(localStorage.getItem("layout") ?? "[]"));
```

## Events

All events bubble and are prefixed with `grid:`.

| Event                                | Detail                      | When                                     |
| ------------------------------------ | --------------------------- | ---------------------------------------- |
| `grid:added`                         | `{ items }`                 | Items joined the layout                  |
| `grid:removed`                       | `{ items }`                 | Items left the layout                    |
| `grid:change`                        | `{ items }`                 | Items moved or resized                   |
| `grid:movestart`, `grid:resizestart` | `{ item }`                  | A pointer drag starts                    |
| `grid:moveend`, `grid:resizeend`     | `{ item, cancelled }`       | A pointer drag ends                      |
| `grid:stackchange`                   | `{ stacked, endedEditing }` | The grid crossed its `stack-below` width |

`items` holds layout nodes (`{ id, el, x, y, w, h }`), `item` is the element.

```js
grid.addEventListener("grid:change", () => save(grid.serialize()));
```
