# Celestial

Celestial is a cooperative card and dice game for one to four people. Four travelers make the journey together. Any one can bring the group to Enlightenment or fall into the Abyss and end the journey for everyone.

## Start a journey

- **Tutorial** takes you through an opening round on the real table. Choose a direction, use a Guide, help a companion, explore matching dice and skip ahead to the Summit. The rolls are scripted. Back, Replay and Exit tutorial leave existing games and practice history intact.
- **Play on this device** opens a shared screen without a server connection. Use **Set up players** or **New game** to enter names and assign travelers. Your browser saves the local journey when storage is available. Older tables with two or three tokens can finish under their original setup.
- **Create lobby** starts a private online table. Enter a name, then share **Copy invite link** or the six-character code. Friends can use **Join lobby** from another tab or device. Joining reserves a place until someone leaves. When everyone is present, the host chooses **Begin journey**. Everyone must join before play starts.

| People | Turn order | Travelers per person |
| --- | --- | --- |
| 1 | A, A, A, A | Four |
| 2 | A, B, A, B | Two each |
| 3 | A, B, A, C | Two for A, one each for B and C. The host can choose who leads two. |
| 4 | A, B, C, D | One each |

All four hands are visible. Each traveler keeps a separate hand and position. One person can lead the entire group. There are no bots.

Choose the journey length in local setup or as lobby host. The first number counts Dark locations and the second counts Light locations, including the Precipice and Summit. Each side uses four or eight shuffled ordinary Paths.

| Journey | Guides in hand at the start | Guides waiting in Darkness | Guides needed on the Light side |
| --- | --- | --- | --- |
| 5/5 (default) | One per traveler | 5 | 5 |
| 5/9 | One per traveler | 5 | All 9 |
| 9/9 | Everyone starts Lost | All 9 | All 9 |

## Online decisions and reconnects

The server deals cards, rolls dice, validates actions and sends the same visible board to every participant. It withholds unrevealed cards. Only the person leading the current traveler acts, except when another person's decision is needed. The recipient accepts or declines a gift or a call from Beacon Hill. The owner of the Martyr or Guardian decides whether to intervene. When someone controls both travelers, that person makes both decisions. Undo and Playtest stay on the local table.

Refresh in the same tab to recover your place. The invite contains only the lobby code. A private credential stays in session storage, so closing a tab can lose access. A disconnected traveler waits for the player to return. After a minute, the remaining players can open **Room** and remove the disconnected player to take over their travelers. Leaving deliberately hands off control immediately. The host role passes on if needed. A finished group's host can return everyone to the lobby.

## Playing at the table

Choose a face-down Celestial, then roll. When you have a choice, **select a highlighted Path card to move**. The arrow shows distance, a star marks a Wanderer move, and **Offer Guide** means you must leave a Guide there. The **i** on a highlighted Path lets you inspect it without moving. With a keyboard, use the left and right arrows between destinations and Enter to select.

Gold buttons advance the turn. Teal outlines identify available moves, dice changes, Guide abilities and Celestial choices. Dark is on the left and Light is on the right. Finish any landing choices before pressing **End turn**.

See the [review notes](REVIEW_NOTES.md) for decisions and additional checks.

## Run locally

Use Node.js 22 or later. The game and HTTP server have no package dependencies.

```sh
npm start
```

Open [localhost:3000](http://localhost:3000). To play offline, run `npm run build` and open the versioned HTML file in `dist/`. The export includes local play, the tutorial and practice. Online lobbies need the running server. On a LAN, enter through a server address reachable from every device so the copied invitation works for the group.

## Railway

Deploy from the repository root. Railway detects the `Dockerfile`, which starts `node server.js` as the unprivileged `node` user. Leave the custom build and start commands blank. The server listens on `0.0.0.0` using Railway's `PORT` or 3000 by default. Generate a domain in the service's public networking settings to share the game.

In each environment, set **Healthcheck Path** to `/health` and **Healthcheck Timeout** to **30 seconds** under **Settings → Deploy**. When migrating from `railway.json`, verify these settings before the first Docker deployment.

Run **one replica**. Online rooms live in the server process and expire after six hours without contact. A restart or deployment ends active rooms. Local saves are separate. Allow HTTP long polls to `/api/wait` to complete (up to 12 seconds).

## Public release checklist

- [ ] Persist online rooms in SQLite on a writable Railway volume. Test reconnecting after a restart or deployment with traveler assignments, hidden cards, dice and pending decisions intact.

## Playtest dice and card interactions

Open **Playtest** and choose a scenario. Presets use a 5/5 board. Use **Undo** to reverse individual changes. Practice stays separate in the current tab, including across refreshes when storage is available. Select **Return to journey** to leave practice.

- **Light and Dark rerolls** puts the Weaver on Echo Cave under Providence. The Weaver can reroll either die. Echo Cave can reroll Dark. Providence needs a Light face of 1. Tap the highlighted dice or the relevant card to see the options.
- **Oppression · Light 6** shows one mandatory reroll. A second 6 stands when Oppression acts alone.
- **The Narrow Gate + Oppression** starts at Light 6 and Dark 4. The Gate rerolls Light to 6, then Oppression rerolls it to 2. Each card acts once. Keep the third Light face even if it is a 6. Optional dice abilities come afterward.
- **The Rampart + Reversal** starts at Light 6 and Dark 2. The lower die wins under Reversal. You may stay at the Rampart because Dark won and either die can supply the 6. The Alchemist can flip only Light 6 to 1 here. Replace the dice with matching faces to see the Alchemist fall silent.
- **Meet on Light I** lets Player 1 move one step into Light to meet Player 2. Choose **Give Guide** to give the Shepherd before ending the turn. Player 2 keeps the Seer.
- **Sunless Court · blocked sky** shows why a visible Celestial can be inactive for one turn.
- **The Crossroads · Lost** lets a player without a Guide reroll both dice.
- **Stacked skies** shows Radiance, Duality, Communion, Isolation and Transcendence together. The five revealed cards produce four effects because Isolation suppresses Communion. Roll to borrow the Seer or use movement bonuses.
- **Guardian · rescue** starts at Light 2 and Dark 5. Accept the rescue and pick up the Guardian to protect another traveler on their turn.
- **Guardian · Hard Fall** repeats that rescue with Light 2 and Dark 6. Leave the dice unchanged and accept the rescue. The Guardian stays on the Path and the next traveler acts immediately. Try again with the Alchemist to avoid the fall.
- **Undertow + Duality · fall** starts at Dark I with an empty Dark III. The Guardian can catch you at Dark III. Decline to fall all the way to the Precipice.
- **Summit · Transcendence** starts at the Summit with the Alchemist in hand and the Architect watching. Use the Architect before rolling or while deciding the roll. Both Guides can help in the same test.
- **Shepherd · one gift** starts at Dark I with the Shepherd and Weaver. Send the Weaver, then pick up the Seer. The Shepherd has acted this turn. Try leaving the Seer and moving to Dark II to see that a new pickup still uses the same turn.
- **Fool + Reversal** shows Light 2 and Dark 6. Swap the Fool for the Seer to change the winner without rerolling.
- **Seer · catch a fall** starts at Dark IV. Move to Dark III and leave the Seer behind. On the next turn, use Playtest to roll Dark higher at Origin. The Seer catches the fall.
- **Harmony · optional rerolls** starts on Echo Cave with Light 1 and Dark 5. Tap either die to see the Weaver, Echo Cave and Providence. Each rerolls both dice. The Alchemist can flip the pair to Light 6 and Dark 2.
- **Harmony · stacked sixes** starts at the Narrow Gate. The Gate rerolls 6 / 4 to 6 / 2. Light is still 6, so Oppression rerolls both dice again to 3 / 5.
- **Harmony · double sixes** lets you choose a Celestial or flip both dice with the Alchemist for Quiet Skies. Try replacing the dice with double ones to reverse the choice.
- **Origin · Undertow** starts Lost with Light 4 and Dark 5. The Lost bonus brings Dark to 6, so this is an ordinary fall. Undertow carries you past the Weaver at Dark I. The Guardian can catch you at Dark II. Otherwise you fall to Dark IV.
- **Transcendence · Mercy’s Well** starts Lost with Light 4 and Dark 3. The extra point for Dark creates Balance, which Mercy’s Well turns into Light. Take the Wanderer and Reversal gives Dark the win. Leave the Wanderer watching Dark I to restore Balance and borrow its extra step toward Light I.
- **Beacon Hill · rescue** invites a traveler back from the Precipice. Their next turn starts on Beacon Hill, safely away from the Abyss Roll.
- **Temple of Return · shortcut** allows a direct move from Origin to Light III. Light I and II stay hidden, and both still need Guides before anyone can enter the Summit.
- **Shrine of Vows · fixed dice** keeps Light 6 and Dark 2 despite Oppression, the Weaver and the Alchemist. The extra step from the Light 6 is still available.
- **Light 6 · extra step** gives one or two steps in either direction. Offer the Architect on Light II to leave a gap at Light I.
- **Return across a gap** starts Lost at Light III. Stay there or go back to the Guide at Light I, crossing an unexplored Light II.
- **Communion · give before and after** lets you give across the table. Check that giving pauses while you decide the roll and returns after an ordinary Light or Dark win.

## Rules at a glance

Choose a face-down Celestial to begin. Resolve the dice after any rerolls and flips, including at a threshold.

1. **Matching faces** keep every traveler in place. Double ones clear and reshuffle the spread. Other pairs reveal another Celestial unless all twelve are already active.
2. **Different faces** use the Guides in hand. Lost (zero) adds 1 to Dark, Guided (one) gives no bonus and Attuned (two) adds 1 to Light. The higher total wins, or the lower under Reversal.
3. **Balance** means unequal faces with equal totals. Stay in place with the same sky. Mercy’s Well turns Balance into a Light win. The Fault Line turns it into a Dark win.

At the Shrine of Vows, the dice cannot be flipped or rerolled, including by Oppression. Hand bonuses and Reversal still apply.

You may pick up, leave or swap a Dark Guide before rolling, while deciding the roll and after an ordinary landing. A Light watcher always needs a replacement. Celestials apply at Origin from the opening reveal. Entering Origin still requires no Guide.

**Give before rolling or after resolving the roll.** Only the active player can give. Giving pauses during dice decisions and resumes after an ordinary fall or rescue. A Hard Fall ends your turn on arrival.

Give to a willing player with room on your space. Communion extends that reach across the table. The Shepherd can send one other companion any distance during the same windows, once per turn. You can give the Shepherd itself through ordinary sharing. Isolation blocks gifts and the Martyr.

Each active Guide may act once per turn when eligible. Exchanging a Guide never refreshes its ability. The Fool passively ignores helpful and harmful Path and Celestial effects. After a swap, ongoing effects and legal destinations update immediately. Completed actions stand.

Transcendence is Light and grants access to the Guide watching your location without changing your hand. Harmony is Neutral. While active, rerolls and flips affect both dice together. Each ability keeps its own use limit. Hand bonuses still apply when comparing different faces. Each alignment has four Celestials. Sunless Court blocks Transcendence, including a watching Fool, while Harmony still works there.

Once Dark wins and no choices remain, you descend automatically. Count one step plus one for each active forced effect, Undertow and Glass Ridge. If that landing is empty, a fall continues to the next Guide or the end of that side. On the Dark side the Guardian can catch you at the first empty landing after those steps. The Ledge can stop you there. The Rampart lets you stay on a Dark win with a 6. Duality never adds a step on a Dark win.

**Hard Fall.** Resolve all dice changes first. If Dark wins outright with a 6 showing on the Dark die and you descend, your turn ends automatically on landing. A 6 with a bonus counts. A 5 with a bonus and double sixes are exempt. The Guardian can still catch you and the Ledge can still shorten the fall. Either way, you cannot pick up, leave, swap, use or give Guides on arrival. Staying at the Rampart avoids the fall entirely.

On a Light win, choose a step in either direction. A 6 showing on the Light die, Duality and the Wanderer each offer an extra step either way. Radiance and Sunrise Pass each offer one toward Light. These bonuses stack. You can jump gaps. A Light destination needs a Guide, which you can offer on arrival.

- **Retrace** toward Dark along a continuous stretch of discovered locations, even through Origin. If an empty Light space is immediately behind you, you may return directly to the nearest lower guided Light space or Origin. Each option uses your whole move.
- **Temple of Return** lets you travel directly to the revealed, guided Temple on a Light win from Origin or Light. This shortcut only reaches the Temple. Intervening spaces can remain undiscovered.
- **Beacon Hill** lets you call a willing traveler from anywhere in Darkness, including the Precipice, once per turn while standing here. Use it before moving or on arrival. The traveler keeps their companions. Their next turn starts here.

The Architect may swap two revealed ordinary Paths on one side once during your turn, even after arriving. The dice, players and watching Guides stay in place.

Every ordinary Light Path needs a Guide before anyone enters the Summit. You can offer the last Guide on the Summit itself. Finish the turn on arrival at either threshold and test on your next turn. At the Summit, Light wins the game for everyone. At the Precipice, Dark ends the journey in the Abyss. An opposite result takes you back one space toward Origin. You may give after returning. Matching faces or Balance keep you at the threshold until your next turn. Tests offer no movement bonuses and cannot cause a Hard Fall.

The Alchemist may flip the higher die to its opposite face once after rolling, including during a threshold test. Compare the current faces before bonuses or Reversal. Normally, matching faces prevent a flip. Under Harmony the Alchemist flips both dice together, even on doubles. Each die turns to its opposite face, so 1 becomes 6, 2 becomes 5 and 3 becomes 4, or vice versa. Other eligible rerolls are still available.

## Tests

```sh
npm test
```

The Node tests exercise the rules, turn permissions, hidden information, room lifetimes, reconnects and HTTP server. For the optional browser checks, install Python Playwright and Chromium, start the server, and run the following in a second terminal.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py http://localhost:3000
python tests/tutorial.py http://localhost:3000
python tests/multiplayer.py http://localhost:3000
```

The board and tutorial checks also accept a file URL for the offline export. The multiplayer check opens isolated desktop and mobile contexts on the served game. Set `CHROMIUM_PATH` to use an existing Chromium executable.

## Where to make changes

- `public/cards.js` contains names and printed abilities.
- `public/engine.js` resolves turns, available actions, transfers, movement and thresholds.
- `public/table.js` draws the table and handles player choices.
- `public/menus.js` contains card details, rules and setup.
- `public/storage.js` validates and migrates saves, manages recovery and separates practice from play.
- `public/practice.js` contains the playtest controls and presets.
- `public/index.html` and `public/styles.css` define the layout.
- `public/lobby.js` runs the home screen, lobby and synchronization. `public/seats.js` maps people to travelers for both modes.
- `public/tutorial.js` contains the guided exercises. `public/tutorial.css` styles their instructions.
- `match.js` runs the bundled rules for each room. `public/actions.js` defines the shared action names.
- `rooms.js` tracks membership, presence and control. `server.js` handles the room API and public assets.
- `scripts/offline.js` exports a standalone copy.

## Card artwork

Follow the [Celestial art direction](ART_DIRECTION.md) when designing new cards or tabletop mockups.
