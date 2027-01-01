# Bored Games

A responsive board-game site with eight games playable both locally (pass-and-play) and online in live private rooms.

- **Chess (2 players, online & local):** Legal moves, castling, en passant, promotion, checkmate, and draws. Board flips automatically for Black in online rooms.
- **Checkers (2 players, online & local):** American rules with mandatory captures, multi-jumps, and kings. Board flips automatically for Black in online rooms.
- **Four in a Row (2 players, online & local):** Drop discs into columns and connect four in any direction.
- **Word Tiles (2–4 players, online & local):** Make words from a shared letter rack, one turn per player per round. Score one point per letter over four rounds.
- **Monopoly (2–4 players, online & local):** Classic property game with dice, doubles, authentic 16-card Chance & Community Chest decks, Jail, Free Parking pot, color-set monopolies, houses, and bankruptcy.
- **Rummikub (2–4 players, online & local):** Classic 106-tile rummy game with 30-point initial melds, runs & groups, jokers, full table rearrangement with undo/reset, private online racks, and pass-and-play handoff screens.

- **Trekking the World (2–5 players, online & local):** The 2020 first-edition routes, all 48 destinations and six airports, optional flights, exact-distance Trek movement, 48 Tours, 12 Journeys, and suitcase-set scoring. Local turns use a private handoff. Live rooms reveal only your own Trek cards and claimed region stamp values until scoring.
- **Namiji (2–5 players, online & local):** Sail a circuit through three mandatory Docks, fill a fishing rack, collect marine panoramas and pursue private Sacred Rock objectives. Live rooms redact cards per seat; local play hides them behind handoffs.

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

Chess, Checkers, Four in a Row, Monopoly, Rummikub, Trekking the World, and Namiji use full-window,
high-DPI Canvas boards. Word Tiles, room forms, and Trekking/Namiji controls use native HTML inputs.
Use Tab to reach controls, Enter to choose, and Escape to exit.

- **Chess and Checkers:** Drag a piece or tap it and then a highlighted square.
  Choose a promotion piece below the chessboard. Forced jumps stay selected.
- **Four in a Row:** Tap anywhere in a column to drop a disc.
- **Monopoly:** Pinch or use +/− to zoom, drag to pan, and tap Fit to reset.
  Select a space to inspect it, build, or mortgage. Use Trade to choose a
  partner, set cash amounts and select deeds on either side of an offer.

**Rummikub:** Tap
a tile and then a set, or drag to a set's left/right edge. Drop on empty felt
to make a new set. On touchscreens, swipe to scroll crowded tables or racks;
hold a tile briefly before dragging. Pinch the table to resize tiles. In local play,
tap the player count before placing tiles to deal for 2–4 players.

**Namiji:** Tap a glowing station or use the stop list. Tap **Rules** for the guide. On your rack, choose the upper or left half of a Net after setting its orientation.

- **Sea Route:** Choose clockwise or counterclockwise before moving. Start in random order. The last boat sails to any open station ahead, never past a Dock. If still last, sail again. Each of four legs has 14 stations. Only in 4–5 player games may a second boat use a marked double station; it leaves first.
- **Angling & Net Casting:** Take one visible or hidden Fish from the School (48 Fish, one initially visible). Flip another hidden Fish if available. Place the catch or release it face up. At Net Casting reveal the top of 12 Nets instead. Place the whole matching pair horizontally or vertically, or return it face down to the bottom.
- **Rack:** Cover the upper-left space first. Every later token must touch an existing token by an edge. Never overlap, overhang, move or remove tokens. A full line matching in shape or color scores once, even if both match. Rows top down: 5/7/9 VP. Columns left to right: 3/4/5/6 VP.
- **Whirlpool & Trap:** Float the top Offering into the Whirlpool. No fishing or cards. With 4/3/2/1/0 left, subtract 15/10/6/3/0 VP at the end. At a Trap draw one token at a time (30 shrimp, 20 crabs). Stop after 1–5; keep each for 1 VP, including a crab. A second crab returns the whole haul to the bag for zero.
- **Panoramas:** Collect the lowest missing section and score its number. Dolphin has 3, Octopus 4 and Whale 5 sections (60 cards in all). First to finish each earns 3 extra VP. You may work on several types but cannot revisit a completed type.
- **Sacred Rock:** Privately draw two, keep one face down and return the other under the deck. Reveal at the end for the printed VP if fulfilled, otherwise zero.
- **Docks:** All boats must stop at three Docks. Pick any empty slot. Once all arrive, privately draft from one more card than boats, closest slot first. Take one face up, pass the rest and put the leftover under the deck. Depart in reverse slot order. Meals score immediately. Each permanent Upgrade may be used once per matching visit; different cards can combine.
- **Two players:** Include a randomly placed third boat. When Neutral is last, the leading human moves it. It blocks stations but collects and scores nothing. Draft four cards; discard one randomly face down on its pick. Discard the highest unclaimed Early Bird when it finishes.
- **Finish Port:** Return to the starting port. Take the highest remaining Early Bird (7/5/3/2/1; use only as many as boats). After all arrive, add objectives and subtract the Offering penalty. Highest total wins; tied leaders share victory.

**Namiji component limits:** The supplied booklet specifies 20 Sacred Rocks and 20 Dock cards but only illustrates part of each deck. This implementation repeats the nine illustrated objectives and seven Dock cards, not a verified reproduction of the full inventories. The illustrated Upgrades are Kokiriko (choose a missing Whale section), Stubborn Bait (angle again after a spiral fish), Windmill (float another Offering), and Talisman (search instead of drawing two). Meals are Maki (5 VP), Dango and Onigiri (4 VP each). Fish and Nets assume equal distribution across four shapes and three colors (four Fish and one Net per combination); the exact mix isn’t listed.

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
