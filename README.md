# Jade Dynasty — Mahjong Solitaire

A polished, responsive Mahjong Solitaire game built with plain HTML, CSS and JavaScript. V4 Mahjong Legends adds a 200-level world campaign, daily and weekly quests, rewards, endless and survival modes, local two-player duels, a personal hall of fame, twenty tile finishes, accessibility options and installable offline PWA support. It runs as a static site with no build step, framework, backend or external game dependency.

## Play locally
Open `index.html` in a modern browser.

## Gameplay
- Match identical free tiles to clear the board.
- **Hint** highlights a currently legal pair.
- **Undo** restores the last matching move.
- **Shuffle** re-deals the remaining tiles using a guaranteed-clear pairing sequence.
- **New game** starts a fresh garden.
- **Daily challenge** gives the same seeded board for the calendar day.
- **Classic, Pavilion and Butterfly** layouts offer different board shapes.
- **Relaxed, Standard and Expert** scoring levels apply different score multipliers.
- **Jade, Midnight and Rosewood** table finishes.
- Sound effects, statistics, local save/resume, streaks, keyboard shortcuts and responsive touch-friendly controls.
- **100-level campaign:** unlock levels in sequence, with board layouts and scoring difficulty progressing as you advance.
- **Player profile:** earn XP, increase your player level, track campaign progress, daily streaks and timed records.
- **Achievements:** unlock milestones for wins, campaign progress, daily play, combos, scores and collecting tile sets.
- **Tile atelier:** equip ivory, jade, porcelain, blossom and obsidian tile finishes as XP unlocks them.
- **Power-ups:** use two celestial-match power-ups per garden to clear an available matching pair.
- **Timed challenge:** race to clear pairs in a three-minute round and record your best score.
- **Atmospheres:** choose the jade garden, imperial palace, moonlit pavilion or cherry-blossom environment; reduce ambient effects and motion in settings.
- **Scoring:** match streaks add combo points, and a completed board receives a perfect-clear bonus.

## Rules and solvability
A tile is free when at least one horizontal side is open. Each generated board is assigned faces from a legal pair-removal sequence, so the initial puzzle has a guaranteed solution. Shuffle uses the same method for the remaining positions.

## Controls
- `H` Hint · `S` Shuffle · `N` New game · `M` Sound · `P` Pause · `Esc` Close dialog
- Or use the on-screen controls.

## Save data
Game progress, campaign level, XP, achievements, tile collection, settings and statistics are stored in this browser's local storage. They are not uploaded to a server. Clearing browser storage or changing browsers/devices will reset this local profile.

## Publish with GitHub Pages
1. Open the repository's **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. GitHub Pages will publish at https://shreebalaji767.github.io/mahjong-game/

## Files
- `index.html` — accessible game structure and dialogs
- `style.css` — luxury themes, dimensional tiles, animations and responsive layout
- `script.js` — solvable board generation, game rules, scoring, daily seed, save/resume and progress
