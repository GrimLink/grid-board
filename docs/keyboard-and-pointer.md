# Keyboard and pointer

Everything a pointer can do, a keyboard can do too, and action buttons let a single click do it.

In edit mode each item is the control itself. It takes focus, is named after its label or first heading, and describes how to use it. Content inside an item is inert while editing, except elements marked `data-grid-keep` (such as a remove button), so each item adds one or two tab stops.

## Keyboard

On a focused item:

| Input                | Action                           |
| -------------------- | -------------------------------- |
| Arrow keys           | Move one cell                    |
| Shift and arrow keys | Resize by one cell               |
| Home, End            | Move to the first or last column |
| Page Up, Page Down   | Move to the top or bottom        |

Every step is applied and announced at once. Enter, Space and Escape are left to the page, so it can use them to save or cancel the whole edit. The grid only takes Escape while a pointer drag is in progress, to cancel it.

## Mouse and pen

| Action                 | Result                                                                 |
| ---------------------- | ---------------------------------------------------------------------- |
| Drag an item           | Move it. It stays where you drop it, items it lands on are pushed down |
| Drag an edge or corner | Resize from that side, the opposite side stays in place                |

Touch drags only start from a `data-grid-drag` surface, so the rest of the page still scrolls. Set `resize-edges="se e s"` to pick which edges get a resize handle (all eight by default).

## Single pointer

WCAG 2.5.7 asks for a way to move and resize without dragging. Add buttons inside your items for the actions you want to offer, and the grid runs them in edit mode. You choose the markup, labels, icons and placement.

```html
<section data-grid-item="sales">
    <h2>Sales</h2>
    <div class="item-actions">
        <button type="button" data-grid-action="left" aria-label="Move left">
            ←
        </button>
        <button type="button" data-grid-action="right" aria-label="Move right">
            →
        </button>
        <button type="button" data-grid-size="1">S</button>
        <button type="button" data-grid-size="2">M</button>
        <button type="button" data-grid-size="4x6">XL</button>
    </div>
</section>
```

| Attribute                                | Action                                          |
| ---------------------------------------- | ----------------------------------------------- |
| `data-grid-action="left"`, `"right"`     | Move one column, following the visual direction |
| `data-grid-action="up"`, `"down"`        | Move one row                                    |
| `data-grid-action="wider"`, `"narrower"` | Resize by one column                            |
| `data-grid-action="taller"`, `"shorter"` | Resize by one row                               |
| `data-grid-size="2"` or `"2x6"`          | Resize to a width, or to a width and height     |

Action buttons push other items the same way the arrow keys do, and stay interactive while the rest of the item content is inert. A button that cannot act, such as moving left in the first column or a size beyond the item limits, gets `aria-disabled="true"` and ignores clicks. It stays focusable, so pressing it again and again never drops focus. Size buttons get `aria-pressed` when the item has that size. Every change is announced in a polite live region.

The buttons do nothing outside edit mode, so hide them there, for example with `grid-board:not([editing]) .item-actions { display: none; }`.

Size presets alone do not meet WCAG 2.5.7, since they cannot move an item. Offer the move actions as well, or another way to move without dragging.

Each button is a tab stop of its own. To keep tabbing through a grid quick, group them with the [`focusgroup`](https://open-ui.org/components/scoped-focusgroup.explainer/) attribute, so the group is one tab stop and the arrow keys move between its buttons where browsers support it:

```html
<div class="item-actions" role="toolbar" aria-label="Size" focusgroup="toolbar">
    ...
</div>
```

## Placement

Items stay where you put them, and gaps are allowed (GridStack `float: true`). Moving an item onto others pushes them down, and they return to the row they were put on once it moves away again. Removing an item collapses any row it leaves completely empty. Moving up or sideways onto a neighbour only makes it give way once it is half covered, so small pointer movements never shuffle the layout. Arrow keys and action buttons step one cell and push the same way, and when a neighbour would hold an item back it is pushed down too, so an item never gets stuck.

Call `compact()` to close all gaps on request.
