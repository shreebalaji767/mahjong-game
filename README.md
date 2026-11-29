# Jade Dynasty — Mahjong Solitaire

A responsive, static Mahjong Solitaire game built with plain HTML, CSS and JavaScript. No build step or backend required.

## Play locally
Open `index.html` in a modern browser.

## Controls
- Select two identical free tiles to remove a pair.
- **Hint** highlights an available pair.
- **Undo** restores the last matched pair.
- **Shuffle** rearranges the faces of the remaining tiles.
- **New game** resets the board and timer.
- Use the **?** button for the rules and the **♫** button to toggle sound effects.

A tile is free when no tile covers it and at least one horizontal side is open.

## Publish with GitHub Pages
1. Open the repository's **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. Wait for GitHub Pages to publish: https://shreebalaji767.github.io/mahjong-game/

## Files
- `index.html` — accessible game structure and dialogs
- `style.css` — luxury jade theme, dimensional tile styling and responsive layout
- `script.js` — tile generation, free-tile rules, matching, score, timer, hint, undo and shuffle
