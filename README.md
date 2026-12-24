# Bored Games

A responsive board-game site with eight games playable both locally (pass-and-play) and online in live private rooms.

- **Chess (2 players, online & local):** Legal moves, castling, en passant, promotion, checkmate, and draws. Board flips automatically for Black in online rooms.
- **Checkers (2 players, online & local):** American rules with mandatory captures, multi-jumps, and kings. Board flips automatically for Black in online rooms.
- **Four in a Row (2 players, online & local):** Drop discs into columns and connect four in any direction.
- **Word Tiles (2–4 players, online & local):** Make words from a shared letter rack, one turn per player per round. Score one point per letter over four rounds.
- **City Tycoon (2–4 players, online & local):** Monopoly-style property game with dice, doubles, Chance & Community cards, Jail, Free Parking pot, color-set monopolies, houses, and bankruptcy.
- **Rummikub (2–4 players, online & local):** Classic 106-tile rummy game with 30-point initial melds, runs & groups, jokers, full table rearrangement with undo/reset, private online racks, and pass-and-play handoff screens.

- **Trekking the World (2–5 players, online & local):** The 2020 first-edition routes, all 48 destinations and six airports, optional flights, exact-distance Trek movement, 48 Tours, 12 Journeys, and suitcase-set scoring. Local turns use a private handoff. Live rooms reveal only your own Trek cards and claimed region stamp values until scoring.
- **Namiji (2–5 players, online & local):** Coastal Japanese voyage by Antoine Bauza from Kamakura Bay through 4 mandatory Docks to Edo Bay Harbor. Furthest-back boat moves next, with 4–5p double stops, Line & Net Fishing onto a 3×4 boat fish rack (5 VP matching rows / 3 VP matching columns), escalating Dolphin/Octopus/Whale panoramas with +3 VP first-to-complete bonuses, push-your-luck Crustacean Traps, Dock Upgrades, and private Sacred Rock secret objectives (redacted per seat online and behind local pass-and-play handoff screens).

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

Chess, Checkers, Four in a Row, City Tycoon, Rummikub, Trekking the World, and Namiji use full-window,
high-DPI Canvas boards. Word Tiles, room forms, and Trekking/Namiji controls use native HTML inputs.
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

**Namiji:** Tap any glowing buoy on the coastal sea route (or use the stop list) to sail the furthest-back boat forward up to the next Dock. At fishing stops, pick a drawn fish and hover or tap your 3×4 boat rack to preview row (+5 VP) and column (+3 VP) completions. Haul Crustacean Traps one draw at a time and bank before a second crab busts your haul. Tap **Rules** in the header at any time for the full guide.

**Trekking the World:** Choose an open airport. On your turn, fly if eligible,
then pay Trek numbers for an exact-distance route and choose one action: draw
**two** Trek cards from the four-card row or the blind deck, take a Tour, or use
a Journey. Tap a lit stop on the fixed-ratio world board or use the destination
picker; hovering a stop or selecting it in the picker previews its route. Tap
**At: …** to ping your own pawn. The desktop table fits in one view: Tour cards
above the map, awards to the left, turn controls and Journeys to the right, and
your suitcase, Trek display, and private hand in the bottom dock. Long hands
scroll sideways within the dock. On narrow screens the table stacks vertically;
the **Index** button lists every stop by its full name.
The in-game **Rules** guide covers bonus slots, private region stamps, suitcase
sets and the immediate end after the triggering traveler finishes their turn.

The rules and component data follow the original [2020 rulebook](https://www.scribd.com/document/505272018/TtW-rulebook-07-compressed)
and [licensed first-edition digital board/card reference](https://boardgamearena.com/gamepanel?game=trekkingtheworld)
([BGG #300442](https://boardgamegeek.com/boardgame/300442/trekking-the-world)).
The public rulebook copy’s three-player cube recipe conflicts with the physical
board’s 42 usable spaces; this table follows the [42-cube setup reference](https://playheavenlygames.com/wp-content/uploads/2023/05/65dd7-trekking_the_world_quick_rules_guide-1.pdf)
(10 yellow, 11 blue, 11 red, 10 white). Each of the five Trek suits contains seven
1s, five 2s and three 3s. Region tokens come in pairs from 2 to 6 VP.

The original Bored Games atlas uses public-domain [Natural Earth](https://www.naturalearthdata.com/)
1:50m coastlines (via [World Atlas](https://github.com/topojson/world-atlas)),
admin areas and shaded relief, rendered in a Robinson projection. Small dots
and leader lines show the geographic anchors of painted stops whose pieces
are offset to make room. The locally painted atlas, 48 Tour illustrations,
Trek faces and tabletop surfaces are bundled as WebP in `assets/trekking/` and
pre-cached by the service worker; the game needs no map or image service.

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
# Optional real-browser coverage (layout, touch, privacy, and live sync):
CHROMIUM_BIN=/path/to/chromium npm test
```

## Credits

Chess rules use chess.js 1.4.0 (BSD-2-Clause). Word Tiles uses a subset of word-list 4.1.0 (MIT), limited to words that can be made from the available racks. Both licenses are in `vendor/`.
