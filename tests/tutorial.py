"""Exercise the tutorial on the real board in both directions, online and offline."""
import os
import sys

from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(10000)
    page.add_init_script("""{
        window.musicLoops = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            start.apply(this, args);
            if (this.loop) musicLoops.push(this);
        };
    }""")
    page.goto(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000")

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()
        assert not errors, errors

    def check(expression):
        assert page.evaluate(expression), (expression, page.locator("#lessonCopy").inner_text(), errors)
        assert not errors, errors

    def step(name):
        target = page.locator(".lessonTarget").filter(has_text=name).first
        target.click()
        assert not errors, errors

    def travel(x):
        page.locator(f'.lessonTarget.tile[data-x="{x}"]').click()
        assert not errors, errors

    def start():
        page.locator("#learnGame").click()
        check("!CelestialWorld.isSkyward() && !tutorialFromHome")
        check("lesson.steps.length === 1 && s.p.length === 4 && s.p.every(p => p.x === 0)")
        check("boardNums().every(x => !!s.seen[x] === !isPath(x)) && !s.known[-1]")
        step("Begin")
        click("Reveal Celestial 6")
        check("active(Sky.Communion) && !document.querySelector('#opening').open")
        step("Roll dice")
        check("s.dice.join()==='2,5' && canGiveNow() && canUse(Guide.Seer)")
        step("Seer")
        check("s.dice.join()==='5,2' && !canUse(Guide.Seer)")
        assert page.locator(".tile.lessonTarget").count() == 2

    def first_pair(light):
        travel(1 if light else -1)
        step("Seer" if light else "Take the Guardian")
        check("s.seen[here()] && !s.seen[-here()] && !s.seen[2*here()] && !s.known[-2]")
        step("End turn")
        step("Roll dice")
        travel(-1 if light else 1)
        step("Take the Guardian" if light else "Architect")
        step("End turn")
        check("s.a===2 && !slot(-1) && slot(1)")
        check("s.seen[-1] && s.seen[1] && !s.seen[-2] && !s.seen[2] && !s.known[-2]")
        check("transfers().length===1 && transfers()[0][0]===3")
        step("Give Guide")
        click("Give the Wanderer to Luz")
        check("!hand().length && s.p[3].h.includes(Guide.Wanderer)")

    def rescue(light):
        step("Roll dice")
        check("s.phase==='after' && result()==='Dark' && here()===0 && routes().length===1")
        travel(-2)
        check("s.phase==='catch' && s.catchAt===-1 && s.to===-2")
        check("s.p[guardianOwner()].x===-1")
        step("Place Guardian")
        step("Leave here")
        check("s.slot[-1]===Guide.Guardian && !s.seen[-2] && canGiveNow() && !transfers().length")
        step("End turn")
        check("s.a===3 && hand().length===2 && canUse(Guide.Shepherd)")
        step("Roll dice")
        check("s.dice.join()==='2,3' && scores().join()==='3,3' && result()==='Balance' && !pickingSky()")
        check("canUse(Guide.Shepherd) && document.querySelector('.seat.active .gCard.use').disabled")
        step("Stay here")
        check("s.phase==='done' && here()===0 && s.revealed.length===1 && canUse(Guide.Shepherd)")
        if light:
            step("Shepherd")
            click("Give the Wanderer to Kai")
            check("lesson.retry && hand().includes(Guide.Wanderer) && canUse(Guide.Shepherd)")
        step("Shepherd")
        click("Give the Wanderer to " + ("Ari" if light else "Sol"))
        check("usedGuide(Guide.Shepherd) && s.p.find(p=>p.x===1).h.includes(Guide.Wanderer)")
        step("End turn")
        step("Roll dice")
        check("s.a===0 && pickingSky() && s.dice.join()==='3,3'")
        if light:
            check("path()===Path.ShrineOfVows && diceActions().length===0")
        click("Reveal Celestial 7")
        check("active(Sky.Radiance) && active(Sky.Communion)")

    def finish():
        step("Skip to Light III")
        check("here()===3 && !s.test && [1,2,3,4].every(slot)")
        step("Roll dice")
        check("scores().join()==='5,2' && routes().find(r=>r.x===5).effects.join()==='Radiance'")
        travel(5)
        step("Shepherd")
        check("here()===5 && !s.test && [1,2,3,4,5].every(slot)")
        step("End turn")
        check("here()===5 && s.test && s.phase==='before' && s.turn===33")
        step("Roll dice")
        check("scores().join()==='5,3' && !hand().length")
        step("Confirm Light")
        check("s.phase==='end' && s.end==='Enlightenment'")

    # Both the development lobby and the exported file teach Skyward from
    # the title, even when the chosen view for local journeys is Table.
    assert page.evaluate("localStorage.getItem(saveKey) === null")
    page.locator("#learnHome").click()
    page.locator("#vista").wait_for()
    check("CelestialWorld.isSkyward() && tutorialFromHome && lesson.steps.length === 1")
    step("Begin")
    click("Reveal Celestial 6")
    check("active(Sky.Communion) && !document.querySelector('#opening').open")
    page.locator("#rollDice.lessonTarget").click()
    check("s.dice.join()==='2,5' && canUse(Guide.Seer)")
    page.wait_for_function("musicLoops.length > 0")
    page.locator("#returnGame").click()
    page.locator("#home").wait_for()
    assert page.evaluate("!lesson && !CelestialWorld.isSkyward() && musicLoops.length === 1")
    assert page.locator("#lessonStrip").count() == 0
    assert page.evaluate("localStorage.getItem(saveKey) === null")

    # The hosted build puts local play on the entry form. The exported file
    # offers it directly on the title. Run both full routes on the Table.
    if page.locator("#openLobby").is_visible():
        page.locator("#openLobby").click()
    page.locator("#localPlay").click()
    page.locator("#table").wait_for()
    snapshot = "[JSON.stringify(s),JSON.stringify(historyStack),localStorage.getItem(saveKey)]"
    untouched = page.evaluate(snapshot)
    start()
    click("Previous tutorial step")
    check("s.dice.join()==='2,5' && canUse(Guide.Seer)")
    step("Seer")
    first_pair(True)
    rescue(True)
    finish()
    click("Replay")
    check("lesson.steps.length===1 && !s.revealed.length")
    page.locator("#returnJourney").click()
    page.locator("#learnGame").wait_for()
    # The climb, Summit, Enlightenment, replay and exit should all leave
    # the lobby's original loop uninterrupted.
    assert page.evaluate("musicLoops.length === 1")
    assert page.locator("#lessonStrip").count() == 0
    assert page.evaluate(snapshot) == untouched

    # Re-enter from an in-progress local game. The board, previous moves
    # and saved game must all survive learning and finishing a second time.
    if page.locator("#opening").is_visible():
        page.keyboard.press("Escape")
    click("Reveal Celestial 1")
    if page.locator("#opening").is_visible():
        page.keyboard.press("Escape")
    initial = page.evaluate(snapshot)
    page.set_viewport_size({"width": 390, "height": 844})
    start()
    check("document.documentElement.scrollWidth<=innerWidth")
    first_pair(False)
    rescue(False)
    finish()
    step("Finish tutorial")
    assert page.evaluate("!lesson && !document.querySelector('#lessonStrip')")
    assert page.evaluate(snapshot) == initial

    # An interlude in the tutorial must also leave practice and its undo stack alone.
    click("Playtest")
    click("Meet on Light I")
    practice = "[JSON.stringify(s),JSON.stringify(historyStack),sessionStorage.getItem(practiceKey)]"
    before = page.evaluate(practice)
    click("Tutorial")
    step("Begin")
    click("Exit tutorial")
    assert page.evaluate(practice) == before
    click("Return to journey")
    assert page.evaluate(snapshot) == initial
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        exercise(browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce"))
        browser.close()
    print("Tutorial checks passed")
