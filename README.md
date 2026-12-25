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

- **Light and Dark rerolls** puts the Weaver on Echo Cave under Providence. The Weaver can reroll either die. Echo Cave can reroll Dark. Providence needs a Light face of 1. Tap the highlighted dice or the relevant card to see the options.
- **Oppression · Light 6** shows one mandatory reroll. A second 6 stands when Oppression acts alone.
- **The Narrow Gate + Oppression** starts at Light 6 and Dark 4. The Gate rerolls Light to 6, then Oppression rerolls it to 2. Each card acts once. Keep the third Light face even if it is a 6. Optional dice abilities come afterward.
- **The Rampart + Reversal** starts at Light 6 and Dark 2. The lower die wins under Reversal. You may stay at the Rampart because Dark won and either die can supply the 6. The Alchemist can flip only Light 6 to 1 here. Replace the dice with matching faces to see the Alchemist fall silent.
- **Meet on Light I** lets Player 1 move one step into Light to meet Player 2. Choose **Give Guide** to give the Shepherd before ending the turn. Player 2 keeps the Seer.
- **Sunless Court · blocked sky** shows why a visible Celestial can be inactive for one turn.
- **The Crossroads · Lost** lets a player without a Guide reroll both dice.
- **Stacked skies** shows Radiance, Duality, Communion, Isolation and Transcendence together. The five revealed cards produce four effects because Isolation suppresses Communion. Roll to borrow the Seer or use movement bonuses.
- **Guardian · rescue** lets a companion catch a fall through an empty Dark location.
- **Undertow + Duality · fall** starts at Dark I with an empty Dark III. Select the Precipice. The Guardian can catch you at Dark III. Decline to fall all the way.
- **Summit · Transcendence** starts at the Summit with the Alchemist in hand and the Architect watching. Use the Architect before rolling or while deciding the roll. Both Guides can help in the same test.
- **Shepherd · three gifts** starts at Dark I with the Shepherd and Weaver. Send the Weaver, pick up the Seer and send it too. Use Playtest to roll Light 2 and Dark 5. Pick up the Architect at Dark II, swap two Paths if you like and send the Architect before ending your turn. With two players, the only recipient has room for two gifts.
- **Fool + Reversal** shows Light 2 and Dark 6. Swap the Fool for the Seer to change the winner without rerolling.
- **Seer · catch a fall** starts at Dark IV. Move to Dark III and leave the Seer behind. On the next turn, use Playtest to roll Dark higher at Equilibrium. The Seer catches the fall.
- **Harmony · optional rerolls** starts on Echo Cave with Light 1 and Dark 5. Tap either die to see the Weaver, Echo Cave and Providence. Each rerolls both dice. The Alchemist can flip the pair to Light 6 and Dark 2.
- **Harmony · stacked sixes** starts at the Narrow Gate. The Gate rerolls 6 / 4 to 6 / 2. Light is still 6, so Oppression rerolls both dice again to 3 / 5.
- **Harmony · double sixes** lets you choose a Celestial or flip both dice with the Alchemist for Quiet Skies. Try replacing the dice with double ones to reverse the choice.
- **Equilibrium · Undertow** starts Lost with double fives. Undertow carries you past the Weaver at Dark I. The Guardian can catch you at Dark II. Otherwise you fall to Dark IV.
- **Transcendence · Mercy’s Well** starts Lost at Dark I with double threes. Take the Wanderer to reveal a Celestial, or leave it watching Dark I and use its extra step to reach Light I. Picking it up and putting it back lets you compare the choices on the same roll.

## Rules at a glance

Choose a face-down Celestial to begin. Guided doubles of 2–6 normally reveal another card in place. Guided double ones clear and reshuffle the whole spread. With all twelve revealed, further draws leave the sky unchanged. Isolation overrides Communion.

Manage companions before rolling, while the dice are showing and after arriving, until **End turn**. Only the active player can give, and only to a willing player with room on the same space. Communion extends ordinary gifts across any distance before rolling. Isolation blocks gifts and the Martyr. Celestials apply at Equilibrium from the opening reveal. Entering Equilibrium still requires no Guide.

The Shepherd can send another Guide you carry across any distance as often as you like. You can even send one to free a slot while discovering a Dark Guide. The Shepherd itself can be given through ordinary sharing. A Dark Guide can be picked up, left behind, or swapped. A Light watcher always needs a replacement.

Each active Guide except the Shepherd may act once per turn when eligible. Exchanging a Guide never refreshes its ability. The Fool passively ignores helpful and harmful Path and Celestial effects. After a swap, ongoing effects and legal destinations update immediately. Completed actions stand.

Transcendence is Light and grants access to the Guide watching your location without changing your hand. Harmony is Neutral. While active, rerolls and flips affect both dice together. Each ability keeps its own use limit. Path bonuses still apply when comparing totals. Each alignment has four Celestials. Sunless Court blocks Transcendence, including a watching Fool, while Harmony still works there.

On a Dark win, count one step plus one for each active forced effect, Undertow and Glass Ridge. If that landing is empty, a fall continues to the next Guide or the end of that side. On the Dark side the Guardian can catch you at the first empty landing after those steps. The Ledge can stop you there. Duality offers an extra step only before a fall begins. On a Light win you choose the direction. Radiance offers one extra step toward Light and Duality offers one extra step in either direction.

The Architect may swap two revealed ordinary Paths on one side once during your turn, even after arriving. The dice, vows, players and watching Guides stay in place.

Finish the turn when you reach the Summit or the Precipice and test on your next turn. All Celestials and Guides follow their usual activation conditions. Tests offer no movement bonuses. Guided ties count as Light. Lost ties count as Dark. Neither tie changes the sky, even on double ones. Returning to IV still leaves time to use an eligible Guide or give one away.

The Alchemist may flip the higher die to its opposite face once after rolling, including during a threshold test. Compare the current faces before bonuses or Reversal. Normally, matching faces prevent a flip. Under Harmony the Alchemist flips both dice together, even on doubles. Each die turns to its opposite face, so 1 becomes 6, 2 becomes 5 and 3 becomes 4, or vice versa. Other eligible rerolls are still available.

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
