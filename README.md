# Bored Games

A responsive board-game site with seven games playable both locally (pass-and-play) and online in live private rooms.

- **Chess (2 players, online & local):** Legal moves, castling, en passant, promotion, checkmate, and draws. Board flips automatically for Black in online rooms.
- **Checkers (2 players, online & local):** American rules with mandatory captures, multi-jumps, and kings. Board flips automatically for Black in online rooms.
- **Four in a Row (2 players, online & local):** Drop discs into columns and connect four in any direction.
- **Word Tiles (2–4 players, online & local):** Make words from a shared letter rack, one turn per player per round. Score one point per letter over four rounds.
- **City Tycoon (2–4 players, online & local):** Monopoly-style property game with dice, doubles, Chance & Community cards, Jail, Free Parking pot, color-set monopolies, houses, and bankruptcy.
- **Rummikub (2–4 players, online & local):** Classic 106-tile rummy game with 30-point initial melds, runs & groups, jokers, full table rearrangement with undo/reset, private online racks, and pass-and-play handoff screens.

- **Trekking the World (2–4 players, online & local):** A 36-stop atlas with exact-distance travel, color-matched Tours, souvenir majorities, regional bonuses, and shared Journey opportunities. Local turns use a private handoff, and online rooms only send each traveler their own Trek cards.

## Run locally (with live multiplayer)

Requires Node.js 18 or newer.

```sh
npm install
npm start
```

Then open <http://localhost:3000>. To test online multiplayer by yourself, click **Create a room**, then open the invite link or enter the six-character room code in a private window or a separate browser profile. A regular tab may resume the first seat using its saved room token.

You can still open `index.html` directly for local pass-and-play, though live rooms require running `npm start`.

## Install and play offline

Visit the site over HTTPS (or localhost). On iPhone, open it in Safari and use
**Share → Add to Home Screen**. On supported desktop and Android browsers, use
the browser's Install option. Once the service worker has finished caching the
game files, local play works offline. Live rooms and invites require a connection.
Updates install in the background and take effect after all old tabs and app
windows close. Restart the Node server after changing assets so it generates
a new offline manifest and integrity checks.

Chess, Checkers, Four in a Row, City Tycoon, Rummikub and Trekking the World use full-window,
high-DPI Canvas boards. Word Tiles, room forms and Trekking’s card controls use native HTML inputs.
Use Tab to reach controls, Enter to choose, and Escape to exit.

- **Chess and Checkers:** Drag a piece or tap it and then a highlighted square.
  Choose a promotion piece below the chessboard. Forced jumps stay selected.
- **Four in a Row:** Tap anywhere in a column to drop a disc.
- **City Tycoon:** Pinch or use +/− to zoom, drag to pan, and tap Fit to reset.
  Select a space to inspect it, build, or mortgage. Use Trade to choose a
  partner, set cash amounts and select deeds on either side of an offer.

**Rummikub:** Tap
a tile and then a set, or drag to a set's left/right edge. Drop on empty felt
to make a new set. On touchscreens, swipe to scroll crowded tables or racks;
hold a tile briefly before dragging. Pinch the table to resize tiles. In local play,
tap the player count before placing tiles to deal for 2–4 players.

**Trekking the World:** Select one or more Trek cards, then tap a highlighted
stop or use the keyboard-accessible route picker. Drag to pan, pinch or use +/−
to zoom, and tap **Fit** to see the whole atlas. The in-game **Rules** guide covers
this archive’s two-action adaptation of [Trekking the World (BGG #300442)](https://boardgamegeek.com/boardgame/300442/trekking-the-world),
including Journey effects, the equal-turn finale, and souvenir scoring.

## Deploy online (free on Render)

This repo includes a `render.yaml` blueprint for [Render](https://render.com) (free tier, supports WebSockets):

1. Push this repo to GitHub.
2. Sign in to [render.com](https://render.com) with GitHub.
3. Click **New + → Blueprint** (or **Web Service**), select the `bored-games` repository, and click **Deploy**.
4. Render will give you a live `https://...onrender.com` URL you can share with friends and family.

*(Note: On Render’s free tier, the server sleeps after ~15 minutes of inactivity and takes ~30 seconds to wake up on the first visit.)*

## Tests

```sh
npm test
```

## Credits

Chess rules use chess.js 1.4.0 (BSD-2-Clause). Word Tiles uses a subset of word-list 4.1.0 (MIT), limited to words that can be made from the available racks. Both licenses are in `vendor/`.
