# Celestial

Celestial is a cooperative card and dice game for one to four people. Four travelers make the journey together. Any one can bring the group to Enlightenment or fall into the Abyss and end the journey for everyone.

## Start a journey

Choose **Begin journey** to see **Gather your companions**. Enter a name and create a room or use a friend's code to join. An invitation opens the form with the code filled in. **Tutorial** on the title or the form opens Skyward. When you exit, the game returns to the screen you came from and keeps the name, code and view preference.

Production uses Skyward for every journey and for the Tutorial. In development, choose **Table** or **Skyward** under **Your view** while setting up the room. Table is the development default. Everyone can choose independently and change views from **Room** during play. The choice stays in this browser. Both views share the same rules, turn, decisions and sounds.

In Skyward, choose a star above Origin to begin. The camera follows the first star to the starting traveler. Drag to orbit and scroll to zoom. On a touchscreen, drag with one finger to orbit and pinch with two to zoom. After the first star lands, right-drag or use WASD to pan. Double-click the board to focus on the active traveler. Select an island to travel there. Select any Path name to preview it without moving. An undiscovered Path shows the location and any visible signs of a Guide. Its card stays hidden until someone lands there. On crowded phone boards, use the arrows to check your destination and tap **Move** to confirm. Only the final landing clears the mist and resolves the Path. Arrival choices wait until the traveler finishes moving. Press **G** to open or close the Guide book and **1–4** to switch travelers. Facing Light, a falling traveler stumbles backward. Facing Dark, they fall forward.

In Skyward, press **Space** to roll. Press **Esc** to open the Journey menu, move with **WASD** or the arrow keys, and press **F** to select **Keyboard shortcuts**. On the board, **F** focuses the active traveler.

- **Tutorial** takes you through an opening round on the real table. Choose a direction, use a Guide, help a companion, explore matching dice and skip ahead to the Summit. The rolls are scripted. Back, Replay and Exit tutorial leave existing games and practice history intact.
- **Solo play** uses the same room. Start the journey without inviting anyone to lead all four travelers.
- **Play on this device** is available for development and the offline test export. The public beta leaves local saves untouched and only reconnects to online games.
- **Browse rooms** shows online rooms whose hosts opted in. Rooms start private. Selecting **List in Browse rooms** publishes the room code, host name, journey and player count. Unlisting hides the room from new searches. Anyone who already has the code can still join. Full rooms and rooms without a connected host disappear from the list. Starting a game or changing hosts clears the listing.
- **Create room** starts a private online table. Enter a name, then select the room code to copy it or choose **Copy invite link**. Friends can paste either into the room code field on the same site and choose **Join room**. Joining reserves a place until someone leaves. Guests choose **Mark ready** and can select **Wait** to withdraw their confirmation. The host is ready by default and can choose **Begin journey** when everyone is online and ready. Changing the journey, group or seat assignment clears guest readiness. Everyone must join before play starts.

| People | Turn order | Travelers per person |
| --- | --- | --- |
| 1 | A, A, A, A | Four |
| 2 | A, B, A, B | Two each |
| 3 | A, B, A, C | Two for A, one each for B and C. The host can choose who leads two. |
| 4 | A, B, C, D | One each |

All four hands are visible. Each traveler keeps a separate hand and position. One person can lead the entire group. There are no bots.

To react in either view, press **R** or select the smile beside Sound. Choose a traveler you control with **1–4** or a portrait. Click an emote, or use **WASD** and **F** to send it. You can react on another person's turn. Reactions pause during scripted animations and disappear after a few seconds. They never enter the journey log.

Choose your journey in local setup or as room host.

| Journey | Guides in hand at the start | Guides waiting in Darkness | Guides needed on the Light side |
| --- | --- | --- | --- |
| Departure (default) | One per traveler | 5 | 5 |
| Awakening | One per traveler | 5 | All 9 |
| Transcendence | Everyone starts Lost | All 9 | All 9 |

## Online decisions and reconnects

The server deals cards, rolls dice, validates actions and sends the same visible board to every participant. It withholds unrevealed cards. Only the person leading the current traveler acts, except when another person's decision is needed. A traveler can accept or decline a Guide or a call from Beacon Hill. When the Shepherd asks for help, the traveler chooses which Guide to send or may decline. The owner of the Martyr or Guardian decides whether to intervene. When someone controls both travelers, that person makes both decisions. Undo and Playtest stay on the local table.

Your table immediately shows choices about a visible Guide at your location, the Architect's swap and the Alchemist's flip. You can follow these with another action, including **Roll dice** or **End turn**. The server checks each action in order. Other players see confirmed changes. If a decision is rejected or the connection drops, your table returns to the confirmed board and cancels pending choices.

Refresh in the same tab to recover your place. The invite contains only the room code. A private credential stays in session storage, so closing a tab can lose access. A disconnected traveler waits for the player to return. After a minute, the remaining players can open **Room** and remove the disconnected player to take over their travelers. Leaving deliberately hands off control immediately. The host role passes on if needed. A finished group's host can return everyone to the room.

## Playing at the table

Choose a face-down Celestial, then roll. When you have a choice, **select a highlighted Path card to move**. The arrow shows distance, a star marks a Wanderer move, and **Offer Guide** means you must leave a Guide there. The **i** on a highlighted Path lets you inspect it without moving. With a keyboard, use the left and right arrows between destinations and Enter to select.

Gold buttons advance the turn. Teal outlines identify available moves, dice changes, Guide abilities and Celestial choices. Dark is on the left and Light is on the right. Finish any landing choices before pressing **End turn**.

## Sound

Use the speaker on the home screen or at the table to adjust **Master**, **Music** and **Effects** or **Mute all**. This browser remembers your settings. Music starts as the page loads when your browser allows autoplay. Otherwise, a click, tap or keypress starts it. Audio pauses while the tab is hidden.

Origin plays softly on the home screen and in the room. The same loop continues through the entire tutorial, including the Summit and ending. **Begin journey** restarts Origin alongside the opening message. Five seconds later, the board comes fully into view on the first note. Click or press Escape to reveal the board early while the music continues.

The **Soundtrack** player is available only on the development server. Choose **Play all** to hear all eleven themes in sequence. Choose a title or use the arrows to jump between tracks. You can pause, resume or drag the timeline to a particular moment. **End preview** or close Sound to return to the music for the current board. Development and offline test builds also include **Animation sounds** to audition individual cues. Listening only affects your browser.

Each ordinary landing makes a footstep sound. When you offer a Guide, its sound replaces the last footstep. The Martyr and traveler reach the Light Path together. The Guardian arrives in time to catch a fall. In Skyward, a dice Guide or the Architect shines when used, including a Guide borrowed through Transcendence.

Your dice start moving and sounding on click. Actions that update your board immediately play their sounds once, even if confirmation takes a moment. Other players hear the result when the server confirms it. Returning to a room skips earlier events. You can keep playing if sound is unavailable.

Listen for a wood tap when you finish a turn, a bell when your next traveler begins, and a soft brush when the turn passes between other players. Solo play and the tutorial use only the soft brush between turns. The local table follows the solo setting until you choose multiple players in setup.

The music follows the farthest traveler on each side. The midpoint is III on a five-space side or V on a nine-space side. The midpoint theme lasts until someone reaches that side’s threshold or everyone moves closer to Origin.

| Light progress | Before Dark midpoint | Dark midpoint | Precipice |
| --- | --- | --- | --- |
| Before Light midpoint | Origin | Darkness | Precipice |
| Light midpoint | Light | Balance | Undertone |
| Summit | Summit | Tension | Thresholds |

Enlightenment and the Abyss each have their own music that continues through the result. Returning home brings back quiet Origin.

See the [review notes](REVIEW_NOTES.md) for decisions and additional checks.

## Custom travelers

In the room, select one of your portraits or **My travelers**. The top row shows the travelers you lead. When you lead just one, the game selects it for you. Select an original or saved design to preview it, then choose **Use for** followed by your traveler’s name. **Equipped** marks the current look.

- **Create traveler** starts a fresh design. **Customize** uses an existing look as your starting point. Name the design in up to eight characters. The name belongs to the design and leaves your room name unchanged.
- Choose a hairstyle and skin tone, customize your cloak and scarf, and position an accessory. Each color row ends in a custom color picker. **Draw accessory** opens a nine-by-nine pixel grid with four shades and an eraser. Use the arrows or A and D to preview animations.
- **Export** opens the selected traveler’s JSON. Choose **Copy JSON**, then **Import** in the other browser. Paste the design, choose **Preview**, then **Save**.
- **Import** lets you copy the prompt for a character image you have permission to use. Paste the JSON response and choose **Preview** to open the same editor. A design can be up to 4 KB.
- **Save** stores up to four custom designs in this browser on this site. The four originals have their own row. **Edit** updates the selected saved design in place. If all four slots are full, saving a new design asks you to choose and confirm which one to replace. **Delete** asks before removing the saved copy. Clearing site data also clears saved designs.
- Saving, editing and deleting leave equipped travelers as they are. Select **Use for** to apply your changes. In online play, the server checks ownership and shares the equipped look with the current room. It stays with the room on reconnect. There is no public collection. The local preview keeps choices on this device.

## Run locally

Use Node.js 22 or later and install the locked dependencies.

```sh
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). To play offline, run `npm run build` and open the versioned HTML file in `dist/`. The export includes local play, the tutorial and practice. Online rooms need the running server. On a LAN, enter through a server address reachable from every device so the copied invitation works for the group.

## Railway

Deploy from the repository root. Railway detects the `Dockerfile`, which starts `node server.js` as the unprivileged `node` user. Leave the custom build and start commands blank. The server listens on `0.0.0.0` using Railway's `PORT` or 3000 by default. Generate a domain in the service's public networking settings to share the game.

In each environment, set **Healthcheck Path** to `/health` and **Healthcheck Timeout** to **30 seconds** under **Settings → Deploy**. When migrating from `railway.json`, verify these settings before the first Docker deployment.

Deploy the public beta from `main`. The server uses Railway’s `RAILWAY_GIT_BRANCH` to enable local play and practice only on `development`. Production containers without a branch also default to rooms and Tutorial.

Run **one replica**. Online rooms live in the server process and expire after six hours without contact. A restart or deployment ends active rooms. Local saves are separate. Allow WebSocket upgrades and Socket.IO polling on `/socket.io/`. The browser prefers WebSocket and falls back to polling when necessary. On reconnect, the tab authenticates again and fetches the full public board without resending any move.

## Public release checklist

- [ ] Persist online rooms in SQLite on a writable Railway volume. Test reconnecting after a restart or deployment with traveler assignments, hidden cards, dice and pending decisions intact.

## Playtest dice and card interactions

Open **Playtest** and choose a scenario. Presets use Departure. Use **Undo** to reverse individual changes. Practice stays separate in the current tab, including across refreshes when storage is available. Select **Return to journey** to leave practice.

- **Light and Dark rerolls** puts the Weaver on Echo Cave under Providence. The Weaver can reroll either die. Echo Cave can reroll Dark. Providence needs a Light face of 1. Tap the highlighted dice or the relevant card to see the options.
- **Oppression · Light 6** pauses on the opening six. Press **Reroll Light** to continue. A second six stands.
- **The Observatory · choose a star** gives you matching 3s. Select two face-down Celestials, then awaken one. The other returns face down.
- **The Rampart + Reversal** starts at Light 6 and Dark 2. The lower die wins under Reversal. You may stay at the Rampart because Dark won and either die can supply the 6. The Alchemist can flip only Light 6 to 1 here. Replace the dice with matching faces to see the Alchemist fall silent.
- **Meet on Light I** lets Player 1 move one step into Light to meet Player 2. Choose **Give Guide** to give the Shepherd before ending the turn. Player 2 keeps the Seer.
- **Sunless Court · blocked sky** shows why a visible Celestial can be inactive for one turn.
- **The Weeping Willow · Lost** adds 1 to Light on unequal faces. A Lost traveler also adds 1 to Dark. Try taking a Guide and watch the totals change.
- **Stacked skies** shows Radiance, Duality, Communion, Isolation and Transcendence together. Borrow the Seer or set the dice to 3 / 3 and use Communion to quiet Isolation.
- **Guardian · rescue** starts at Light 2 and Dark 5. Accept the rescue and pick up the Guardian to protect another traveler on their turn.
- **Guardian · Hard Fall** starts at Origin with Light 2 and Dark 6. Select the fall to Dark III. The Guardian can catch you at Dark II, where you can pick it up and protect another traveler. Decline the rescue to land on Dark III instead.
- **Undertow + Duality · fall** starts at Dark I with an empty Dark III. The Guardian can catch you at Dark III. Decline to fall all the way to the Precipice.
- **Summit · Transcendence** starts at the Summit with the Alchemist in hand and the Architect watching. Use the Architect before rolling or while deciding the roll. Both Guides can help in the same test.
- **Shepherd · send once** starts at Dark I with the Shepherd and Weaver. Send the Weaver, then pick up the Seer. The Shepherd has acted this turn. Try leaving the Seer and moving to Dark II to see that a new pickup still uses the same turn.
- **Shepherd · request** starts Lost at Light II. Use Transcendence to ask Player 2 for help through the watching Shepherd. Player 2 can send the Guardian or Wanderer, or decline.
- **Fool + Reversal** shows Light 2 and Dark 6. Swap the Fool for the Seer to change the winner without rerolling.
- **Seer · catch a fall** starts at Dark IV. Move to Dark III and leave the Seer behind. On the next turn, use Playtest to roll Dark higher at Origin. The Seer catches the fall.
- **Duality · optional rerolls** starts on Echo Cave with Light 1 and Dark 5. Tap either die to see the Weaver, Echo Cave and Providence. Each rerolls both dice. The Alchemist can flip the pair to Light 6 and Dark 2.
- **Duality + Oppression** starts at Light 6 and Dark 4. Press **Reroll both dice** to get Light 3 and Dark 5.
- **Duality · double sixes** lets you choose a Celestial or flip both dice with the Alchemist for Quiet Skies. Try replacing the dice with double ones to reverse the choice.
- **Origin · Undertow** starts Lost with Light 4 and Dark 5. The Lost bonus brings Dark to 6, so this is an ordinary fall. Undertow carries you past the Weaver at Dark I. The Guardian can catch you at Dark II. Otherwise you fall to Dark IV.
- **Transcendence · Mercy’s Well** starts Lost with Light 4 and Dark 3. The extra point for Dark creates Balance, which Mercy’s Well turns into Light. Take the Wanderer and Reversal gives Dark the win. Leave the Wanderer watching Dark I to restore Balance and borrow its extra step toward Light I.
- **Beacon Hill · rescue** invites a traveler back from the Precipice. Their next turn starts on Beacon Hill, safely away from the Abyss Roll.
- **Temple of Return · shortcut** allows a direct move from Origin to Light III. Light I and II stay hidden and still need Guides before anyone can enter the Summit.
- **Shrine of Vows · fixed dice** keeps Light 6 and Dark 2 despite Oppression, the Weaver and the Alchemist. The extra step from the Light 6 is still available.
- **Light 6 · extra step** gives one or two steps in either direction. Offer the Architect on Light II to leave a gap at Light I.
- **Return across a gap** starts Lost at Light III. Stay there or go back to the Guide at Light I, crossing an unguarded Light II.
- **Harmony + Communion · Balance** starts Attuned at Light 4 and Dark 5. Harmony turns the equal totals into a Light win. Replace the dice with double fives to reveal a Celestial or use Communion.
- **The Fault Line + Harmony** starts with the same Balance. The active Fault Line takes precedence over Harmony and gives a Dark win.
- **Temple of Silence + Transcendence** shows a watching Weaver and two carried Guides. Try a swap. All three still fall under the Temple’s rule.
- **The Hidden Valley · Martyr** lets another player offer the Martyr as you enter. Swap your Weaver for the Martyr after landing.
- **The Observatory · Communion** starts with double fours. A traveler at the Observatory lets you look at two hidden cards and awaken one. You can also quiet Isolation through Communion before looking.

## Rules at a glance

Shuffle the twelve Celestials once at setup. Choose one face-down Celestial to begin. Each card keeps its place for the whole journey. Resolve the dice after any rerolls and flips, including at a threshold.

1. **Matching faces** take precedence over bonuses. Stay in place. Double ones bring Quiet Skies. Turn all Celestials face down in place, ending their effects. Pairs from 2 to 6 let you awaken a face-down Celestial. If you remember a card’s position, you can awaken it again.
2. **Different faces** use the Guides in hand. Lost (zero) adds 1 to Dark, Guided (one) gives no bonus and Attuned (two) adds 1 to Light. The Weeping Willow adds 1 to Light, so an Attuned traveler there adds 2. The higher total wins, or the lower under Reversal.
3. **Balance** means different die faces with equal totals. You usually stay in place. Mercy’s Well and Harmony each grant a Light win. The Fault Line gives a Dark win.

**Card effects** apply together whenever possible. When effects conflict, active Paths take precedence over Celestials.

**Communion** lets you quiet a Celestial instead of awakening one on a pair of 2s through 6s. Turn one face-up card face down in its own spot. You can choose Communion itself. This works even under Isolation or with all twelve cards face up. Double ones still clear the entire sky.

**The Observatory** is open while any traveler stands there, including one affected by the Fool. If the Fool affects the traveler revealing a Celestial, they reveal just one card. Otherwise, choose two face-down cards, look at both and awaken one. Return the other face down in its spot. If only one remains, reveal it as usual. Choose whether to use Communion before looking. Double ones still clear the sky.

**Oppression** pauses the turn when the initial Light die shows 6, even on double sixes. The active player must reroll Light once, or both dice under Duality. Then resolve the new roll normally. A later six cannot trigger Oppression again.

At the Shrine of Vows, the dice cannot be flipped or rerolled, including by Oppression. Hand bonuses and Reversal still apply.

**Benevolence** automatically makes Light Path effects dormant, even for Lost travelers. The Observatory and Temple of Return stay available. Sunless Court blocks Benevolence along with the other Light Celestials. While the Shrine of Vows is dormant, flips and rerolls work as usual, including the required Oppression reroll.

All travelers start at Origin. Only Origin, the Summit and the Precipice start face up. A traveler reveals the Path and any waiting Guide where they land. Jumping or falling past a hidden Path leaves it hidden. A discovered Path stays visible for everyone.

You may pick up, leave or swap a Dark Guide before rolling, while deciding the roll and after landing. A Light watcher always needs a replacement. Celestials apply at Origin from the opening reveal. Entering Origin still requires no Guide.

**Share Guides before rolling, while deciding a roll or after landing.** The active traveler initiates each transfer. Changing your hand immediately updates bonuses, abilities and destinations for an open roll. Resolve mandatory rerolls first. Once you commit to a move or sky change, finish resolving it before sharing again.

Use **Give Guide** to offer any Guide, including the Shepherd, to a traveler on your space. Both travelers must agree and the recipient needs room in hand. Isolation blocks giving, requesting and offering the Martyr.

**The Shepherd** can send another Guide or request one across any distance. The traveler you ask chooses which companion to send or declines. Once a Guide changes hands through the Shepherd, its ability is spent for the turn. With Transcendence, even a Lost traveler can ask through the Shepherd watching their space.

In **the Hidden Valley**, you cannot receive Guides from other travelers, even through the Shepherd. You can still swap a companion with the Guide watching that space. Another traveler may offer the Martyr to watch the Hidden Valley as you enter, or to watch your next Light destination as you leave.

Each active Guide may act once per turn when eligible. Exchanging a Guide never refreshes its ability. The Fool passively ignores helpful and harmful Path and Celestial effects. After a swap, ongoing effects and legal destinations update immediately. Completed actions stand.

**Transcendence** lets you use the Guide watching your location without changing your hand. Sunless Court blocks Light Celestials, including Transcendence. Neutral Celestials still apply there.

**Temple of Silence** prevents you from invoking Guides while you stand there, including a Guide borrowed through Transcendence. The restriction starts on arrival and ends as soon as you leave. The Fool’s passive protection overrides the Temple when you carry the Fool or when the Fool watches your space under Transcendence. Other travelers can still offer the Martyr or Guardian.

**Fall.** On a Dark win you must move one step toward Dark. Use eligible Guides and other abilities before committing, including the Architect. Select the highlighted destination to move, even if there is only one.

**Hard Fall.** If Dark wins outright with a final 6 on the Dark die, move two steps toward Dark. A 6 with a bonus counts. A 5 with a bonus, double sixes and threshold tests are exempt. After either kind of fall, you may pick up, leave, swap, use and give Guides as usual before choosing **End turn**.

Undertow and Glass Ridge each add one required step. Together they can bring a Hard Fall to four steps. Count those steps first. An empty landing drops you to the next Guide or the end of that side. In Darkness the Guardian can catch you at the first empty landing after the required steps. The Ledge can stop you there. The Rampart lets you stay on a Dark win with a 6.

On a Light win, choose a step in either direction. A 6 showing on the Light die and the Wanderer each offer an extra step either way. Radiance and Sunrise Pass each offer one toward Light. These bonuses stack. You can jump gaps. A Light destination needs a Guide, which you can offer on arrival.

**Retrace** toward Dark along a continuous stretch of discovered locations, even through Origin. If an empty Light space is immediately behind you, you may return directly to the nearest lower guided Light space or Origin. Each option uses your whole move.

**Temple of Return** lets you travel directly to the revealed Temple on a Light win from Origin or Light if a Guide watches it. The trip uses your whole move. You can cross gaps, but you can only land at the Temple. If the Fool affects you where you start, you cannot take the shortcut. The Fool watching the Temple counts as a Guide and can affect you upon arrival under Transcendence.

**Beacon Hill** lets you call one willing traveler per turn from deeper in Darkness, including the Precipice. You can call while standing there, even on arrival. You keep your move and the traveler brings their companions. Watching Guides stay in place. The Fool and Eclipse block the call.

Use the Architect once during your turn, even after arriving. Select a highlighted Path on the board, then another revealed ordinary Path on the same side. Selecting the first again clears the choice. Cancel or Escape exits without spending the ability. The dice, players and watching Guides stay in place.

Every ordinary Light Path needs a Guide before anyone enters the Summit. You can offer the last Guide on the Summit itself. Finish the turn on arrival at either threshold and test on your next turn. At the Summit, Light wins the game for everyone. At the Precipice, Dark ends the journey in the Abyss. An opposite result takes you back one space toward Origin. You may give after returning. Matching faces keep you at the threshold until your next turn. Balance does the same unless Harmony grants a Light win. Tests offer no movement bonuses and cannot cause a Hard Fall.

**Duality** makes every reroll and flip affect both dice together. Each ability keeps its own use limit. The Alchemist normally flips only the higher face once after rolling, including at a threshold, before bonuses or Reversal. With Duality the Alchemist can also flip doubles. Each die turns to its opposite face, so 1 becomes 6, 2 becomes 5 and 3 becomes 4, or vice versa.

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
- `public/lobby.js` runs the home screen, room and synchronization. `public/seats.js` maps people to travelers for both modes.
- `public/tutorial.js` contains the guided exercises. `public/tutorial.css` styles their instructions.
- `match.js` runs the bundled rules for each room. `public/actions.js` defines the shared action names.
- `rooms.js` tracks membership, presence and control. `server.js` handles the room API and public assets.
- `scripts/offline.js` exports a standalone copy.

## Card artwork

Follow the [Celestial art direction](ART_DIRECTION.md) when designing new cards or tabletop mockups.
