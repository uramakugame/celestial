"""Optional Playwright check against a running instance or the exported file."""
import os
import sys

from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    page.goto(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000")
    if page.locator("#openLobby").is_visible():
        page.locator("#openLobby").click()
    page.locator("#localPlay").click()
    page.locator(".stage").wait_for()
    assert page.locator(".seat").count() == 4

    def click(text):
        page.get_by_role("button", name=text, exact=True).click()
        assert not errors, errors

    def move(x):
        page.locator(f'.tile.reachable[data-x="{x}"]').click()
        assert not errors, errors

    def radiance_offer():
        move(2)
        state("s.phase==='after' && active(Sky.Radiance) && !usedGuide(Guide.Wanderer)")
        click("Quiet Radiance")
        state("s.phase==='offer' && active(Sky.Radiance) && !usedGuide(Guide.Wanderer)")
        click("The Shepherd")
        state("s.phase==='done' && here()===2 && usedGuide(Guide.Wanderer) && !s.revealed.includes(Sky.Radiance)")

    def choices():
        return page.locator(".tile.reachable").evaluate_all("els => els.map(el=>Number(el.dataset.x))")

    def architect_path(x):
        assert not choices() and not page.locator("dialog[open]").count()
        page.locator(f'.tile.architect-option[data-x="{x}"]').click()
        assert not errors, errors

    def use(name):
        page.locator(".seat.active .gCard.use").filter(has_text=name).click()
        assert not errors, errors

    def preset(text):
        click("Playtest")
        page.locator("#practiceSearch").fill(text)
        click(text)

    def replace_dice(light, dark=None):
        click("Playtest")
        page.locator(".practiceMenu details > summary").click()
        page.select_option("#ld", str(light))
        if dark is not None:
            page.select_option("#dd", str(dark))
        click("Replace dice")

    def state(expression):
        assert page.evaluate(expression), (expression, page.locator(".stage").inner_text())

    def end_turn():
        turn = page.evaluate("s.turn")
        state("s.phase === 'done'")
        if page.evaluate("onlyEndTurnLeft()"):
            assert not page.locator(".stage .turnAction").is_visible()
        else:
            click("End turn →")
        page.wait_for_function("turn => s.turn === turn + 1", arg=turn)

    def open_benevolence():
        # The star in the sky has the same name and opens its description.
        page.locator(".stage .controls").get_by_role("button", name="Benevolence", exact=True).click()
        assert not errors, errors

    def quiet_benevolence():
        before = choices()
        open_benevolence()
        assert choices() == before
        state("active(Sky.Benevolence) && s.blessedAt == null")
        click("Quiet Benevolence")
        state("!s.revealed.includes(Sky.Benevolence) && s.blessedAt === s.origin && path() === -1")

    def check_opening_prompt():
        assert page.locator(".stage h2").inner_text() == "Touch a star in the sky to begin."
        assert not page.locator(".stage .sub").inner_text()
        assert page.get_by_role("button", name="Set up players", exact=True).is_visible()
        assert page.locator(".spread .back:enabled").count() == 12

    def check_cast(*expected):
        # Inspect CSS on the actual faces, independent of how fast Chromium finishes the animation.
        moving = page.locator(".die svg").evaluate_all("""faces => faces
            .filter(face => getComputedStyle(face).animationName === 'cast')
            .map(face => face.closest('.die').classList.contains('dark') ? 'Dark' : 'Light')""")
        assert sorted(moving) == sorted(expected), (moving, expected)

    def check_light_bonus(face):
        light = page.locator(".stage .dice .die:not(.dark)")
        assert light.locator("small").text_content() == f"Light {face} + 1"
        assert light.get_attribute("aria-label").endswith(f"Light die, showing {face}, plus 1, total {face + 1}")

    def die_labels(panel):
        return [choice.get_attribute("aria-label") for choice in panel.locator(".choice:enabled").all()]

    oppressed_die = "Oppression · Reroll Light die, showing 6"

    def oppression_prompt(dark):
        state("s.phase === 'oppression' && !s.rollNotes.length && !pickingSky()")
        assert page.locator(".stage h2").text_content() == "Oppression"
        assert page.locator(".stage .die small").all_text_contents() == [f"Dark {dark}", "Light 6"]
        assert page.locator(".stage button:enabled").count() == 1
        assert page.locator(".stage button.die.oppressed:enabled").get_attribute("aria-label") == oppressed_die
        assert not choices()
        assert not page.locator(".gCard.use, .spread .back:enabled, .spread .canQuiet").count()

    def turn_layout():
        return page.evaluate("""() => {
            const panel = document.querySelector('.stage').getBoundingClientRect()
            const top = selector => document.querySelector(selector).getBoundingClientRect().top
            return [panel.top, panel.height, top('.dice'), top('footer')]
        }""")

    def check_prompt(layout):
        assert turn_layout() == layout
        state("""(() => {
            const panel = document.querySelector('.stage')
            const bounds = panel.getBoundingClientRect()
            return panel.scrollHeight <= panel.clientHeight + 1 &&
                panel.scrollWidth <= panel.clientWidth + 1 &&
                [...panel.querySelectorAll('button, .roll-note, .hint')].every(el => {
                    const rect = el.getBoundingClientRect()
                    return rect.top >= bounds.top && rect.bottom <= bounds.bottom
                })
        })()""")

    initial_layout = turn_layout()
    check_opening_prompt()
    state("boardNums().every(x => !!s.seen[x] === !isPath(x)) && !s.known[-1]")
    assert page.locator(".tile .caption.hide").count() == 8
    assert "Waiting" in page.locator('.tile[data-x="-1"] .watch').text_content()
    opening = page.locator("#opening")
    assert not opening.is_visible()
    isolation = page.evaluate("s.spread.indexOf(Sky.Isolation) + 1")
    click(f"Reveal Celestial {isolation}")
    assert opening.is_visible()
    assert page.locator("#openingLine").text_content() == "Someone has come a very long way to walk beside you."
    page.keyboard.press("Escape")
    opening.wait_for(state="hidden")
    state("s.revealed.length===1 && s.revealed[0]===Sky.Isolation && s.phase==='before' && here()===0")
    assert page.locator('.tile[data-x="0"] .caption .full').text_content() == "Origin"
    click("Inspect Origin · Always open")
    assert page.locator("#modalHeading").inner_text() == "Origin"
    page.keyboard.press("Escape")
    fool = page.evaluate("hand().includes(Guide.Fool)")
    assert page.get_by_role("button", name="Give Guide", exact=True).is_visible() == fool
    assert page.locator(".spread .face.mutedSky").count() == int(fool)
    assert "suspend" not in page.locator(".sky").text_content().lower()
    click("↶ Undo")
    radiance = page.evaluate("s.spread.indexOf(Sky.Radiance) + 1")
    click(f"Reveal Celestial {radiance}")
    assert not opening.is_visible()
    hand = page.evaluate("s.p.map(p=>p.h[0])")
    click("Give Guide")
    give = page.locator("dialog .choice")
    assert give.count() == 3
    assert all(label.startswith("Give ") for label in give.all_text_contents())
    assert page.locator("dialog details").count() == 0
    for index in range(3):
        assert give.nth(index).inner_text().endswith(" to " + ["Pearl", "Iris", "Ember"][index])
    give.first.click()
    assert page.evaluate("s.p[1].h") == [hand[1], hand[0]]
    state("!hand().length && !transfers().length")
    assert page.get_by_role("button", name="Give Guide", exact=True).count() == 0
    click("↶ Undo")
    assert page.evaluate("s.p.map(p=>p.h[0])") == hand
    click("Cards")
    for tab, count in [("Guides", 4), ("Dark Paths", 0), ("Light Paths", 0), ("Celestials", 1)]:
        page.get_by_role("tab", name=tab).click()
        assert page.locator("tbody tr").count() == count
        assert page.locator("#catalog .pathFlavor").count() == 0
    assert page.locator("tbody th").inner_text() == "Radiance"
    assert page.locator("#catalog thead th").all_text_contents() == ["Celestial", "Effect"]
    assert page.locator("#catalog tbody tr").get_attribute("data-family") == "Light"
    assert page.locator("#catalog tbody td").inner_text() == page.evaluate("skies[Sky.Radiance][2] ?? skies[Sky.Radiance][1]")
    assert "of eight" not in page.locator("#catalog").inner_text()
    click("Close")
    click("How to play")
    intro = page.locator("#modal")
    matching = intro.locator("p").filter(has_text="Matching faces").inner_text()
    assert matching.endswith("For any other pair, reveal a Celestial.")
    assert "Landing reveals a hidden Path." in intro.inner_text()
    assert all(name not in intro.inner_text() for name in ("Communion", "Reversal", "Harmony", "Duality"))
    click("Close")
    assert turn_layout() == initial_layout
    normal = page.evaluate("localStorage.getItem(saveKey)")
    preset("Meet on Light I")
    state("s.phase === 'after' && scores().join()==='5,2'")
    click("Give Guide")
    assert give.all_text_contents() == ["Give the Shepherd to Iris", "Give the Shepherd to Ember"]
    click("Give the Shepherd to Iris")
    state("""s.phase==='after' && here()===0 && !hand().length && s.p[2].h[0]===Guide.Shepherd &&
        s.dice.join()==='5,2' && scores().join()==='5,3' && !usedGuide(Guide.Shepherd)""")
    click("↶ Undo")
    assert choices() == [-1, 1]
    assert page.locator(".stage .directions").count() == 0
    click("Inspect Light I")
    state("here()===0 && s.phase==='after' && m.open")
    page.keyboard.press("Escape")
    page.locator('.tile.reachable[data-x="-1"]').focus()
    page.keyboard.press("ArrowRight")
    state("document.activeElement.dataset.x==='1'")
    page.keyboard.press("Enter")
    state("s.phase === 'done' && here() === s.p[1].x")
    state("document.activeElement.matches('.stage h2')")
    page.keyboard.press("Tab")
    state("document.activeElement.matches('.stage .primary')")
    page.keyboard.press("Tab")
    state("document.activeElement.textContent==='Give Guide'")
    page.keyboard.press("Enter")
    state("m.open")
    page.keyboard.press("Escape")
    state("!m.open && document.activeElement.textContent==='Give Guide'")
    click("Give Guide")
    assert give.all_text_contents() == ["Give the Shepherd to Pearl"]
    assert page.locator("dialog details").count() == 0
    click("Give the Shepherd to Pearl")
    state("s.a === 0 && s.phase === 'done' && !hand().length && s.p[1].h.join() === '0,4'")
    click("↶ Undo")
    state("hand().join() === '4' && s.p[1].h.join() === '0' && s.slot[1] === 2")
    end_turn()
    state("s.a === 1 && s.phase === 'before' && hand().join() === '0'")
    click("Give Guide")
    assert give.all_text_contents() == ["Give the Seer to Jade"]
    click("Give the Seer to Jade")
    state("!hand().length && s.p[0].h.join() === '4,0' && s.slot[1] === 2")
    preset("Stack up to four steps")
    assert choices() == [-4,-3,-1,0,1,2]
    assert page.locator(".tile.wanderer").evaluate_all("tiles => tiles.map(el => Number(el.dataset.x))") == [-4, 1, 2]
    state("canUse(Guide.Shepherd) && !transfers().length && scores().join()==='6,2'")
    use("Shepherd")
    click("Give the Wanderer to Pearl")
    state("""s.phase==='after' && here()===-2 && s.p[1].h.includes(Guide.Wanderer) &&
        scores().join()==='5,2' && usedGuide(Guide.Shepherd) && !canUse(Guide.Shepherd)""")
    assert not page.locator(".tile.wanderer").count()
    click("↶ Undo")
    assert choices() == [-4,-3,-1,0,1,2]
    assert turn_layout() == initial_layout
    state("document.documentElement.scrollHeight === innerHeight")
    move(2)
    click("Keep Radiance")
    state("active(Sky.Radiance) && here()===-2 && s.phase==='after'")
    assert 2 in choices()
    radiance_offer()
    state("hand().length === 1 && hand()[0] === Guide.Wanderer")
    click("Swap with the Shepherd")
    state("!m.open && s.slot[2] === Guide.Wanderer && hand()[0] === Guide.Shepherd")
    click("↶ Undo")
    state("s.slot[2] === 4 && hand().includes(7)")
    # Two companions still require an explicit choice.
    preset("Shepherd · send either Guide")
    click("Swap with the Shepherd")
    assert page.locator("dialog .choice").all_text_contents() == [
        "Leave the Seer · Take the Shepherd", "Leave the Weaver · Take the Shepherd",
    ]
    click("Leave the Weaver · Take the Shepherd")
    state("!m.open && s.slot[2] === Guide.Weaver && hand().join() === '0,4'")
    click("↶ Undo")
    state("s.slot[2] === Guide.Shepherd && hand().join() === '0,2'")
    page.emulate_media(reduced_motion="no-preference")
    # Fix the replacement die, independent of SVG stars and deck randomness.
    page.evaluate("die = () => 1")
    preset("Light and Dark rerolls")
    state("s.dice.join() === '1,5'")
    page.evaluate("s.revealed.push(Sky.Harmony);s.sky=Sky.Harmony;render()")
    page.locator(".sky.ready").click()
    assert page.locator("#modalHeading").text_content() == "Providence"
    page.locator("dialog .choice").click()
    state("s.rollNotes[0].includes('same face')")
    check_cast("Light")
    state("!diceActions().some(a => a.source === 'Providence')")
    click("Change Dark die, showing 5")
    page.locator("dialog").get_by_role("button", name="Echoing Depths · Reroll Dark").click()
    state("result() === 'Quiet' && !canUse(2) && !diceActions().length")
    check_cast("Dark")
    replace_dice(3, 5)
    use("Weaver")
    click("The Weaver · Reroll Light")
    check_cast("Light")
    state("s.used === 2 && !diceActions().length")
    click("↶ Undo")
    state("canUse(2) && s.rerolled.length === 2")
    check_cast()
    page.reload()
    state("canUse(2) && s.rerolled.length === 2")
    preset("Oppression · Light 6")
    oppression_prompt(2)
    page.evaluate("die = () => 2")
    click(oppressed_die)
    check_cast("Light")
    state("s.phase==='after' && s.dice.join()==='2,2' && s.rollNotes.length===1 && !canUse(Guide.Weaver)")
    # Recreate a double six under Oppression and Reversal. The sky must wait
    # for the mandatory reroll, even if the traveler reloads the game.
    page.evaluate("s.revealed.push(Sky.Reversal)")
    replace_dice(6, 6)
    oppression_prompt(6)
    page.reload()
    oppression_prompt(6)
    page.evaluate("die = () => 4")
    click(oppressed_die)
    check_cast("Light")
    state("s.dice.join()==='4,6' && result()==='Light' && s.rollNotes[0].includes('Oppression')")
    assert choices()
    click("↶ Undo")
    oppression_prompt(6)
    page.evaluate("die = () => 6")
    click(oppressed_die)
    state("s.phase==='after' && s.dice.join()==='6,6' && pickingSky() && s.rollNotes.length===1")
    page.evaluate("die = () => 2")
    preset("Stargazer’s Point · choose a star")
    state("path() === Path.Observatory && result() === 'Celestial' && pickingSky()")
    page.evaluate("() => {overrideSky(Sky.Benevolence); render()}")
    state("active(Sky.Benevolence) && path()===Path.Observatory && pickingSky() && observing()")
    page.locator(".spread .back:enabled").first.click()
    page.locator(".spread .back:enabled").first.click()
    assert page.locator(".spread .preview").count() == 2
    page.locator(".spread .preview").last.click()
    state("s.phase==='done' && s.stats.draws===1 && s.revealed.length===2")
    assert page.locator(".spread .back").count() == 10
    preset("Stargazer’s Point · choose a star")
    replace_dice(6)
    oppression_prompt(2)
    click(oppressed_die)
    state("s.dice[0] === 2 && s.rollNotes.length === 1 && s.rollNotes[0].includes('Oppression')")
    assert "Reroll complete." in page.locator(".sky").inner_text()
    preset("The Old Fortress + Reversal")
    state("s.dice.join() === '6,2' && result() === 'Dark' && routes().length > 0")
    move(-1)
    state("s.phase === 'done' && here() === -1")
    click("↶ Undo")
    use("Alchemist")
    assert page.locator("dialog .choice").all_text_contents() == ["The Alchemist · Flip Light · 6 → 1"]
    click("The Alchemist · Flip Light · 6 → 1")
    check_cast("Light")
    assert -1 not in choices()
    click("↶ Undo")
    replace_dice(3, 3)
    assert page.locator(".seat.active .gCard.use").count() == 0
    assert page.locator("button.die").count() == 0
    page.locator(".seat.i0 .gCard").click()
    assert "The dice match" in page.locator("#modal").inner_text()
    click("Close")
    replace_dice(2, 5)
    click("Change Dark die, showing 5")
    assert die_labels(page.locator("dialog")) == ["The Alchemist · Flip Dark · 5 → 2"]
    click("The Alchemist · Flip Dark · 5 → 2")
    check_cast("Dark")
    state("usedGuide(1) && !canUse(1) && s.dice.join() === '2,2' && result() === 'Celestial'")
    preset("Twilight Terrace · blocked sky")
    assert "Twilight Terrace blocks Providence" in page.locator(".sky").inner_text()
    state("!diceActions().some(a => a.source === 'Providence')")
    page.evaluate("() => {s.revealed.push(Sky.Benevolence); render()}")
    state("path()===Path.SunlessCourt && !active(Sky.Benevolence) && !active(Sky.Providence)")
    preset("The Weeping Willow · Lost")
    state("scores().join()==='5,5' && result()==='Balance' && canPickUp()")
    check_light_bonus(4)
    replace_dice(3, 5)
    state("isPendingFall() && canPickUp()")
    click("Take the Wanderer")
    state("hand().length===1 && scores().join()==='3,5' && result()==='Dark'")
    replace_dice(4, 5)
    state("scores().join()==='4,5' && result()==='Dark'")
    assert sorted(page.locator(".dice .die small").all_text_contents()) == ["Dark 5", "Light 4"]
    page.evaluate("() => {me().h.push(s.slot[-2]); delete s.slot[-2]; render()}")
    check_light_bonus(4)
    state("scores().join()==='5,5' && result()==='Balance'")
    page.evaluate("() => {roll([5,4]); render()}")
    state("scores().join()==='6,4' && result()==='Light' && !routes().some(r=>r.effects.includes('Light 6'))")
    # Reversal cannot turn a natural Dark 6 into a Hard Fall against Attuned Light 5.
    page.evaluate("() => {s.revealed.push(Sky.Reversal); roll([5,6]); render()}")
    state("active(Sky.Reversal) && result()==='Balance' && scores().join()==='6,6' && !hardFall()")
    check_light_bonus(5)
    # The Fool ignores Reversal but never the Attuned bonus.
    page.evaluate("() => {[hand()[1],s.slot[1]]=[s.slot[1],hand()[1]]; roll([4,6]); render()}")
    state("protectedByFool() && scores().join()==='5,6' && hardFall()")
    check_light_bonus(4)
    preset("Guided tie")
    assert choices() == []
    page.locator(".spread .back").first.click()
    state("s.revealed.length===2 && s.phase==='done'")
    page.reload()
    state("s.revealed.length===2")
    preset("Stacked skies")
    state("active(10) && active(11) && s.revealed.length===5")
    state("new Set(Object.values(s.map)).size===8")
    assert "5 revealed · 5 in effect" in page.locator(".sky").text_content()
    # A matching pair would prevent the borrowed Seer from acting.
    page.evaluate("() => {const seq = [4,2,5,3]; die = () => seq.shift()}")
    click("Roll dice")
    state("canUse(0) && !hand().includes(0)")
    check_cast("Light", "Dark")
    click("Use the Seer")
    check_cast("Light", "Dark")
    page.emulate_media(reduced_motion="reduce")
    check_cast()
    state("usedGuide(0) && s.slot[1]===0")
    preset("Guardian · rescue")
    page.locator(".seat.i1 .gCard").filter(has_text="Guardian").click()
    assert "only on" not in page.locator("#modal").inner_text()
    click("Close")
    assert choices() == [-2]
    move(-2)
    click("Place Guardian")
    state("s.slot[-1]===3 && here()===-1 && !s.stats.falls")
    click("Take the Guardian")
    state("s.phase==='done' && hand().includes(Guide.Guardian) && !slot(-1)")

    # The six forces two steps before the gap. Rescue and pickup are both possible.
    preset("Guardian · Hard Fall")
    state("s.phase==='after' && canUse(Guide.Alchemist)")
    assert "Hard Fall" in page.locator(".stage .sub").inner_text()
    move(-3)
    state("s.phase==='catch' && s.catchAt===-2 && s.pending.steps===2")
    assert "Hard Fall" in page.locator(".stage .hint").inner_text()
    click("Place Guardian")
    state("""s.phase==='discover' && s.turn===1 && s.a===0 && here()===-2 &&
        s.slot[-2]===Guide.Guardian && s.seen[-2] && !s.seen[-1] && !s.seen[-3] && !s.known[-3]""")
    click("Take the Guardian")
    state("s.phase==='done' && hand().includes(Guide.Guardian) && !slot(-2) && canGiveNow()")

    preset("Origin · Undertow")
    state("here()===0 && !hand().length && result()==='Dark' && active(Sky.Undertow)")
    assert choices() == [-3]
    assert "1 revealed · 1 in effect" in page.locator(".sky").text_content()
    assert "Undertow +1 required" in page.locator(".stage .sub").inner_text()
    page.locator(".tile.here").click()
    assert "No Guide can watch over this Path." in page.locator("#modal").inner_text()
    click("Close")
    move(-3)
    page.reload()
    state("s.phase==='catch' && s.catchAt===-2 && s.to===-3")
    click("Place Guardian")
    state("here()===-2 && s.slot[-2]===Guide.Guardian && s.slot[-1]===Guide.Weaver")
    click("↶ Undo")
    click("Fall to Dark III")
    state("here()===-3 && !slot(-3) && s.stats.falls===1 && s.phase==='done'")
    preset("Transcendence · Mercy’s Well")
    state("!hand().length && result()==='Light' && canUse(Guide.Wanderer)")
    assert 1 in choices()
    click("Take the Wanderer")
    state("result()==='Dark' && scores().join()==='4,3' && !pickingSky()")
    click("Leave Guide")
    click("Leave the Wanderer")
    move(1)
    state("here()===1 && !hand().length && s.slot[-1]===Guide.Wanderer && usedGuide(Guide.Wanderer)")
    preset("Martyr · rescue")
    move(1)
    state("s.phase==='offer'")
    page.reload()
    state("s.phase==='offer' && practice")
    page.locator(".seat.i1 .gCard.use").click()
    click("Decline for this turn")
    state("s.phase==='after' && s.p[1].h.includes(5)")
    assert choices() == [-1, 0]
    move(0)
    state("s.phase==='done' && here()===0")
    preset("Martyr · rescue")
    move(1)
    click("Back")
    state("s.phase==='after' && !s.martyrDeclined")
    move(1)
    page.locator(".seat.i1 .gCard.use").click()
    page.locator("dialog").get_by_role("button", name="Pearl offers Martyr").click()
    state("s.slot[1] === 5")
    preset("Stack up to four steps")
    radiance_offer()
    state("s.slot[2] === 4 && s.used === 7")
    assert normal == page.evaluate("localStorage.getItem(saveKey)")
    click("Return to journey")
    state("!practice && s.phase==='before' && s.turn===1 && !sessionStorage.getItem(practiceKey)")
    assert normal == page.evaluate("localStorage.getItem(saveKey)")

    # Stay in the same practice table longer than the Undo buffer.
    page.evaluate("() => {preset(19);for (let n=0;n<75;n++) changeState(() => log('Practice'))}")
    page.reload()
    state("practice && s.log.length > 70")
    click("Return to journey")
    assert normal == page.evaluate("localStorage.getItem(saveKey)")

    # Duality extends a Dark win. The Wanderer does not.
    preset("Guardian · rescue")
    page.evaluate("""() => {
        s.p[0].h=[7];s.slot[3]=1;
        s.slot[-4]=s.slot[-3];delete s.slot[-3];
        me().x=-1;s.seen[-1]=true;begin();roll([2,5]);render()
    }""")
    assert choices() == [-3]
    state("!canUse(Guide.Wanderer) && !document.querySelector('.tile.wanderer')")
    page.locator(".seat.active .gCard").filter(has_text="Wanderer").click()
    assert "The Wanderer can only extend a voluntary step." in page.locator("#modal").inner_text()
    click("Close")
    move(-3)
    state("s.phase==='catch' && s.catchAt===-2 && !s.pending.w")
    click("↶ Undo")
    page.evaluate("() => {overrideSky(Sky.Duality);render()}")
    assert choices() == [-4]
    move(-4)
    state("!m.open && s.phase==='catch' && s.catchAt===-3 && !usedGuide(7)")
    click("Place Guardian")
    state("here()===-3 && !usedGuide(7) && !s.stats.falls")

    preset("Undertow · longer fall")
    assert choices() == [-4]
    description = page.locator(".stage .sub").inner_text()
    assert "Undertow +1 required" in description and "Duality" not in description
    assert "Dark III is empty" in page.locator(".stage .hint").inner_text()
    page.evaluate("""() => {
        s.slot[-3] = s.slot[4]; delete s.slot[4]
        s.slot[-4] = s.slot[3]; delete s.slot[3]
        render()
    }""")
    assert choices() == [-3]
    assert "Duality" not in page.locator(".stage .sub").inner_text()
    # The Alchemist still targets only the higher die.
    page.evaluate("() => {roll([5, 2]); render()}")
    assert choices() == [-2, 0]
    assert "Duality" not in page.locator(".stage .sub").inner_text()
    state("diceActions().some(a=>a.source===Guide.Alchemist && a.index===0)")
    preset("Undertow · longer fall")
    move(-4)
    state("!m.open && s.phase==='catch' && s.catchAt===-3 && s.pending.steps===2")
    assert "Dark III" in page.locator(".stage .sub").inner_text()
    page.reload()
    click("Place Guardian")
    state("here()===-3 && s.slot[-3]===Guide.Guardian && !s.stats.falls")
    click("↶ Undo")
    click("Fall to Dark IV")
    state("here()===-4 && s.stats.falls===1 && guardianOwner()===1 && s.phase==='done'")

    # The Alchemist travels with us. The Architect watches the Summit.
    preset("Summit · Transcendence")
    assert page.get_by_role("button", name="Use the Architect", exact=True).is_visible()
    page.evaluate("() => {const seq = [6,5]; die = () => seq.shift()}")
    click("Roll dice")
    click("Use the Architect")
    architect_path(-1)
    assert page.locator('.tile.architect-first[data-x="-1"]').count() == 1
    assert not page.locator(".tile.light.architect-option").count()
    architect_path(-2)
    state("""s.test && s.phase==='after' && s.dice.join()==='6,5' && s.slot[5]===8 &&
        at(-2)===Path.EchoCave && at(-1)===Path.SunrisePass && usedGuide(8) && canUse(1)""")
    assert not page.get_by_role("button", name="Use the Architect", exact=True).count()
    page.reload()
    state("usedGuide(8) && !canUse(8) && canUse(1)")
    click("Confirm Light")
    state("s.end==='Enlightenment'")

    preset("Architect · swap")
    page.evaluate("() => {const seq = [3,4]; die = () => seq.shift()}")
    click("Roll dice")
    assert choices() == [-1]
    state("isPendingFall() && !canUse(Guide.Architect)")
    move(-1)
    state("!isPendingFall() && canUse(Guide.Architect)")
    use("Architect")
    assert page.locator(".tile.architect-option").count() == 4
    architect_path(-1)
    state("here()===-1 && !usedGuide(Guide.Architect)")
    page.keyboard.press("Escape")
    assert choices() == [] and not page.locator(".tile.architect-first").count()
    use("Architect")
    architect_path(2)
    architect_path(1)
    state("""s.dice.join()==='3,4' && here()===-1 && usedGuide(8) && !canUse(8) &&
        at(1)===Path.Observatory && at(2)===Path.TempleOfReturn &&
        s.slot[1]===Guide.Fool && s.slot[2]===Guide.Martyr""")
    assert choices() == []

    # Harmony allows voluntary movement on Balance. A reroll can still create a true pair.
    preset("Harmony + Communion · Balance")
    state("scores().join()==='5,5' && result()==='Harmony' && stayReason()==='Harmony' && !pickingSky() && !canQuiet() && canUse(Guide.Weaver)")
    assert "Harmony" in page.locator(".stage .sub").inner_text()
    assert not page.locator(".spread .back:enabled, .spread .canQuiet").count()
    assert 1 in choices()
    move(1)
    state("s.phase==='done' && here()===1 && s.revealed.length===3 && s.stats.draws===0")
    click("↶ Undo")
    page.evaluate("die = () => 5")
    use("Weaver")
    click("The Weaver · Reroll Light")
    state("s.dice.join()==='5,5' && result()==='Celestial' && pickingSky() && canQuiet()")
    assert not choices()
    assert page.locator(".spread .canQuiet").count() == 2
    page.locator(".spread .back").first.click()
    state("s.phase==='done' && s.revealed.length===4 && s.stats.draws===1")
    click("↶ Undo")
    page.locator(".spread .canQuiet").filter(has_text="Isolation").click()
    click("Close")
    state("s.phase==='after' && active(Sky.Isolation)")
    page.locator(".spread .canQuiet").filter(has_text="Isolation").click()
    click("Quiet Isolation")
    state("s.phase==='done' && !active(Sky.Isolation) && active(Sky.Communion) && s.stats.draws===0")
    state("!transfers().length && s.log[0][1].includes('quiets Isolation')")
    page.reload()
    state("s.revealed.length===2 && !active(Sky.Isolation) && here()===0")
    preset("Harmony + Communion · Balance")
    page.evaluate("() => {roll([2,2]); render()}")
    assert not page.locator(".spread .canQuiet").filter(has_text="Communion").count()
    state("!canQuiet(Sky.Communion) && canQuiet(Sky.Harmony)")
    page.evaluate("() => {roll([1,1]); render()}")
    assert not page.locator(".spread .back:enabled, .spread .canQuiet").count()
    # Remember Communion's position in this deal, not a fixed card number.
    spread = page.evaluate("s.spread")
    stars = page.locator(".spread button")
    position = stars.all_text_contents().index("Communion")
    click("Quiet the Skies")
    state("s.phase==='done' && !s.revealed.length")
    page.reload()
    assert page.evaluate("s.spread") == spread
    assert page.locator(".spread .back").count() == 12
    assert "Communion" not in stars.nth(position).evaluate("el => el.outerHTML")
    end_turn()
    page.evaluate("() => {roll([3,3]); render()}")
    click(f"Reveal Celestial {position + 1}")
    assert stars.nth(position).inner_text() == "Communion"
    state("s.phase==='done' && s.revealed.length===1 && active(Sky.Communion)")

    # A traveler at Stargazer’s Point can still help with a pair under Harmony.
    preset("Stargazer’s Point · Communion")
    state("active(Sky.Harmony) && result()==='Celestial' && observing() && pickingSky() && canQuiet()")
    assert not choices()
    first = page.evaluate("s.spread.indexOf(Sky.Eclipse) + 1")
    click(f"Inspect Celestial {first}")
    state("s.preview.length===1 && !canQuiet() && s.stats.draws===0")
    click(f"Deselect Celestial {first}")
    state("!s.preview.length && canQuiet() && s.stats.draws===0 && s.revealed.length===3")
    for sky in ["Eclipse", "Reversal"]:
        index = page.evaluate("name => s.spread.indexOf(Sky[name]) + 1", sky)
        page.locator(f".spread .back:nth-child({index})").click()
        state("s.phase==='spread' && !canQuiet() && s.stats.draws===0 && s.revealed.length===3")
        assert not choices()
        page.reload()
        state("practice && s.phase==='spread' && !canQuiet()")
    previews = page.locator(".spread .preview")
    assert previews.count() == 2
    assert not page.locator(".spread .back:enabled, .spread .canQuiet").count()
    previews.filter(has_text="Eclipse").click()
    state("""s.stats.draws===1 && s.revealed.length===4 && active(Sky.Eclipse) &&
        !active(Sky.Reversal) && s.phase==='done' && !pickingSky() && !diceActions().length""")
    assert page.locator(".spread .back").count() == 8
    page.reload()
    state("s.phase==='done' && here()===-1 && !pickingSky() && !canQuiet()")

    # Narrow Crossing decides Balance unless the traveler spends Benevolence.
    preset("Narrow Crossing + Harmony")
    state("path()===Path.FaultLine && result()==='Dark' && !pickingSky() && !canQuiet()")
    assert "Narrow Crossing" in page.locator(".stage .sub").inner_text()
    assert not page.locator(".spread .back:enabled, .spread .canQuiet").count()
    assert choices() == [0]
    page.evaluate("() => changeState(() => s.revealed.push(Sky.Benevolence))")
    open_benevolence()
    assert choices() == [0]
    click("Keep Benevolence")
    state("active(Sky.Benevolence) && result()==='Dark' && path()===Path.FaultLine")
    quiet_benevolence()
    state("result()==='Harmony' && !pickingSky() && !canQuiet() && canUse(Guide.Weaver)")
    assert "Harmony" in page.locator(".stage .sub").inner_text()
    assert 2 in choices()
    click("↶ Undo")
    state("active(Sky.Benevolence) && result()==='Dark' && active(Sky.Harmony) && s.blessedAt == null")
    assert choices() == [0]
    move(0)
    state("s.phase==='done' && here()===0")

    preset("Abandoned Monastery + Transcendence")
    state("!canUse(Guide.Seer) && !canUse(Guide.Weaver) && !canUse(Guide.Alchemist)")
    assert not page.locator(".seat.active .gCard.use, .stage button.die").count()
    click("Swap with the Weaver")
    click("Leave the Seer · Take the Weaver")
    state("!diceActions().length && s.slot[1]===Guide.Seer")
    page.evaluate("() => {[s.slot[1],s.p[1].h[0]]=[s.p[1].h[0],s.slot[1]];render()}")
    state("protectedByFool() && canUse(Guide.Alchemist) && canUse(Guide.Weaver)")

    # The Monastery only offers Benevolence once the watching Weaver could help.
    preset("Abandoned Monastery + Transcendence")
    page.evaluate("""() => {
        s.p[2].h.push(...hand().splice(0))
        s.revealed.push(Sky.Benevolence)
        begin()
        const seq = [4, 2]
        die = () => seq.shift()
        render()
    }""")
    state("!hand().length && at(here())===Path.TempleOfSilence && active(Sky.Benevolence) && s.phase==='before'")
    assert not page.locator(".stage .bless").count()
    click("Roll dice")
    state("!canUse(Guide.Weaver) && !diceActions().length")
    quiet_benevolence()
    state("!hand().length && s.slot[1]===Guide.Weaver && canUse(Guide.Weaver)")
    assert page.get_by_role("button", name="Use the Weaver", exact=True).is_visible()

    # At the Oathstone the traveler may stay without spending the star or unlock both Guides.
    preset("Abandoned Monastery + Transcendence")
    page.evaluate("""() => {
        s.map[1] = Path.ShrineOfVows
        overrideSky(Sky.Benevolence)
        begin()
        const seq = [4, 5, 3, 1]
        die = () => seq.shift()
        render()
    }""")
    click("Roll dice")
    state("result()==='Balance' && scores().join()==='5,5' && !canUse(Guide.Alchemist) && !canUse(Guide.Seer)")
    assert choices() == [1]
    assert page.locator('.tile.here.reachable .distance').inner_text() == "Stay"
    assert not page.get_by_role("button", name="Stay here", exact=True).count()
    check_prompt(initial_layout)
    state("active(Sky.Benevolence) && s.phase==='after' && s.dice.join()==='4,5'")
    move(1)
    state("here()===1 && s.phase==='done' && !usedGuide(Guide.Seer) && !usedGuide(Guide.Alchemist)")
    click("↶ Undo")
    quiet_benevolence()
    state("canUse(Guide.Alchemist) && canUse(Guide.Seer)")
    click("Change Dark die, showing 5")
    panes = page.locator("dialog .diePane")
    assert panes.count() == 2
    assert die_labels(panes.nth(0)) == ["The Alchemist · Flip Dark · 5 → 2", "The Seer · Reroll both"]
    assert die_labels(panes.nth(1)) == ["The Seer · Reroll both"]
    click("The Alchemist · Flip Dark · 5 → 2")
    state("usedGuide(Guide.Alchemist) && s.dice.join()==='4,2'")
    use("Seer")
    state("usedGuide(Guide.Seer) && s.dice.join()==='3,1'")

    # The Temple silences the Shepherd only while the traveler is there.
    preset("Shepherd · send once")
    page.evaluate("""() => {
        s.map[1] = Path.TempleOfSilence
        arrive(me(), 1)
        begin()
        const seq = [2, 5]
        die = () => seq.shift()
        render()
    }""")
    state("!canUse(Guide.Shepherd)")
    click("Roll dice")
    state("result()==='Dark' && !canUse(Guide.Shepherd)")
    move(0)
    state("s.phase==='done' && here()===0 && s.p[1].x===1 && !transfers().length && canUse(Guide.Shepherd)")
    use("Shepherd")
    click("Give the Weaver to Pearl")
    state("s.phase==='done' && usedGuide(Guide.Shepherd) && s.p[1].h.includes(Guide.Weaver)")
    click("↶ Undo")
    page.evaluate("() => {begin(); roll([5, 2]); render()}")
    state("canUse(Guide.Shepherd)")
    move(1)
    state("s.phase==='done' && !canUse(Guide.Shepherd) && !usedGuide(Guide.Shepherd)")
    page.locator(".seat.active .gCard").filter(has_text="Shepherd").click()
    assert page.locator("#modal .aqua").inner_text() == "You cannot invoke Guides here."
    click("Close")

    preset("The Lost Woods · Martyr")
    move(1)
    click("Request Martyr")
    click("Pearl offers Martyr")
    click("Swap with the Martyr")
    state("!m.open && here()===1 && recipient(0) && hand()[0]===Guide.Martyr && s.slot[1]===Guide.Weaver")
    click("Swap with the Weaver")
    state("!m.open && hand()[0]===Guide.Weaver && s.slot[1]===Guide.Martyr")

    # Distant giving is closed even under Communion. A player at the landing
    # can still accept a local gift after a Fall or Hard Fall.
    for dark, landing, label in [(5, -1, "Fall"), (6, -2, "Hard Fall")]:
        preset("Harmony + Communion · Balance")
        page.evaluate("""landing => {
          overrideSky(Sky.Communion)
          s.p[1].x=landing
          s.seen[landing]=s.known[landing]=true
          s.p[2].x=0
          begin()
          render()
        }""", landing)
        click("Give Guide")
        assert page.locator("dialog .choice").count() == 2
        click("Give the Weaver to Iris")
        page.evaluate("dark => {const seq = [2,dark]; die = () => seq.shift()}", dark)
        click("Roll dice")
        state("s.phase==='after' && here()===0 && !diceActions().length && canGiveNow()")
        click("Give Guide")
        assert give.all_text_contents() == ["Give the Wanderer to Iris"]
        click("Give the Wanderer to Iris")
        state("s.phase==='after' && here()===0 && !hand().length && result()==='Dark'")
        click("↶ Undo")
        assert choices() == [landing]
        assert page.locator(".stage .sub").inner_text().startswith(label)
        move(landing)
        state(f"s.phase==='discover' && here()==={landing} && transfers().length===1")
        assert not choices()
        if dark == 6:
            click("Give Guide")
            click("Give the Wanderer to Pearl")
            click("Take the Fool")
            state("s.p[1].h.join()==='7' && hand()[0]===Guide.Fool && !active(Sky.Communion)")
        else:
            click("Take the Architect")
            page.reload()
            state("s.phase==='done' && active(Sky.Communion)")
            click("Give Guide")
            click("Give the Architect to Pearl")
            state("s.p[1].h.join()==='8' && hand().join()==='7'")

    # The Shepherd can send once. A new companion or landing never refreshes it.
    preset("Shepherd · send once")
    use("Shepherd")
    click("Give the Weaver to Pearl")
    click("Take the Seer")
    state("usedGuide(4) && !canUse(4) && !transfers(true).length && hand().includes(Guide.Seer)")
    click("Leave Guide")
    click("Leave the Seer")
    page.evaluate("() => {const seq = [2,5]; die = () => seq.shift()}")
    click("Roll dice")
    page.reload()
    state("s.phase==='after' && s.slot[-1]===Guide.Seer && !canUse(Guide.Shepherd)")
    move(-2)
    click("Take the Architect")
    use("Architect")
    architect_path(-2)
    architect_path(-1)
    state("s.phase==='done' && usedGuide(8) && !canUse(8) && usedGuide(4) && !canUse(4)")
    page.reload()
    state("""hand().join()==='4,8' && !slot(-2) && !transfers(true).length &&
        s.p[1].h[0]===Guide.Weaver && usedGuide(4)""")
    end_turn()
    state("s.a===1 && s.turn===2 && !usedGuide(4)")

    # Borrow the watcher, then let the other traveler choose a Guide.
    preset("Shepherd · request")
    click("Use the Shepherd")
    click("Ask Pearl for a Guide")
    assert page.locator("#modal .choice").all_text_contents() == ["Accept", "Decline"]
    click("Decline")
    state("!hand().length && canUse(Guide.Shepherd) && s.p[1].h.length===2")
    click("Use the Shepherd")
    click("Ask Pearl for a Guide")
    click("Accept")
    state("!hand().length && !usedGuide(Guide.Shepherd) && s.p[1].h.length===2")
    assert page.locator("#modal .choice").all_text_contents() == ["Send the Guardian", "Send the Wanderer"]
    click("Send the Wanderer")
    state("""s.phase==='before' && hand().join()==='7' && s.p[1].h.join()==='3' &&
        s.slot[2]===Guide.Shepherd && usedGuide(Guide.Shepherd) && !canUse(Guide.Shepherd)""")
    page.reload()
    state("usedGuide(Guide.Shepherd) && !canUse(Guide.Shepherd)")

    # The watcher can help from afar, but the traveler still needs an Abyss Roll.
    preset("The Beacon · Shepherd rescue")
    click("Keep watch")
    state("s.keptWatch && s.phase==='done' && here()===-1 && s.p[1].x===-5")
    use("Shepherd")
    click("Give the Seer to Pearl")
    page.reload()
    state("s.keptWatch && usedGuide(Guide.Shepherd) && s.p[1].h.includes(Guide.Seer)")
    end_turn()
    state("s.a===1 && s.test && here()===-5 && s.phase==='before' && hand().includes(Guide.Seer)")

    # A successful roll offers either the normal step or a return to the watcher.
    preset("Follow the Beacon · Abyss Roll")
    assert choices() == [-4, -1]
    move(-4)
    state("here()===-4 && !s.test && s.phase==='done'")
    click("↶ Undo")
    assert choices() == [-4, -1]
    move(-1)
    state("here()===-1 && s.p[0].x===-1 && !s.test && s.phase==='done'")

    preset("Stargazer’s Point · passing through")
    state("observing() && result()==='Light' && here()===2 && at(here())===Path.Observatory")
    assert not page.get_by_role("button", name="Keep watch", exact=True).count()
    assert 2 in choices() and 3 in choices()
    click("Stargaze")
    state("s.phase==='done' && here()===2 && me().memory.stargaze===1 && observing()")
    click("↶ Undo")
    state("s.phase==='after' && me().memory.stargaze===0 && observing()")
    move(3)
    state("s.phase==='offer' && observing()")
    page.locator(".stage").get_by_role("button", name="The Seer", exact=True).click()
    state("here()===3 && !s.keptWatch && !observing()")

    # The Temple is a destination for your own Light win, even under Benevolence.
    preset("The Waystone · shortcut")
    state("here()===0 && result()==='Light'")
    assert choices() == [-1, 1, 3]
    page.evaluate("() => {overrideSky(Sky.Benevolence); render()}")
    assert choices() == [-1, 1, 3]
    move(3)
    state("""here()===3 && !s.seen[1] && !s.seen[2] && !slot(1) && !slot(2) &&
        s.p[1].x===0 && s.p[1].h.join()==='3,8' && s.slot[3]===Guide.Wanderer && hand()[0]===Guide.Seer""")
    page.reload()
    state("active(Sky.Benevolence) && beaconDestination()===null && s.phase==='done' && here()===3")
    assert not page.get_by_role("button", name="The Waystone", exact=True).count()
    preset("The Oathstone · fixed dice")
    state("active(Sky.Oppression) && s.dice.join()==='6,2' && !diceActions().length && !s.rollNotes.length")
    assert page.locator("button.die").count() == 0
    preset("Light 6 · extra step")
    assert choices() == [-2, -1, 1, 2]
    move(2)
    click("The Architect")
    state("here()===2 && s.slot[2]===Guide.Architect && s.seen[2] && !s.seen[1] && !slot(1)")
    preset("Return across a gap")
    assert choices() == [1, 3]
    move(1)
    state("here()===1 && !s.seen[2] && !slot(2) && !hand().length")

    # A true pair can reveal a Celestial even without a companion or at a threshold.
    preset("Lost tie")
    state("pickingSky() && !hand().length")
    page.locator(".spread .back").first.click()
    state("here()===0 && s.phase==='done' && s.revealed.length===1")
    preset("Summit · Transcendence")
    page.evaluate("() => {const seq = [3,3]; die = () => seq.shift()}")
    click("Roll dice")
    state("pickingSky() && s.test")
    page.locator(".spread .back").first.click()
    state("here()===5 && s.phase==='done' && s.revealed.length===2 && !s.end")

    preset("Fool + Reversal")
    state("hardFall() && !active(Sky.Reversal) && !canWatch(0)")
    click("Leave Guide")
    click("Leave the Fool")
    state("s.dice.join()==='2,6' && result()==='Light' && active(Sky.Reversal) && canKeepWatch()")
    assert "Reversal" in page.locator(".stage .sub").inner_text()
    click("Take the Fool")
    state("s.dice.join()==='2,6' && hardFall() && !canKeepWatch()")

    preset("Stargazer’s Point · the Fool")
    state("!canWatch(0) && !canWatch(1) && !canKeepWatch()")
    assert 2 not in choices() and not page.get_by_role("button", name="Stargaze", exact=True).count()
    click("Swap with the Fool")
    state("!m.open && hand()[0]===Guide.Fool && s.slot[2]===Guide.Seer && !canWatch(0) && canWatch(1) && !canKeepWatch()")

    # The Hard Fall reaches the Seer. Rerolling into a regular Fall stops one platform sooner.
    preset("Seer · catch a fall")
    page.evaluate("() => {const seq = [5,1,2,6,5]; die = () => seq.shift()}")
    use("Seer")
    move(-3)
    click("Leave Guide")
    click("Leave the Seer")
    end_turn()
    click("Roll dice")
    assert choices() == [-3]
    move(-3)
    state("""s.phase==='discover' && s.a===1 && s.p[1].x===-3 && s.known[-3] &&
        s.slot[-3]===Guide.Seer && s.stats.falls===1""")
    click("Take the Seer")
    state("here()===-3 && hand().includes(Guide.Seer) && s.stats.falls===1")
    click("↶ Undo")
    click("↶ Undo")
    use("Weaver")
    click("The Weaver · Reroll Dark")
    state("s.phase==='after' && s.dice.join()==='2,5' && here()===0")
    assert choices() == [-2]
    move(-2)
    state("""s.phase==='done' && s.dice.join()==='2,5' && here()===-2 &&
        !hand().includes(Guide.Seer) && s.slot[-3]===Guide.Seer && s.stats.falls===1""")

    preset("Providence · reroll any Light face")
    page.emulate_media(reduced_motion="no-preference")
    page.evaluate("() => {const seq = [1,4,3]; die = () => seq.shift()}")
    state("s.dice.join()==='3,5' && scores().join()==='4,5'")
    for die in ["Light die, showing 3, plus 1, total 4", "Dark die, showing 5"]:
        click("Change " + die)
        assert die_labels(page.locator("dialog")) == [
            "The Alchemist · Flip Dark · 5 → 2", "The Weaver · Reroll Dark",
            "Echoing Depths · Reroll Dark", "The Weaver · Reroll Light", "Quiet Providence · Reroll Light"
        ]
        click("Close")
    use("Alchemist")
    click("The Alchemist · Flip Dark · 5 → 2")
    check_cast("Dark")
    state("s.dice.join()==='3,2' && !canUse(Guide.Alchemist) && providenceReady()")
    click("↶ Undo")
    page.locator(".sky.ready").click()
    click("Quiet Providence · Reroll Light")
    check_cast("Light")
    state("s.dice.join()==='1,5' && !s.revealed.includes(Sky.Providence)")
    page.locator(".tile.here").click()
    click("Echoing Depths · Reroll Dark")
    check_cast("Dark")
    state("s.dice.join()==='1,4'")
    use("Weaver")
    click("The Weaver · Reroll Light")
    check_cast("Light")
    state("s.dice.join()==='3,4' && diceActions().every(a => a.source === Guide.Alchemist)")
    preset("Double sixes · Guides cannot reroll")
    state("pickingSky() && !canUse(Guide.Alchemist) && !canUse(Guide.Weaver) && !diceActions().length")
    replace_dice(1, 1)
    state("!pickingSky() && !diceActions().length")
    click("Quiet the Skies")
    state("s.phase==='done' && !s.revealed.length")
    preset("Oppression · matching sixes")
    oppression_prompt(6)
    page.reload()
    oppression_prompt(6)
    click(oppressed_die)
    check_cast("Light")
    state("s.dice.join()==='3,6' && s.rollNotes.length===1")
    assert page.locator(".roll-note").all_text_contents() == ["Oppression · Light 6 → 3"]
    page.emulate_media(reduced_motion="reduce")

    # A threshold landing is separate from the next player's turn and the test.
    def rotate():
        end_turn()
        for _ in range(3):
            click("Roll dice")
            move(-1)
            if page.evaluate("s.phase === 'discover'"):
                click("Leave here")
            end_turn()
        state("s.a===0 && s.test && s.phase==='before'")
        click("Roll dice")

    page.evaluate("() => {const seq = [4,2,4,2,4,2,4,2]; die = () => seq.shift()}")
    preset("Light IV · final climb")
    move(5)
    click("The Fool")
    state("here()===5 && s.phase==='done' && !s.test")
    rotate()
    click("Confirm Light")
    state("s.phase==='end' && s.end==='Enlightenment' && [1,2,3,4,5].every(slot)")
    page.reload()
    state("s.phase==='end' && s.end==='Enlightenment'")
    for position, landing in [("Fall · two platforms", -2), ("Hard Fall · three platforms", -3)]:
        preset(position)
        assert choices() == [landing]
        move(landing)
        state(f"here()==={landing} && s.stats.falls===1 && s.phase==='discover' && s.slot[here()]===Guide.Alchemist")
        click("Leave here")

    # Start one step away so the Precipice is reachable without a chained Fall.
    def reach_precipice(companion=False):
        page.evaluate("""companion => {
            preset(1)
            me().x = -4
            s.seen[-4] = s.known[-4] = true
            s.slot[-5] = s.slot[-2]
            delete s.slot[-2]
            if (companion) { s.p[1].x = -5; s.known[-5] = true }
            begin()
            roll([2, 5])
            render()
        }""", companion)
        move(-5)
        click("Leave here")

    reach_precipice()
    state("here()===-5 && s.phase==='done' && !s.test")
    page.evaluate("() => {const seq = [5,2,5,2,5,2,1,6]; die = () => seq.shift()}")
    rotate()
    click("Confirm Dark")
    state("s.phase==='end' && s.end==='the Abyss' && s.dice.join()==='1,6'")
    page.locator(".stage").get_by_role("button", name="Journey log").click()
    assert "Abyss" in page.locator("#modal").inner_text()
    click("Close")
    preset("Stack up to four steps")
    # Dense prompts must fit inside the turn panel without shifting the board.
    for width, height in [(2560, 1440), (1680, 1050), (1440, 901), (1280, 720), (1001, 600), (1024, 560)]:
        page.set_viewport_size({"width": width, "height": height})
        short_turn = turn_layout()
        page.evaluate("preset(10)")
        check_prompt(short_turn)
        page.evaluate("preset(30)")
        check_prompt(short_turn)
        page.evaluate("preset(26)")
        oppression_prompt(6)
        check_prompt(short_turn)
        click(oppressed_die)
        check_prompt(short_turn)
        state("document.documentElement.scrollHeight === innerHeight && scrollY === 0")
        page.evaluate("preset(12)")
        assert turn_layout() == short_turn
        # Check inside the panels too. Page height alone misses hidden options.
        state("""Array.from(document.querySelectorAll('.stage,.seat,.sky')).every(
            e=>e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1)""")
        state("parseFloat(getComputedStyle(document.querySelector('.gCard small')).fontSize)>=11")
        # Quiet Skies with a mandatory reroll and a Seer at the location.
        page.evaluate("""() => {
            preset(17)
            ;[s.slot[2], s.slot[-5]] = [s.slot[-5], s.slot[2]]
            s.revealed.push(Sky.Transcendence)
            s.sky = Sky.Transcendence
            roll([6, 1, 1])
            render()
        }""")
        oppression_prompt(1)
        check_prompt(short_turn)
        click(oppressed_die)
        state("result() === 'Quiet' && s.rollNotes.length === 1 && !canUse(Guide.Seer) && !diceActions().length")
        check_prompt(short_turn)
        # Arrive at the Precipice with another player and a waiting Guide.
        reach_precipice(companion=True)
        state("s.phase === 'done' && here() === -5 && transfers().length > 0")
        check_prompt(short_turn)

    for width, height in [(390,844), (320,568)]:
        page.set_viewport_size({"width":width, "height":height})
        page.wait_for_function("""() => {
            const t = document.querySelector('.here').getBoundingClientRect()
            return t.left>=0 && t.right<=innerWidth
        }""")
        page.evaluate("preset(10)")
        state("""Array.from(document.querySelectorAll('.tile.reachable,.tile.here')).every(
            e=>e.getBoundingClientRect().left>=0 && e.getBoundingClientRect().right<=innerWidth)""")
        click("Cards")
        for tab in ["Guides","Dark Paths","Light Paths","Celestials"]:
            page.get_by_role("tab", name=tab).click()
            page.get_by_role("tab", name=tab).hover()
            state("""document.querySelector('.cardScroll').scrollWidth<=document.querySelector('.cardScroll').clientWidth""")
            expected = {
                "Guides": "rgb(151, 243, 224)",
                "Dark Paths": "rgb(209, 184, 255)",
                "Light Paths": "rgb(255, 220, 145)",
                "Celestials": "rgb(243, 211, 150)",
            }
            selected = page.get_by_role("tab", name=tab, selected=True)
            assert selected.evaluate("el => getComputedStyle(el).backgroundColor") == expected[tab]
        click("Close")
        radiance_offer()

    click("＋ New game")
    click("Start practice")
    assert not opening.is_visible()
    click("Return to journey")
    page.evaluate("localStorage.setItem(saveKey, '{}')")
    page.reload()
    assert page.locator("#modalHeading").inner_text() == "Saved journey unavailable"
    click("Play without saving")
    state("localStorage.getItem(saveKey)==='{}' && recovery")
    click("＋ New game")
    page.emulate_media(reduced_motion="no-preference")
    click("Start journey")
    assert opening.is_visible()
    opening.wait_for(state="hidden")
    state("s.phase==='spread' && document.activeElement.matches('.stage h2')")
    page.keyboard.press("Tab")
    state("document.activeElement === document.querySelector('.picking .back:enabled')")
    check_opening_prompt()
    click("Reveal Celestial 1")
    assert not opening.is_visible()
    state("!recovery && Object.keys(localStorage).some(k=>k.includes('backup') && localStorage.getItem(k)==='{}')")
    # A reload reads the saved turn without writing it. A real roll makes
    # the first new save attempt, which can finish asynchronously under Web Locks.
    page.wait_for_function("document.getElementById('saved').textContent === 'Saved locally' && JSON.parse(localStorage.getItem(saveKey)).phase === 'before'")
    saved_turn = page.evaluate("localStorage.getItem(saveKey)")
    page.add_init_script("Storage.prototype.setItem = () => {throw new Error('disabled')}")
    page.reload()
    assert not opening.is_visible()
    state("s.phase === 'before' && !s.rolled")
    click("Roll dice")
    page.wait_for_function("document.getElementById('saved').textContent === 'Session only'")
    assert page.locator("#saved").inner_text() == "Session only"
    assert page.evaluate("s.rolled && localStorage.getItem(saveKey)") == saved_turn
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        exercise(browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce"))
        browser.close()
    print("Browser checks passed")
