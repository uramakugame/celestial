# Celestial

Celestial is a cooperative card and dice game for one to four people. Four travelers make the journey together. Any one can bring the group to Enlightenment or fall into the Abyss and end the journey for everyone.

## Start a journey

Choose **Begin journey** to see **Gather your companions**. Enter a name and create a room or use a friend's code to join. An invitation opens the form with the code filled in. Choose **My travelers** to set your lineup. Start the **Tutorial** from the form or the title screen. Exiting takes you back to the same screen. Returning to the form keeps the name, code and view preference.

Production uses Skyward for every journey and for the Tutorial. In development, choose **Table** or **Skyward** under **Your view** while setting up the room. Table is the development default. Everyone can choose independently and change views from **Room** during play. The choice stays in this browser. Both views share the same rules, turn, decisions and sounds.

In Skyward, choose a star above Origin to begin. At each decision, press **Tab** to highlight the first available choice. Tab again to move through the controls, or press **Enter** to confirm. The camera follows the first star to the starting traveler. Drag to orbit and scroll to zoom. On a touchscreen, drag with one finger to orbit and pinch with two to zoom. After the first star lands, drag with two fingers to pan, even while pinching. You can also right-drag or use WASD. Press **C** or use the pin beside **Travelers** to follow any traveler across turns, or select **Follow current turn** to return to the active traveler. Double-click the board to recenter. Pan across the whole route your group has discovered. The starting view stays close to Origin. The first two Path discoveries each let you zoom out a little farther. Each new discovery at either end extends that side’s pan limit, even if everyone returns to Origin. Longer moves temporarily widen the view to show your choices. Press **M** for the map, which frames the discovered stretch plus two full platforms on either side wherever available. Press **V** for cinematic view. **Nearby** shows the adjacent platforms and **Close-up** frames one platform. The camera tilts automatically. Select a portrait or press **C** to follow a traveler. Select the pinned portrait again to follow the current turn. Leaving cinematic view restores your regular camera pin. Skipped islands remain visible in the mist until a traveler lands there. The tutorial keeps both thresholds out of view. Select an island to travel there. Select any Path name to preview it without moving. An undiscovered Path shows the location and any visible signs of a Guide. Its card stays hidden until someone lands there. On a phone, tap the island once to choose it. Pinch to zoom in if the islands are close together. Only the final landing clears the mist and resolves the Path. Arrival choices wait until the traveler finishes moving. Press **G** to open or close your Guide book and **1–4** to inspect a specific traveler. Your camera pin is independent of these shortcuts. Facing Light, a falling traveler stumbles backward. Facing Dark, they fall forward.

In Skyward, press **Space** to roll both dice. Use **Enter** to activate a focused control. Press **Esc** to open the Journey menu, move with **WASD** or the arrow keys, and press **F** to select **Keyboard shortcuts**. On the board, **F** recenters on the traveler you’re following.

Press **J** for the Atlas, **K** for revealed Celestials or **L** for the card collection. Press the same key again to close the panel. In Travelers, teal marks Guides you can use now. A pin on a portrait shows who the camera follows.

- **Tutorial** takes you through an opening round on the real table. Choose a direction, use a Guide, help a companion and see how Falls and Hard Falls work. The tutorial ends before the Summit. The rolls are scripted. Back, Replay and Exit tutorial leave existing games and practice history intact.
- **Solo play** uses the same room. Start the journey without inviting anyone to lead all four travelers.
- **Play on this device** is available for development and the offline test export. The public beta leaves local saves untouched and only reconnects to online games.
- **Browse rooms** shows public rooms. New rooms start private with a name such as **Luz’s Room**. Before play, the host can use the pencil to rename the room (up to 40 characters). Choosing **Public** shares the room name, code, journey and player count. Choosing **Private** hides it from new searches. Anyone who already has the code can still join. Full rooms and rooms without a connected host disappear from the list. Starting a game or changing hosts makes a room private again.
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

The server deals cards, rolls dice, validates actions and sends the same visible board to every participant. It withholds unrevealed cards. Only the person leading the current traveler acts, except when another person's decision is needed. A traveler can accept or decline a Guide. When the Shepherd asks for help, the traveler chooses which Guide to send or may decline. The owner of the Martyr or Guardian decides whether to intervene. When someone controls both travelers, that person makes both decisions. Undo and Playtest stay on the local table.

Your table immediately shows choices about a visible Guide at your location, the Architect's swap and the Alchemist's flip. You can follow these with another action, including **Roll dice** or **End turn**. The server checks each action in order. Other players see confirmed changes. If a decision is rejected or the connection drops, your table returns to the confirmed board and cancels pending choices.

Refresh in the same tab to recover your place. The invite contains only the room code. A private credential stays in session storage, so closing a tab can lose access. During an active game, a lost connection pauses decisions. The camera follows the missing traveler while their browser reconnects. A failed reconnect preserves the seat for a retry. After a minute the host can open **Room** and confirm **Remove**. If the host is offline, another player can remove the host after the same delay. Removal passes travelers to the remaining players and permanently retires the seat. Leaving deliberately hands off control immediately. The host role passes on if needed. Opening a different invitation in that tab preserves the first seat and offers a separate tab for the new room. A retry after a lost join reply can recover the seat it just reserved.

### The last roll

Every ending plays through. The host can return the group to the room only after the shot and a brief pause for the closing line. Each Skyward screen keeps its own playback clock. A background tab pauses its animation and finishes when visible, even if the room has already moved on. No one has to acknowledge the ending. Leaving passes control without changing the returning traveler's appearance for those watching. On a closed host tab the usual one-minute disconnect grace period applies. Reduced motion shows a still ending while the shared timer runs.

A Fall draws a line to its landing. A Light win draws lines to each legal destination toward Light, including Dark Paths and Origin. Hover over an arrow-only destination to preview the route back. When a Light Path needs a Guide, the camera stays on the destination. Offer a companion, choose **Request Martyr** if available, or go **Back**. The owner can accept or decline. In a room you can withdraw while waiting. On acceptance the camera cuts to the owner and follows the Martyr to the Path.

When **End turn** is the only action left, the game finishes the animation and passes the dice automatically. If you can use or exchange a Guide, you decide when to end the turn. The tutorial and scripted Moments keep their own timing.

While a Guide offer, Shepherd request or Martyr request is unanswered, the sender can withdraw it. The travelers keep their positions, Guides and abilities. If a reply and a withdrawal cross, only the first one the server receives applies.

After two minutes without a decision, the player can choose **I’m here** for more time. After another full minute, the host can confirm **Remove** in **Room** to remove the idle player and pass their travelers to the group. If the host is the one deciding, another player can do this. An unanswered optional request can only be cleared. No one loses their seat for taking time over an optional request. If another player has already timed out and the host is unresponsive, a waiting third player can use **Check on host**. The host has a minute to respond before the requester can take over. Becoming host keeps all seats intact. The game never rolls, moves, accepts an offer or removes a connected player automatically.

## Playing at the table

Choose a face-down Celestial, then roll. When you have a choice, **select a highlighted Path card to move**. The arrow shows distance, a star marks a Wanderer move, and **Offer Guide** means you must leave a Guide there. The **i** on a highlighted Path lets you inspect it without moving. With a keyboard, use the left and right arrows between destinations and Enter to select.

Gold buttons advance the turn. Teal outlines identify available moves, dice changes, Guide abilities and Celestial choices. Dark is on the left and Light is on the right. Finish any landing choices before pressing **End turn**.

## Sound

Use the speaker on the home screen or at the table to adjust **Master**, **Music** and **Effects** or **Mute all**. This browser remembers your settings. Music starts as the page loads when your browser allows autoplay. Otherwise, a click, tap or keypress starts it. Audio pauses while the tab is hidden.

Origin plays softly on the home screen and in the room. The same loop continues through the tutorial. **Begin journey** restarts Origin alongside the opening message. Five seconds later, the board comes fully into view on the first note. Click or press Escape to reveal the board early while the music continues.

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
- The editor keeps one unsaved design while the tab stays open. Choose **Resume** to continue or **Discard** to remove it. Save before closing or reloading the tab. In the accessory grid, move with the arrow keys and paint with Space, or drag to draw.
- On the title screen, choose **Begin journey → My travelers** to change your lineup. Select one of the four portraits, then **Save for** to equip a new design or **Use for** to equip an existing one. The title platform, tutorial and new local games use this lineup. Deleting a saved copy leaves the equipped appearance in place.
- Creating a room shares the four equipped designs with that room. Each player keeps their display name, numbered in turn order if they lead several travelers. Joining a room keeps the host’s lineup until you choose a different appearance for one of your seats. In a room **Save** stays private and **Use for** shares the design. These changes stay with the room on reconnect. Your personal lineup stays separate.

## Run locally

If two tabs open the same local journey, the first tab to save a change keeps it. A tab with an older position offers **Reload latest save** or **Continue without saving**. Reloading discards that tab’s unsaved moves. Tutorial, practice and online rooms use separate state.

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

Run **one replica**. Allow WebSocket upgrades and Socket.IO polling on `/socket.io/`. The browser prefers WebSocket and falls back to polling when necessary. On reconnect, the original tab authenticates again and fetches the full public board without resending moves.

### Persistent rooms

1. Attach a separate private, writable volume for each environment, for example at `/data`. The container runs as `node`. Give that user write access to the mounted directory and keep it outside `public`.
2. The server uses `rooms.sqlite` inside `RAILWAY_VOLUME_MOUNT_PATH`. To specify a different location, set `CELESTIAL_DB_PATH` to an absolute file path on the volume, for example `/data/rooms.sqlite`. The directory must already exist. The optional store uses built-in SQLite on Node 22.13+ or the bundled Node 26 container.
3. Check the startup log for **Persistent room storage enabled.** A configured database that is unwritable, already locked or incompatible prevents startup. With both settings absent the server runs in memory, and restarting loses active rooms. Existing in-memory journeys cannot be migrated by the first deployment.

Each accepted change saves the current private board, pending choices, traveler assignments and room setup before clients receive it. Seat credentials are stored as hashes. The room code alone cannot recover a player's seat. Rooms expire after six hours without contact, or immediately when the last participant explicitly leaves. Presence-only contact is checkpointed up to once per minute and on shutdown. Public rooms reappear after the host reconnects. Browser saves and the offline game remain separate.

The private `journey_totals` table keeps anonymous totals per difficulty for starts, both outcomes, unfinished journeys that expired or were left by everyone, and turns and elapsed milliseconds for completed journeys. Elapsed time includes breaks and server downtime. No analytics endpoint or external tracker is used. To review the totals, query `SELECT * FROM journey_totals` on a consistent offline backup. The running server holds an exclusive lock. Protect the entire database and any backups because the active rooms table contains private game data.

## Public release checklist

- [ ] Check the development volume and restart during a live roll, then during a pending Guide offer. Confirm the same seats, hidden cards, dice and pending decision return, and that a late retry cannot replay the move. Verify production uses its own volume.

## Playtest dice and card interactions

Open **Practice** from the Journey menu (**Playtest** on the classic table). Choose a topic or search across all situations. Expand **Set dice** to try your own roll. Most presets use Departure.

**Journey moments** replays scenes by topic. Use Back and Next to move between scenes, Replay to repeat one, or switch perspectives to see the other side of a handoff. Switching topics remembers your last scene and perspective in each. Exit returns to the position you left. Playback never replaces your practice save.

Use **Undo** to reverse individual changes. Practice stays separate in the current tab, including across refreshes when storage is available. Select **Return to journey** to leave practice.

- **Light and Dark rerolls** puts the Weaver on Echoing Depths under Providence. The Weaver can reroll either die. Echoing Depths can reroll Dark. Quiet Providence to reroll any Light face. Tap the highlighted dice or the relevant card to see the options.
- **Oppression · Light 6** pauses on the opening six. Press **Reroll Light** to continue. A second six stands.
- **Stargazer’s Point · choose a star** gives you matching 3s. Select two face-down Celestials, then awaken one. The other returns face down.
- **The Old Fortress + Reversal** starts at Light 6 and Dark 2. The lower die wins under Reversal. You may stay at the Old Fortress because Dark won and either die can supply the 6. The Alchemist can flip only Light 6 to 1 here. Replace the dice with matching faces to see the Alchemist fall silent.
- **Meet on Light I** lets Player 1 move one step into Light to meet Player 2. Choose **Give Guide** to give the Shepherd before ending the turn. Player 2 keeps the Seer.
- **Twilight Terrace · blocked sky** shows why a visible Celestial can be inactive for one turn.
- **Hard Fall + Undertow** crosses a guided Dark I and an empty Dark II to stop at guided Dark III.
- **Willow + Reversal** shows an Attuned roll of Light 5 against Dark 6. The result is Balance at 6–6.
- **The Weeping Willow · Lost** keeps the printed faces of Light 4 and Dark 5. While Lost, the bonus shifts to Light, giving Balance. Take a Guide before committing to see the totals change.
- **Stacked skies** shows Radiance, Duality, Communion, Isolation and Transcendence together. Borrow the Seer or set the dice to 3 / 3 and use Communion to quiet Isolation.
- **Guardian · rescue** starts at Light 2 and Dark 5. Accept the rescue and pick up the Guardian to protect another traveler on their turn.
- **Guardian · Hard Fall** starts at Origin with Light 2 and Dark 6. Select the fall to Dark III. The Guardian can catch you at Dark II, where you can pick it up and protect another traveler. Decline the rescue to land on Dark III instead.
- **Undertow · longer fall** starts at Dark I with an empty Dark III. The Guardian can catch you at Dark III. Decline to land on Dark IV.
- **Summit · Transcendence** starts at the Summit with the Alchemist in hand and the Architect watching. Use the Architect before rolling or while deciding the roll. Both Guides can help in the same test.
- **Shepherd · send once** starts at Dark I with the Shepherd and Weaver. Send the Weaver, then pick up the Seer. The Shepherd has acted this turn. Try leaving the Seer and moving to Dark II to see that a new pickup still uses the same turn.
- **Shepherd · request** starts Lost at Light II. Use Transcendence to ask Player 2 for help through the watching Shepherd. Player 2 can send the Guardian or Wanderer, or decline.
- **Fool + Reversal** shows Light 2 and Dark 6. Choose **Leave Guide** and leave the Fool at the Beacon. Reversal turns the Hard Fall into a Light win without rerolling. You can now choose **Keep watch**.
- **Seer · catch a fall** starts at Dark IV. Move to Dark III and leave the Seer behind. On the next turn, use Playtest to roll Light 2 and Dark 6 at Origin. The empty landing on Dark II carries you one more step to the Seer.
- **Duality · optional Light step** and **Duality · required Dark step** compare the two directions.
- **Oppression · matching sixes** requires a Light reroll even on a pair.
- **Double sixes · Guides cannot reroll** shows the limits of Guide abilities. Use **Quiet the Skies · all twelve stars** to see the whole sky fade on double ones.
- **Origin · Undertow** starts Lost with Light 4 and Dark 5. The Lost bonus brings Dark to 6, so this is an ordinary fall. Undertow carries you past the Weaver at Dark I. The Guardian can catch you at Dark II. Otherwise you fall to Dark III.
- **Transcendence · Mercy’s Well** starts Lost with Light 4 and Dark 3. The extra point for Dark creates Balance, which Mercy’s Well turns into Light. Take the Wanderer and Reversal gives Dark the win. Leave the Wanderer watching Dark I to restore Balance and borrow its extra step toward Light I.
- **The Beacon · Shepherd rescue** starts with the Shepherd and the Seer at the Beacon. Send the Seer to the traveler at the Precipice and choose **Keep watch**. You can do these in either order.
- **Follow the Beacon · Abyss Roll** picks up with that traveler after a Light win. Choose Dark IV for the regular escape or the Beacon to join the keeper.
- **Stargazer’s Point · the Fool** starts with two travelers and the Fool on the Path under Transcendence. Swap the Seer for the Fool. Your companion can watch again while you carry the Fool.
- **The Old Fortress · Shepherd** starts during a Hard Fall. Choose the Old Fortress to stay. The Shepherd can now request a Guide.
- **Stargazer’s Point · passing through** starts with a Light win. Choose **Stargaze** to stay or choose a destination. If you are the last traveler to leave, the sky bonus ends.
- **The Waystone · shortcut** allows a direct move from Origin to Light III. Light I and II stay hidden and still need Guides before anyone can enter the Summit.
- **The Oathstone · fixed dice** keeps Light 6 and Dark 2 despite Oppression, the Weaver and the Alchemist. The extra step from the Light 6 is still available.
- **Light 6 · extra step** gives one or two steps in either direction. Offer the Architect on Light II to leave a gap at Light I.
- **Return across a gap** starts Lost at Light III. Stay there or go back to the Guide at Light I, crossing an unguarded Light II.
- **Harmony + Communion · Balance** starts Attuned at Light 4 and Dark 5. Harmony lets you stay or move either way. The Wanderer can extend your step. Replace the dice with double fives to reveal a Celestial or use Communion.
- **Narrow Crossing + Harmony** starts with the same Balance. The active Narrow Crossing takes precedence over Harmony and gives a Dark win.
- **Abandoned Monastery + Transcendence** shows a watching Weaver and two carried Guides. Try a swap. All three still fall under the monastery’s rule.
- **The Lost Woods · Martyr** lets another player offer the Martyr as you enter. Swap your Weaver for the Martyr after landing.
- **Stargazer’s Point · Communion** starts with double fours. A traveler at Stargazer’s Point lets you look at two hidden cards and awaken one. You can also quiet Isolation through Communion before looking.

## Rules at a glance

Shuffle the twelve Celestials once at setup. Choose one face-down Celestial to begin. Each card keeps its place for the whole journey. Resolve the dice after any rerolls and flips, including at a threshold.

1. **Matching faces** take precedence over bonuses. Stay in place. Double ones bring Quiet Skies. Turn all Celestials face down in place, ending their effects. Pairs from 2 to 6 let you awaken a face-down Celestial. If you remember a card’s position, you can awaken it again.
2. **Different faces** use the Guides in hand. Lost (zero) adds 1 to Dark, Guided (one) gives no bonus and Attuned (two) adds 1 to Light. At the Weeping Willow, Lost travelers ignore the +1 to Dark and gain +1 to Light. The higher total wins, or the lower under Reversal.
3. **Balance** means different die faces with equal totals. You usually stay in place. Mercy’s Well grants a Light win. Narrow Crossing gives a Dark win. Both take precedence over Harmony.

**Harmony** lets you stay or move one step either way on Balance. The Wanderer can add a step. Normal Guide offerings still apply. Neither die wins, so there are no other movement bonuses, Falls, shortcuts or Retrace.

**Card effects** apply together whenever possible. When effects conflict, active Paths take precedence over Celestials.

**Communion** lets you quiet a Celestial instead of awakening one on a pair of 2s through 6s. Turn one face-up card face down in its own spot. Communion cannot quiet itself. This works even under Isolation or with all twelve cards face up. Double ones still clear the entire sky.

**Stargazer’s Point** is open while at least one traveler there is unaffected by the Fool. Those travelers may stay to stargaze on a Light win or on Balance under Harmony. Selecting your platform also activates **Stargaze** here or **Keep watch** at the Beacon. If the Fool affects the traveler revealing a Celestial, they reveal just one card. Otherwise, choose two face-down cards. Select the first again to clear it while it’s still face down. Once both are face up, awaken one of the two. Return the other face down in its spot. If only one remains, reveal it as usual. Choose whether to use Communion before looking. Double ones still clear the sky.

**Oppression** pauses the turn when the initial Light die shows 6, even on double sixes. The active player must reroll Light once. Then resolve the new roll normally. A later six cannot trigger Oppression again.

At the Oathstone, the dice cannot be flipped or rerolled, including by Oppression. Hand bonuses and Reversal still apply.

**Providence** may be quieted to reroll any Light face. On matching faces only Providence and Oppression can change the dice. The Fool and applicable Path restrictions still take precedence.

Quiet **Benevolence** to ignore your current Light Path for this turn. Stargazer’s Point and the Waystone stay available. Twilight Terrace blocks Benevolence along with the other Light Celestials. While the Oathstone is dormant, flips and rerolls work as usual, including the required Oppression reroll.

All travelers start at Origin. Skyward shows only Origin at first. The Atlas shows **???** for undiscovered locations. The Atlas and shared collection update when the traveler lands, even if open during the jump. A traveler reveals the Path and any waiting Guide where they land. Jumping or falling past a hidden Path leaves it hidden. A discovered Path stays visible for everyone.

You can take, leave or swap a Dark Guide before rolling, after rolling and after landing. A Light watcher always needs a replacement. Celestials apply at Origin from the opening reveal. Entering Origin still requires no Guide.

**Share Guides before rolling, while deciding a roll or after landing.** The active traveler initiates each transfer. Changing your hand immediately updates bonuses, abilities and destinations for an open roll. Resolve mandatory rerolls first. Once you commit to a move or sky change, finish resolving it before sharing again.

Use **Give Guide** to offer any Guide, including the Shepherd, to a traveler on your space. Both travelers must agree and the recipient needs room in hand. Isolation blocks giving, requesting and offering the Martyr.

**The Shepherd** can send another Guide or request one across any distance. The traveler you ask chooses which companion to send or declines. Once a Guide changes hands through the Shepherd, its ability is spent for the turn. With Transcendence, even a Lost traveler can ask through the Shepherd watching their space.

In **The Lost Woods**, roll as though Lost while alone. When another traveler shares the Path, use your actual hand. You keep your Guides and can still exchange them.

Each active Guide may act once per turn when eligible. Exchanging a Guide never refreshes its ability. The Fool passively ignores helpful and harmful Path and Celestial effects. After a swap, ongoing effects and legal destinations update immediately. Completed actions stand.

**Transcendence** lets you use the Guide watching your location without changing your hand. Twilight Terrace blocks Light Celestials, including Transcendence. Neutral Celestials still apply there.

**Abandoned Monastery** prevents you from invoking Guides while you stand there, including a Guide borrowed through Transcendence. The restriction starts on arrival and ends as soon as you leave. The Fool’s passive protection overrides the monastery when you carry the Fool or when the Fool watches your space under Transcendence. This also applies when you would invoke the Martyr or Guardian during another traveler’s turn. Helpers on other Paths follow their own restrictions.

**Fall.** On a Dark win, move one step toward Dark. Select the highlighted destination even if there is only one.

While a Fall is pending, you may use available dice abilities, take, swap or leave a Guide, or give one to a traveler here. The roll updates as your hand changes. The Shepherd and Architect must wait until the result changes or the Fall resolves.

**Hard Fall.** If Dark wins outright with a final 6 on the Dark die, move two steps toward Dark. A 6 with a bonus counts. A 5 with a bonus, double sixes and threshold tests are exempt. After either kind of fall, you may pick up, leave, swap, use and give Guides as usual before choosing **End turn**.

Undertow and Cloud’s Edge each add one required step. Together they can bring a Hard Fall to four steps. Duality can add a further step. Count those steps first. Guides on spaces you cross have no effect. On the Light side, cross empty spaces until you reach a Guide or Origin. A Guide or another traveler catches you on the required Dark landing. Otherwise, unless Sparrow’s Rest or the Guardian catches you, fall one extra step. Do not check again. The Precipice is the limit. A traveler at your final landing reaches out even after an extra step. This gesture does not shorten the fall or count as another rescue.

**Sparrow’s Rest.** When your last required step lands here, the Path catches you even without a Guide. Falling from here or passing through gives no protection. The Old Fortress still lets you stay on a Dark win with a 6.

On a Light win, choose a step in either direction. A 6 showing on the Light die and the Wanderer each offer an extra step either way. Dawn’s Passage and Duality each offer one toward Light. You can quiet Radiance to go one step farther toward Light. These bonuses stack. You can jump gaps. A Light destination needs a Guide, which you can offer on arrival.

**Retrace** toward Dark along a continuous stretch of discovered locations, even through Origin. If an empty Light space is immediately behind you, you may return directly to the nearest lower guided Light space or Origin. Each option uses your whole move.

**The Waystone** lets you travel directly to the revealed Waystone on a Light win from Origin or Light if a Guide watches it. The trip uses your whole move. You can cross gaps, but you can only land at the Waystone. If the Fool affects you where you start, you cannot take the shortcut. The Fool watching the Waystone counts as a Guide and can affect you upon arrival under Transcendence.

**The Beacon** lights up while at least one traveler there is unaffected by the Fool. On your own Light win from deeper in Darkness, you may spend your movement to travel directly to the Beacon. This includes a successful Abyss Roll. Eclipse or the Fool affecting you blocks this route.

**Keep watch.** At the Beacon, choose Keep watch on a Light win or on Balance under Harmony. You can still share Guides, including through the Shepherd. The fire lights as soon as an eligible traveler arrives. Anyone carrying the Fool cannot keep watch. If the Fool is on the Path and Transcendence is active, nobody there can keep watch. A Guide alone cannot keep watch.

Use the Architect once during your turn, even after arriving. Select a highlighted Path on the board, then another revealed ordinary Path on the same side. Selecting the first again clears the choice. In Skyward, **Dark** and **Light** frame eligible Paths on that side. **Back** or **Esc** exits without spending the ability. The dice, players and watching Guides stay in place.

Every ordinary Light Path needs a Guide before anyone enters the Summit. You can offer the last Guide on the Summit itself. Finish the turn on arrival at either threshold and test on your next turn. At the Summit, Light wins the game for everyone. At the Precipice, Dark ends the journey in the Abyss. An opposite result takes you back one space toward Origin, with the option of a lit Beacon on a successful Abyss Roll. You may give after returning. Matching faces keep you at the threshold until your next turn. Balance does the same unless Harmony is active. In that case you reach Enlightenment at the Summit or escape one step from the Precipice. Tests offer no movement bonuses and cannot cause a Hard Fall.

**Duality** adds an optional step toward Light on a Light win and a required step on a Fall or Hard Fall. The Alchemist flips the higher of two different faces before bonuses or Reversal.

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

## Working on both editions

In the combined Celestial-Browser workspace, edit shared board files in `skyward/public`. Run `node build.cjs` at the workspace root to update the development copy, build both editions and refresh the local Play and Studio files. Each package still builds on its own when checked out separately.

Use `node build.cjs --check` to check the shared files and their load order without writing. The list lives in `build.cjs`. The build compares the development files with their last shared versions recorded in `work/shared-ui.json`. If a development edit conflicts, review both copies and merge the intended changes before rebuilding. Run `node --test build.test.cjs` to verify those safeguards.

| Change | Edit |
| --- | --- |
| Shared button styling, text, hover and focus | `controls.css` and the font and color variables in `styles.css` |
| Icons, captions and accessible button names | `controls.js` for the common markup and the action definition for its wording |
| Which options keep a turn open | `turnChoices` in `table.js` uses the permission checks from `engine.js`. The action tray and automatic handoff both use that list. |
| Give, Shepherd, Leave and Swap | `renderGuideChoices` in `menus.js`. The recipient strip lives in `skyward.js`. |
| Offering a Guide or requesting the Martyr | `guideOfferOptions` and `offeringPicker` in `table.js` serve the traveler, the owner and the waiting screen. |
| Button sizes, wrapping and layout at different resolutions | `navigation.css` for the tray, `world.css` for dialogs and `moondice.css` for dice |
| Guide flight timing and camera framing | `scheduleExchange` and `closeUps` in `scene.js`. Each edition keeps its own renderer integration in `world.js`. |

The build leaves edition-specific files such as the lobby, storage and Studio tools alone. When changing a decision, check the acting traveler and the responding traveler separately. The six-action Beacon turn, the two-die reroll, a tutorial turn and a Martyr request exercise the most common layout differences. Check both phone orientations and a desktop viewport.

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
