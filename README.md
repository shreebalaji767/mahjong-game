# Jade Dynasty — Mahjong Empire

A polished, responsive Mahjong Solitaire game built with plain HTML, CSS and JavaScript. Jade Dynasty Imperial Edition includes a 3,000-garden campaign across 60 realms, daily and weekly quests, solo challenge modes, local player profiles, puzzle tools, tile collections, accessibility options and installable offline PWA support. It runs as a static site with no build step, framework, backend or external game dependency.

## Play locally
Open `index.html` in a modern browser. The landing page is the home menu; choose **Play Mahjong** or a game mode to enter a board. Click the Jade Dynasty logo to return to the landing page. **Pause / Play** freezes and resumes the timer, and **Exit game** saves the current board and returns to the menu. Refreshing the browser reloads the current screen instead of redirecting to the landing page.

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
- **PWA install button:** use the Install app control when the browser offers installation; otherwise follow the browser's Add to Home Screen / Install app menu.
- **500-level world campaign:** thirty realms with unlockable gardens; every tenth garden awards a boss bonus.
- **Player profile:** earn XP, increase your player level, track campaign progress, daily streaks and timed records.
- **Achievements:** unlock milestones for wins, campaign progress, daily play, combos, scores and collecting tile sets.
- **Tile atelier:** twenty collectible tile finishes unlock as XP grows.
- **Power-ups:** use two celestial-match power-ups per garden to clear an available matching pair.
- **Timed challenge:** race to clear pairs in a three-minute round and record your best score.
- **Daily and weekly quests:** complete missions for coins, plus daily login treasure and streak bonuses.
- **Endless garden:** chain boards together for a longer high-score run.
- **Survival mode:** three mismatches end the run; hints are limited.
- **Local two-player duel:** take turns on one device; matching pairs earn points and the highest score wins.
- **Hall of fame:** review personal local records across game modes.
- **Profile customization:** select an avatar and track coins, XP, streaks and records.
- **Accessibility:** high contrast, pattern-assisted tile edges, reduced motion and optional vibration.
- **Installable offline PWA:** install from a supported browser; the service worker caches the game shell for offline play.
- **Atmospheres:** choose the jade garden, imperial palace, moonlit pavilion or cherry-blossom environment; reduce ambient effects and motion in settings.
- **Scoring:** match streaks add combo points, and a completed board receives a perfect-clear bonus.

## Rules and solvability
A tile is free when at least one horizontal side is open. Each generated board is assigned faces from a legal pair-removal sequence, so the initial puzzle has a guaranteed solution. Shuffle uses the same method for the remaining positions.

## Controls
- `H` Hint · `S` Shuffle · `N` New game · `M` Sound · `P` Pause · `Esc` Close dialog
- Or use the on-screen controls.

## V5 Mahjong Empire
- 500 campaign gardens across 15 regions, with a paged level selector.
- Coin atelier for permanently unlocking tile collections, plus a once-daily fortune reward.
- Downloadable JSON progress backups and validated restore on the same or another device.
- Full-screen play, landscape-aware layout, improved keyboard focus and color accessibility.
- The board generator records a verification audit for its constructive legal-pair sequence; progress and undo history auto-save locally.
- Coins, saves and records remain on the device. Global leaderboards, cloud sync and online multiplayer require a backend and are not included in this static release.

## Install and offline play
Open the GitHub Pages URL in a supported browser and choose **Install app** or **Add to Home Screen**. After the first successful load, the service worker caches the game shell for offline use.

## Save data
Game progress, campaign level, XP, achievements, tile collection, quests, coins, records, settings and statistics are stored in this browser's local storage. They are not uploaded to a server. Clearing browser storage or changing browsers/devices will reset this local profile.

## Publish with GitHub Pages
1. Open the repository's **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. GitHub Pages will publish at https://shreebalaji767.github.io/mahjong-game/

## Files
- `index.html` — accessible game structure and dialogs
- `style.css` — luxury themes, dimensional tiles, animations and responsive layout
- `script.js` — solvable board generation, game rules, scoring, daily seed, save/resume and progress


## V6 polish and reliability
- Minimal landing page with a single global Install app control in the header. There are no duplicate install buttons on the landing page or game screen.
- Resume appears only when a saved board exists, with a last-played summary.
- First-run tutorial is shown only to new players on the landing screen; it can also be opened from Explore modes.
- Achievement unlocks and returning to the menu use accessible, temporary save/achievement notifications.
- Tile size preference is applied on startup and can be changed in settings; high contrast, pattern-assisted tiles, reduced motion and optional haptics remain available.
- Login calendar and backup preview/confirmation are available from Explore modes. Backup export uses version 7; restore accepts supported version 5, 6 and 7 backups and validates data before applying it.
- Mobile controls reflow into a compact touch-friendly grid. The PWA cache version is refreshed for the new release.


## V7 premium gameplay and reliability
- Live board dashboard counts currently free tiles and legal matching pairs, with a three-star run rating.
- Matching a pair triggers a restrained board-clear flourish; reduced-motion preferences disable the animation.
- Finishing a board earns a one-to-three-star rating and a 30/70/120 coin reward. Campaign garden ratings and daily challenge results are saved locally.
- Daily completion history is retained in the local profile and reflected in the daily challenge summary.
- If a move leaves no legal pair, the remaining tiles automatically receive a constructive solvable arrangement, so play does not dead-end.
- Service-worker cache revision advanced to V7 so installed copies receive the updated interface.


## V8 Mahjong Master Edition
- Daily puzzle archive with a 28-day calendar and deterministic replay for previous dates.
- Perfect-garden medals for clears completed without hints, shuffles or undo; combo milestones at five and ten matches.
- Mastery summary tracks perfect clears, stars, best combo and perfect campaign levels.
- Campaign realm cards show accumulated star totals.
- Blocked tiles explain why they cannot currently be selected; tile entry and match feedback respect reduced-motion preferences.
- Built-in reliability audit checks the three shipped layouts and the 500-level campaign's layout rotation. This is a structural audit, not a simulation of every complete game.
- Offline service-worker cache revision advanced to V8.

## V9 Grandmaster Edition
- Four scoring tiers: Beginner, Expert, Master and Grandmaster (×2.0). Each tier keeps separate wins, attempts, win rate, best score, average completion time, match accuracy and hint-use totals.
- Live solution guide searches the current remaining tile arrangement with a bounded backtracking solver and highlights a legal next pair. It explains why each highlighted tile is free; it never auto-plays.
- Existing constructive board generation still assigns faces from a legal pair-removal sequence, and the existing no-move recovery remains available if a position has no legal match.
- Bronze, Silver, Gold and Platinum medals are recorded, with Platinum requiring a three-star clean clear without hints, shuffles or undo. Grandmaster perfect campaign clears receive separate trophies.
- Rare Celestial Dragon and Phoenix Fire tile finishes unlock at 5,000 and 7,000 XP. Imperial and Moonlit board frames unlock at 2,500 and 4,500 XP.
- Weekly Grandmaster challenge sets a target above the player's personal best and records the best result locally. It is a solo personal challenge, not an online tournament or leaderboard.
- Daily archive expanded to a 30-day replay calendar.
- Animation speed can be adjusted in settings. Existing tile-size, responsive touch controls, accessibility options, backup/restore and offline play are retained.
- Offline service-worker cache revision advanced to V9.


## V11 Minimal play and daily mastery
- The in-game menu brings resume, restart, settings, statistics and save-and-exit into one place. Pause stops the timer and offers a direct resume or game-menu path.
- Mobile play uses a compact toolbar with the most-used actions visible and secondary actions under **More tools**.
- Board-size controls adjust tile dimensions from 85% to 125% and remember the preference locally.
- The daily puzzle archive now displays 90 days and supports deterministic replay of saved dates.
- A daily streak shield can be claimed once per calendar month for 250 coins. If one daily day is missed, the shield preserves the streak on the next daily clear. It is local-only and cannot protect multiple missed days.
- Statistics include a visual win-rate comparison across the four difficulty tiers.
- Tile presentation and board framing have been refined for clearer selection, less visual clutter and reduced motion support.
- Service-worker cache revision advanced to V11 for installed copies.


## V12 Jade Dynasty Deluxe
- Campaign expanded from 500 to 1,000 gardens across 30 named realms. Progress remains stored locally, and older profiles are clamped/migrated without discarding their existing progress.
- Two additional verified board layouts, Dragon and Pagoda, use the same constructive legal-pair generator as the original layouts.
- Strategy Academy adds five interactive lessons covering tile freedom, planning, the live solver and clean clears.
- Dragon Boss challenge uses the Dragon layout, Grandmaster scoring and a two-mismatch limit. A successful clear awards a local 300-coin bonus.
- Theme Studio adds Dawn Silk, Orchid Garden and Obsidian Palace alongside Jade, Midnight and Rosewood.
- Four rare tile finishes unlock through XP progression: Moonstone Glass, Jadefire Dragon, Starlight Porcelain and Silver Crane.
- Replay Theatre can browse saved runs and step through their recorded moves; older entries without move logs remain viewable as summary records.
- Statistics add daily and monthly progress summaries using locally stored daily puzzle results.
- Save Recovery keeps a secondary local profile snapshot and offers a manual restore flow. This is a same-browser/device safety copy, not cloud backup; use JSON Backup & Restore to move progress between devices.
- Accessibility improvements include clearer keyboard focus, board labels and additional strategy guidance. Existing high-contrast, pattern-assisted tiles, reduced motion and touch support remain available.
- Backup export is version 9; import accepts versions 5 through 9, validates the profile, and preserves V13 settings and local profile slots.
- Offline service-worker cache revision advanced to V12.
- No online leaderboard, cloud sync or online multiplayer is claimed; all profile data remains local to the browser.


## V13 Imperial Edition
- Campaign expanded to 2,000 gardens across 45 named realms. Existing campaign progress is carried forward; new gardens rotate through eight verified formations.
- Three additional board formations: Tiger, Crane and Lotus. The existing constructive pair-assignment generator is retained.
- Puzzle Laboratory includes a bounded backtracking search of the current board. It can find a legal clear sequence; when its 5,000-state search budget is reached, it reports that the result is inconclusive rather than claiming the board is impossible.
- Garden Builder saves one of four local formation presets and starts a custom garden using the same guaranteed-clear face assignment.
- New solo challenges include No-hint, Limited-move, Imperial Survival and a Daily Dragon Boss. The daily boss awards 300 coins and 100 XP at most once per local calendar day.
- Imperial Tournament is a weekly solo personal-score target, not a global leaderboard.
- Imperial Vault adds 30 unlockable tile finishes, alongside the existing collection.
- Tile Encyclopedia describes the tile families; Replay Analysis summarizes recorded completed moves. Replays do not contain rejected selections, so they cannot identify every mistake or calculate a true optimal-vs-played comparison.
- Three local player profile slots, plus a rotating three-generation local integrity snapshot with checksum verification and a restore manager. Version 9 JSON backups can include the profile slots. These are browser-local safety features, not cloud backup.
- Environment Studio adds seasonal palettes, subtle ambient background motion, table textures, tile-edge finishes and board-frame choices; reduced-motion preferences disable the ambient animation. Accessibility 2.0 adds tile-family symbol assistance, stronger focus outlines and plain-language labels; existing high contrast, reduced motion, tile zoom and keyboard support remain.
- Board depth and shadow refinements are CSS presentation effects, not a WebGL/3D rendering engine.
- Service-worker cache revision advanced to V13. The installable app remains static and offline-first.
- No server, cloud sync, global leaderboard or online multiplayer has been added. All profile data remains on the device.
 
## V14 Grand Imperial Edition
- Campaign expanded to **3,000 gardens across 60 named realms**. The 45 existing realms and campaign progress are retained; new gardens continue through the existing eight-form layout rotation. Every 50th cleared garden awards a milestone bonus.
- **50 additional tile finishes** join the collection, unlocked through local XP progression. The collection count and profile summary include the expanded catalogue.
- **Advanced Puzzle Intelligence** reports available matching pairs, search complexity and a verified solution when the bounded solver finds one. A search-budget limit remains inconclusive, not proof of unsolvability.
- **Advanced Garden Creator** lets players toggle individual cells on a 10×12 editor grid, validates even board sizes from 12 to 96 tiles, saves formations locally, and exports/imports compact share codes. Generated custom gardens use the same constructive clear-path face assignment.
- **New solo modes:** five-minute speed garden, Perfect Clear (no hints, undo, shuffle or power-ups), Endless Journey, Imperial Survival, three-stage Daily Dragon boss challenge and random-form garden. These are local solo modes; no online tournament or multiplayer service is implied.
- **Replay Theatre 2.0** records a starting-board snapshot and completed matching-move sequence for new runs, with visual board reconstruction, step controls and playback speed. Older replay records remain summary-only; rejected selections are not retroactively reconstructed.
- **Imperial Player Dashboard** charts recent locally recorded scores and summarizes wins, averages, best times and daily clears. The graph uses saved local records, not external rankings.
- **Living Garden Studio** adds clear, rain, falling-leaf and snowfall atmospheres. Motion follows the system reduced-motion preference. Ambient music remains opt-in and uses the existing audio control.
- **Imperial Mystery Chest**, Achievement Hall and Imperial Museum extend local rewards, milestones and collection browsing. A four-seat local tournament bracket runs two semifinals and a final, with results saved on the device.
- JSON backup export is now **version 10**. Import accepts versions 5–10, validates the profile and custom formation data, and keeps the existing three local profile slots. Backups are still the supported way to transfer progress between devices.
- Offline service-worker cache revision advanced to **V14**. The landing page remains minimal, and the app retains one install control.
- The game remains a static, local-first app. No backend, cloud sync, global leaderboard or online multiplayer was added. Puzzle search is bounded; it reports inconclusive when its search budget is exhausted.


## V15 Imperial polish and mastery
- Added a Realm Mastery panel showing the saved campaign checkpoint, realm/garden position, total clears, campaign stars and recent locally recorded runs.
- Practice guidance is based on available local records and clearly distinguishes tracked data from information the save does not contain.
- Updated the offline cache version so installed copies can fetch the V15 shell on their next service-worker update.
- This remains a static, offline-capable, local-save game. No cloud leaderboard, online sync, or device-to-device profile transfer is implied.


## V16 Traditional Mahjong
- Added a separate four-seat Traditional Mahjong table alongside the existing Mahjong Solitaire modes.
- Select Chinese Mahjong, Hong Kong Mahjong or Japanese Riichi before dealing. Three local AI seats play against the user.
- Includes wall/deal, hand sorting, draw/discard turns, basic hand completion, discard claims (Ron/Pon/Chi), Riichi declaration and local score display.
- This is a playable foundational implementation, not a full tournament-grade rules engine: complete scoring/fan/yaku coverage, kans, flowers and full seat/round progression remain future work. No online multiplayer or server is implied.
- Offline cache advanced to V16 and includes the separate traditional game module.


## V18 gameplay and table improvements
- Traditional Mahjong hand validation now accounts for exposed melds, so winning-hand checks work after Pon and Chi rather than requiring fourteen concealed tiles.
- Riichi practice now checks a small, explicitly limited yaku set before accepting Ron or Tsumo; this is not a complete tournament yaku/scoring engine.
- Local AI discards use basic pair and sequence connectivity rather than choosing almost randomly.
- AI seats can claim basic Pon and the next-seat Chi, then continue their discard.
- Traditional table touch targets, keyboard focus, small-screen layout and reduced-motion behavior have been improved.
- Offline cache revision advanced to V18.

The traditional table remains a practice implementation. Complete Japanese scoring/furiten/dora/kan, Chinese and Hong Kong fan tables, full payment transfers, flowers and complete round progression remain future work; the interface does not claim tournament-rule completeness.
