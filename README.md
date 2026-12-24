# Celestial

Celestial is a cooperative card and dice game for two to four players at one table. Each player moves independently. Anyone can win Enlightenment for the group, and a single fall into the Abyss ends the journey.

This is a shared-screen prototype. The host serves the game to a browser. Each browser maintains its own game in local storage. Opening a link on a second device starts a separate table.

## Playing at the table

Choose a face-down Celestial, then roll. **Select a highlighted Path card to move**. The arrow shows distance, a star marks a Wanderer move, and **Offer Guide** means you must leave a Guide there. The **i** on a highlighted Path lets you inspect it without moving. With a keyboard, use the left and right arrows between destinations and Enter to select.

Gold buttons advance the turn. Teal outlines identify available moves, dice changes, Guide abilities and Celestial choices. Dark is on the left and Light is on the right. Finish any landing choices before pressing **End turn**.

See the [0.8.0 review follow-up](REVIEW_NOTES.md) for the changes, rule decisions and remaining limits.

## Run locally

Use Node.js 22 or later. The game and HTTP server have no package dependencies.

```sh
npm start
```

Open [localhost:3000](http://localhost:3000). To play offline, run `npm run build` and open the versioned HTML file in `dist/`. The export includes the same rules, UI and artwork as the hosted build.

## Railway

Connect the service to the development branch at the repository root. The included `railway.json` starts the server with `npm start` and checks `/health`. The server listens on `0.0.0.0` using the supplied `PORT` value. No database, API credentials or custom environment variables are required. Generate a domain in the service's public networking settings to share the game.

## Playtest dice and card interactions

Open **Playtest** and choose a scenario. Use **Undo** to reverse individual changes. Practice stays separate in the current tab, including across refreshes when storage is available. Select **Return to journey** to leave practice.

- **Light and Dark rerolls** starts with Light 1 and Dark 5 at Echo Cave. Tap Light to choose Providence, the Weaver or the Seer. Tap Dark to choose Echo Cave, the Weaver or the Seer. The Seer rerolls both dice. Each effect can be used once per turn. Providence requires a Light 1.
- **Oppression · Light 6** shows one mandatory reroll. A second 6 stands when Oppression acts alone.
- **The Narrow Gate + Oppression** starts at Light 6 and Dark 4. The Gate rerolls Light to 6, then Oppression rerolls it to 2. Each card acts once. Keep the third Light face even if it is a 6. Optional dice abilities come afterward.
- **The Rampart + Reversal** starts at Light 6 and Dark 2. The lower die wins under Reversal. You may stay at the Rampart because Dark won and either die can supply the 6. The Alchemist can flip only Light 6 to 1 here. Replace the dice with matching faces to see the Alchemist fall silent.
- **Meet on Light I** lets Player 1 move one step into Light to meet Player 2. Choose **Give Guide** to give the Shepherd before ending the turn. Player 2 keeps the Seer.
- **Sunless Court · blocked sky** shows why a visible Celestial can be inactive for one turn.
- **The Crossroads · Lost** lets a player without a Guide reroll both dice.
- **Stacked skies** shows Radiance, Duality, Communion, Isolation and Transcendence together. The five revealed cards produce four effects because Isolation suppresses Communion. Roll to borrow the Seer or use movement bonuses.
- **Guardian · rescue** lets a companion catch a fall through an empty Dark location.

Choose a face-down Celestial to begin. Guided doubles of 2–6 normally reveal another card in place. Guided double ones clear and reshuffle the whole spread. With all twelve revealed, further draws leave the sky unchanged. Isolation overrides Communion.

Before rolling and again after resolving the turn, the active player may offer a Guide to someone on the same space, including Equilibrium. Finish any landing choices first. Only the active player can give. Both players must agree and the recipient needs a free slot. A Lost player can receive a gift on someone else's turn.

Communion extends gifts across any distance before rolling. You can give the Shepherd through normal sharing, including Communion. The Shepherd's own ability sends a different Guide anywhere before rolling or while deciding the roll. Isolation blocks sharing. Equilibrium suspends all Celestial effects.

The Fool automatically ignores helpful and harmful Path and Celestial effects while accompanying you. Other Guides act once per turn at their stated time. You can pick up a waiting Dark Guide with a free slot before rolling or at turn end. A Light watcher always needs a replacement.

Reach the Summit or the Precipice, finish the turn and test on your next turn. Threshold tests disable sharing and ignore Paths and Celestials. Lost ties count as Dark and Guided ties count as Light, including double ones. On returning to IV you can give again under the normal rules, including Isolation.

The Alchemist may flip the higher die to its opposite face once after rolling, including during a threshold test. Compare the current faces before bonuses or Reversal. The Alchemist can create a tie and cannot change matching faces. Other eligible rerolls are still available.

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
- `public/menus.js` contains card details, rules and setup.
- `public/storage.js` validates and migrates saves, manages recovery and separates practice from play.
- `public/practice.js` contains the playtest controls and presets.
- `public/index.html` and `public/styles.css` define the layout.
- `server.js` serves public assets. `scripts/offline.js` exports a standalone copy.

## Card artwork

Follow the [Celestial art direction](ART_DIRECTION.md) when designing new cards or tabletop mockups.
