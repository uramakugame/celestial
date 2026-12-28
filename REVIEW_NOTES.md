# Celestial · Review follow-up

## Design status

The nine Guides and twelve Celestials are mechanically complete for this playtest. Benevolence applies automatically, including to Lost travelers. Check that the Observatory and Temple of Return still work and Sunless Court still blocks Benevolence.

Keep the sixteen Path effects for this playtest. Echo Cave, the Weeping Willow and Mercy’s Well each help travelers recover in Darkness. Watch for which one players seek out when Lost, Guided or Attuned.

## 0.12.0 · Harmony, Benevolence and the Shepherd

- Start a journey and check that the opening prompt asks you to choose a Celestial.
- Try sending and requesting a Guide through the Shepherd. The other traveler can decline without spending the ability.
- At Beacon Hill, check that you can only call travelers deeper in Darkness, including the Precipice. The Temple of Return remains a destination on your own Light win.
- In **Harmony + Communion · Balance**, Light 4 and Dark 5 while Attuned give a Light win through Harmony. Check that the sky stays unchanged. Set 3 / 3 and quiet Isolation. Try 1 / 1 to clear the whole sky.
- In **The Fault Line + Harmony**, the same totals give a Dark win. Check that matching 5s still change the sky without a move.
- Leave a traveler at **the Observatory**. On another traveler’s pair, choose two face-down cards and awaken one. The other goes back face down. If Communion is active, try quieting a revealed card before looking instead.
- In **Duality · double sixes**, remember Duality’s position and flip both sixes with the Alchemist for Quiet Skies. On the next pair of 2–6, pick that spot to awaken Duality again. In **Duality · optional rerolls**, each reroll affects both dice.
- In **The Weeping Willow · Lost**, both dice gain 1 on unequal faces. An Attuned traveler gains 2 on Light there. Pairs ignore bonuses.
- At the Temple of Silence, neither carried Guides nor a Guide watching under Transcendence can be invoked. The Fool’s protection is passive and works in either place.
- In the Hidden Valley, check that you cannot receive Guides, even through the Shepherd. You can still swap with the watching Guide. An ally can still offer the Martyr on your way in or out.

## 0.11.0 · Journeys, Balance and travel

- Select Departure, Awakening or Transcendence locally or as lobby host. In Transcendence, all four travelers start Lost and every Guide waits in Darkness.
- Compare **Lost tie** with **Transcendence · Mercy’s Well**. A pair changes the sky for anyone. Equal totals with different faces create Balance. The two Path exceptions are Mercy’s Well and the Fault Line.
- Try **Light 6 · extra step** and **Return across a gap**. Crossing a gap never fills it. Every ordinary Light Path must have a Guide before anyone can reach the Summit.
- Use **Temple of Return · shortcut** to travel from Origin to Light III on a Light win. Check that Light I and II stay hidden, the watching Guide stays in place and only the active traveler moves.
- Use **Beacon Hill · rescue** to call a traveler from the Precipice. Only travelers deeper in Darkness qualify. Try a call on arrival and one before moving. Check that accepting brings the traveler and their hand, leaves the caller’s move intact and spends the call. Declining leaves the call available.
- Use **Shepherd · send once**. Picking up a new companion leaves the Shepherd spent until next turn.
- In **Shepherd · request**, borrow the watching Shepherd while Lost at Light II. Ask Player 2 for a Guide. Decline, then ask again and send the Wanderer. The Shepherd stays on the Path and cannot send or request again this turn.

## 0.10.0 · Online play and learning

- **Ownership** follows the traveler making a decision. Try offering another person's Martyr. The owner must decide, even on a companion's turn. A person controlling both travelers can decline in place.
- **Reconnect** retains pending decisions. Refresh on the recipient's device before accepting a Guide. Leave the room and confirm that a remaining player controls the same traveler with the same hand.
- **Shared information** includes all four hands. Undiscovered Paths, waiting Guide identities and face-down Celestials are concealed on the server. A stale or unauthorized action leaves the match unchanged.
- **Local isolation** keeps online rooms, practice and tutorial moves out of the local save. The tutorial works in the single-file build too.
- **Hosting limit** applies to active rooms. They live in one process and end when that process restarts. Durable recovery across deployments is a future improvement.

## Earlier review

The [0.7.6 source](https://github.com/uramakugame/celestial/tree/26a813e601ad5028aed5f88ca1ba27f40f028b20) was the basis of the review. This release builds on 0.7.7.

## What to try at the table

Open **Playtest**, choose **Stack up to four steps** and select a glowing Path. Try its **i** first to see the cost without moving. A star marks the extra step from the Wanderer. Go back during an offering and the same roll is still available. **Return to journey** restores your regular table, even if you refreshed the practice game.

## Findings

| Review | What changed | How to check |
| --- | --- | --- |
| 01 · Martyr | The owner can decline for this turn. Back cancels a proposed move. The Wanderer is spent only when someone commits to the landing. | In **Martyr · rescue**, choose Light I, reload, ask the owner and decline. Stay or descend. |
| 02 · Shrine of Vows | Both dice stay fixed while the Shrine is active. | In **Shrine of Vows · fixed dice**, Oppression, the Weaver and the Alchemist all leave Light 6 untouched. |
| 03 · Playtest | The regular journey and tab-specific practice table have separate storage. Practice has its own Undo history. | Use two presets, refresh and return to the journey. |
| 04 · Sky | The summary distinguishes revealed cards from effects in force. Available Providence opens its own reroll even after another reveal. | Try **Stacked skies** and **Light and Dark rerolls**. |
| 05 · Guardian | Updated in 0.8.4. Once a fall begins, the Guardian has one rescue point after the required steps. | In **Undertow + Duality · fall**, the only catch is at Dark III. Decline to reach the Precipice. |
| 06 · Hidden Guide | Returning to Dark IV reveals the location and its Guide together. It skips the landing prompt. | Survive after skipping IV. The tile, inspection and swap now agree. |
| 07 · Saves | A versioned loader checks the table before drawing it. An unreadable save remains untouched during unsaved play. Starting over from recovery first attempts a backup. | Recovery, older names, missing fields and unavailable storage have automated checks. |
| 08 · Keyboard | Focus follows the decision. Arrow keys step through available destinations. Enter selects. A sensitive choice receives focus on its heading first. | Try **Meet on Light I** using the keyboard. Escape closes the dialog. |
| 09 · Resize | The board follows the active token and accounts for legal destinations on narrow screens. | Resize a four-player table with a move pending. |
| 10 · Phones | Reference rows group each card’s name, timing and full effect vertically. On long moves, narrow tiles use positions with details under **i**. | Check all four tabs at 320 px. |
| 11 · Names | A colored seat marker identifies each recipient. Duplicate names include seat numbers in prompts and the log. | Name two travelers Sam and give to the second one. |
| 12 · Guardian timing | The explanation describes another traveler’s fall even outside the owner’s turn. | Inspect the Guardian before moving in **Guardian · rescue**. |
| 13 · Small windows | Guide timing has an 11 px minimum. Short windows reduce decoration. The separate movement list is gone. | Compare **Stack up to four steps** with a normal roll at 1001 × 600. |
| 14 · Tabs | Selected tabs retain their foreground and background on hover. | Hover the selected tab and navigate with arrow keys. |
| 15 · Falls | The log counts a long fall only if an empty gap extends the completed move. A rescue at the intended landing or extra steps alone do not count. | Compare accepting and declining a rescue, then Undo. |
| 16 · Practice deals | Stacked skies has four different Light Paths. Each preset is checked at two, three and four players. | The tests cover all 37 presets for each player count. |

## Rule decisions

- Give before rolling, during an open roll or after landing. Try **Shepherd · send once** mid-roll and check that losing Attuned updates the totals. You may still give Guides after a fall, rescue or return from a threshold.
- In **Architect · swap**, select a highlighted Path. Only other revealed Paths on its side should remain available for exchange. Try Escape, then swap in either order. Check that the Guides stay in place.
- **Fall** starts at one step. **Hard Fall** starts at two when Dark wins outright with a final 6 on the Dark die. Compare **Guardian · rescue** and **Guardian · Hard Fall**. Both allow an immediate pickup. Double sixes and threshold tests are exempt.
- Use eligible abilities and manage local Guides before selecting the highlighted destination on either win. A Dark win still forces the distance. The Rampart, the Ledge and the Guardian retain their usual effects.
- The Fool replaces the Hermit. The effect is passive and includes beneficial effects, the Temple of Silence and the Hidden Valley on arrival. With Transcendence, a Fool watching your space can protect you without changing Lost status. Protection follows the Guide.
- The Alchemist normally flips only the higher visible face. With Duality, flip both dice together, even on doubles. At a threshold, a pair can change the sky even while Lost.

## Implementation and limits

- The rules now validate destinations, commitments, offers and threshold actions. Practice and saving have their own files. Optional rerolls use stable identifiers in saved games. The original card numbers and local save key remain compatible.
- The board and turn region stay mounted. Path illustrations are cached and unchanged tiles keep their DOM. Timing, hover, keyboard, reload, the two endings and both delivery formats have automated checks.
- **No deck reorder or wholesale ID migration.** Existing journeys refer to numeric slots. Renumbering them would risk changing live games without adding a player benefit. Named IDs and a save schema provide a starting point for future changes.
- **No round limit or player tracking.** Simulated turns can detect broken choices. They cannot establish how often real groups collaborate well, how the Alchemist feels or whether everyone felt involved.
- **Keep all twelve Celestials visible.** Hiding them on small screens would make it harder to see stacked effects. The spread wraps there. Very short windows can show a shorter summary in a paired hand. Inspect the Guide or open Cards for the full text.
- **Keep the explicit handoff after landing.** End turn protects the opportunity to give, pick up or replace a Guide after both types of fall. Offering a Guide, accepting a rescue and resolving a threshold still require a decision.
- **Keep the larger simulations out of per-push checks.** They are useful for stress testing but add variable runtime. Repeatable interaction tests run on each development push.
