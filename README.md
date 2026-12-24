# Celestial

Celestial is a cooperative card and dice game for two to four players at one table. Each player moves independently. Anyone can win Enlightenment for the group, and a single fall into Despair ends the journey.

This is a shared-screen prototype. The host serves the game to a browser. Each browser maintains its own game in local storage. Opening a link on a second device starts a separate table.

## Run locally

Use Node.js 22 or later. The game and HTTP server have no package dependencies.

```sh
npm start
```

Open [localhost:3000](http://localhost:3000). To play offline, run `npm run build` and open the versioned HTML file in `dist/`. The export includes the same rules, UI and artwork as the hosted build.

## Railway

Connect the service to the main branch at the repository root. The included `railway.json` starts the server with `npm start` and checks `/health`. The server listens on `0.0.0.0` using the supplied `PORT` value. No database, API credentials or custom environment variables are required. Generate a domain in the service's public networking settings to share the game.

## Playtest dice and card interactions

Open **Playtest** and choose a scenario. Use **Undo** to reverse individual changes. The scenario replaces the current table, so undo back to your original turn before refreshing.

- **Light and Dark rerolls** puts the Weaver on Refuge under Providence. The Weaver can reroll either die. Refuge can reroll Dark. Providence needs a Light face of 1. Tap the highlighted dice or the relevant card to see the options.
- **Oppression · Light 6** shows a mandatory reroll. Trial and Oppression react to the same initial face, so they cause one reroll even when both apply. The resulting face can still be a 6.
- **Humility · blocked sky** shows why a visible Celestial can be inactive for one turn.
- **Solace · Lost** lets a player without a Guide reroll both dice.

Each optional Path and Celestial effect has its own allowance. Guide abilities share one use during a turn. The Healer may also send a newly found Guide on discovery. Reach a threshold, finish the turn and test on your next turn. Lost ties count as Dark. Guided ties change or clear the sky and delay the next attempt until your next turn. Thresholds ignore Path and Celestial modifiers.

## Tests

```sh
npm test
```

The Node tests exercise the game rules, dice choices and HTTP server. For the optional browser checks, install Python Playwright and Chromium, start the server, and run the following in a second terminal.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py http://localhost:3000
```

The script also accepts a file URL for the offline export. Set `CHROMIUM_PATH` to use an existing Chromium executable.

## Where to make changes

- `public/cards.js` contains names and printed abilities.
- `public/engine.js` resolves turns, available actions, transfers, movement and thresholds.
- `public/table.js` draws the table and handles player choices.
- `public/menus.js` contains card details, rules, setup and playtest presets.
- `public/index.html` and `public/styles.css` define the layout.
- `server.js` serves public assets. `scripts/offline.js` exports a standalone copy.
