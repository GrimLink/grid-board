# Keyboard and pointer

Everything a pointer can do, a keyboard and a single click can do too.

In edit mode each item is the control itself. It takes focus, is named after its label or first heading, and describes how to use it. Content inside an item is inert while editing, except elements marked `data-grid-keep` (such as a remove button), so each item adds one or two tab stops.

## Keyboard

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

## Mouse and pen

| Action                 | Result                                                                 |
| ---------------------- | ---------------------------------------------------------------------- |
| Drag an item           | Move it. It stays where you drop it, items it lands on are pushed down |
| Drag an edge or corner | Resize from that side, the opposite side stays in place                |

Touch drags only start from a `data-grid-drag` surface, so the rest of the page still scrolls. Set `resize-edges="se e s"` to pick which edges get a resize handle (all eight by default).

## Single pointer

Every move and resize also works without dragging, as WCAG 2.5.7 asks for:

| Action                           | Result                                      |
| -------------------------------- | ------------------------------------------- |
| Click an item                    | Pick it up, or drop it when it is picked up |
| Arrow buttons in the toolbar     | Move the picked up item one cell            |
| Wider, narrower, taller, shorter | Resize the picked up item one cell          |
| Click anywhere else in the grid  | Drop the item where it is                   |
| Escape                           | Cancel and restore the layout               |

The toolbar floats over the bottom edge of the picked up item. It lives in the grid rather than in the item, so it is never clipped, however small the item is. Every change is announced in a polite live region.

## Placement

Items stay where you put them, and gaps are allowed (GridStack `float: true`). Moving an item onto others pushes them down, and they return to the row they were put on once it moves away again. Removing an item collapses any row it leaves completely empty. Moving up or sideways onto a neighbour only makes it give way once it is half covered, so small pointer movements never shuffle the layout. Arrow keys and the toolbar arrows step one cell and push the same way, and when a neighbour would hold an item back it is pushed down too, so an item never gets stuck.

Call `compact()` to close all gaps on request.
