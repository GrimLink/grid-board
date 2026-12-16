# Labels

Every announcement and control name can be translated. Pass the strings you want to change, the rest stays English. `%1`, `%2` and `%3` are replaced with the item name, then the row and column, or the width and height.

```html
<grid-board
    labels='{"moved": "%1 verplaatst naar rij %2, kolom %3."}'
></grid-board>
```

The keys are `item`, `roledescription`, `controls`, `moveLeft`, `moveUp`, `moveDown`, `moveRight`, `wider`, `narrower`, `taller`, `shorter`, `instructions`, `pickedUp`, `moved`, `resized`, `dropped` and `cancelled`.

Set the `labels` property to change the strings from a script:

```js
document.querySelector("grid-board").labels = {
    moved: "%1 verplaatst naar rij %2, kolom %3.",
};
```
