# Veronium RPG

The page is `/rpg/` on veronium.com (GitHub Pages). The game itself runs on Vercel (project veronium-rpg-api).

- `lib/cards.js`: every text, button and line of the game. It comes from the quest board. Do not edit it by hand: `node tools/sync.mjs board.json`.
- `lib/play.js` plays the cards: quests, the village, visits and trips. `lib/trip.js` is the exploring, `lib/games.js` the tavern games, `lib/rules.js` what only one quest knows, `lib/bag.js` gold and things, `lib/fight.js` the fights.
- `lib/store.js` keeps one row for every turn, so that nothing can be rolled twice.
- `archive/`: the old game with its living world, its quests, its map and its clock. Nothing in it is used anymore.

Test links: `/rpg/?story=4` (a quest), `/rpg/?start=explore` (also tavern, village, wizard, dungeon), and `/rpg/?try#…` (cards that are only on the board).

Needs DEEPINFRA_API_KEY and WORLD_DATABASE_URL. Never commit them. Tests: `node --test test/*.mjs`.
