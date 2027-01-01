"""Exercise the tutorial on the real board with both opening routes and both gifts, online and offline."""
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

    def collection(guides, dark, light, skies):
        # The collection follows the current lesson, including Back and Replay.
        page.wait_for_function("!travelPending()")
        check(f"[0,1,2,3].map(i=>collectionTable(i).split('scope=\"row\"').length-1).join()==='{guides},{dark},{light},{skies}'")
        check("!collectionTable(0).includes(gname(Guide.Guardian)) && !collectionTable(0).includes(gname(Guide.Martyr))")
        check("!collectionTable(1).includes(pathName(at(-4))) && !collectionTable(2).includes(pathName(at(2)))")

    def start():
        page.locator("#learnGame").click()
        check("!CelestialWorld.isSkyward() && !tutorialFromHome")
        check("lesson.steps.length === 1 && s.journey === '5/5' && s.p.length === 4 && s.p.every(p => p.x === 0)")
        check("s.p.map(p=>p.h.join()).join()===[Guide.Seer,Guide.Architect,Guide.Shepherd,Guide.Fool].join()")
        check("[-1,-2,-3,-4,-5].map(x=>s.slot[x]).join()===[Guide.Wanderer,Guide.Weaver,Guide.Alchemist,Guide.Martyr,Guide.Guardian].join()")
        check("boardNums().every(x => !!s.seen[x] === !isPath(x)) && !s.known[-1]")
        collection(4, 0, 0, 0)
        step("Begin")
        click("Reveal Celestial 6")
        check("active(Sky.Communion) && !document.querySelector('#opening').open")
        collection(4, 0, 0, 1)
        step("Roll dice")
        check("s.dice.join()==='2,5' && canGiveNow() && canUse(Guide.Seer)")
        step("Seer")
        check("s.dice.join()==='6,2' && !canUse(Guide.Seer)")
        check("routes().some(r=>r.x===-2 && r.steps===2 && !r.w && !r.block)")
        check("routes().some(r=>r.x===1 && r.steps===1 && !r.block)")
        check("[-2,1].every(x=>document.querySelector(`.tile.lessonTarget[data-x='${x}']:enabled`))")

    def first_pair(dark_first):
        for i, dark in enumerate((dark_first, not dark_first)):
            if i:
                step("Roll dice")
                expected = "6,2" if dark else "4,2"
                check(f"s.a===1 && s.dice.join()==='{expected}'")
            if dark:
                travel(-2)
                check("here()===-2 && at(here())===Path.SunrisePass && s.known[-2] && !s.seen[-1]")
                collection(5, 1, i, 1)
                check("collectionTable(0).includes(gname(Guide.Weaver)) && !collectionTable(0).includes(gname(Guide.Wanderer))")
                click("Previous tutorial step")
                check("here()===0 && !s.known[-2] && !s.seen[-2]")
                collection(4, 0, i, 1)
                travel(-2)
                step("Take the Weaver")
                check("hand().includes(Guide.Weaver) && !slot(-2)")
            else:
                offered = "Architect" if i else "Seer"
                travel(1)
                check(f"s.phase==='offer' && hand().length===1 && hand()[0]===Guide.{offered} && !s.seen[1]")
                collection(4+i, i, 0, 1)
                step("The " + offered)
                check(f"here()===1 && s.slot[1]===Guide.{offered} && !hand().length && !s.seen[2]")
                check("collectionTable(2).includes(pathName(at(1)))")
                collection(4+i, i, 1, 1)
            step("End turn")
        collection(5, 1, 1, 1)

    def prepare_catch():
        step("Roll dice")
        check("s.a===2 && s.dice.join()==='4,2'")
        travel(-1)
        check("here()===-1 && at(here())===Path.HallowedGrove && s.known[-1]")
        collection(6, 2, 1, 1)
        step("Take the Wanderer")
        check("hand().includes(Guide.Wanderer) && !slot(-1)")
        step("End turn")
        step("Roll dice")
        check("s.a===3 && hand().includes(Guide.Fool) && pickingSky() && s.dice.join()==='3,3'")
        check("!collectionTable(3).includes(skyname(Sky.Radiance))")
        click("Reveal Celestial 7")
        check("s.revealed.includes(Sky.Radiance) && s.revealed.includes(Sky.Communion)")
        collection(6, 2, 1, 2)
        step("End turn")

    def second_pair(dark_first):
        # The same two outcomes play in opposite orders after the opening choice.
        for i, dark in enumerate((dark_first, not dark_first)):
            check(f"s.a==={i}")
            # Only the traveler climbing from Dark II spends Radiance.
            # The hard fall can happen before or after that climb.
            if i == 0 or dark:
                check("active(Sky.Radiance)")
            else:
                check("!s.revealed.includes(Sky.Radiance)")
            step("Roll dice")
            if dark:
                check("here()===-2 && s.dice.join()==='4,2' && hand().includes(Guide.Weaver)")
                check("routes().some(r=>r.x===1 && r.steps===3 && !r.w && !r.block && r.effects.includes(pathName(Path.SunrisePass)) && r.effects.includes(skyname(Sky.Radiance)))")
                travel(1)
                check("s.phase==='done' && here()===1 && hand().length===2 && slot(1)")
                check("!s.revealed.includes(Sky.Radiance) && s.pastSkies.includes(Sky.Radiance)")
            else:
                check("here()===1 && hand().length===0 && s.dice.join()==='2,6' && hardFall()")
                check("routes()[0].steps===2 && routes()[0].x===-1 && routes()[0].catchAt===null")
                travel(-1)
                check("s.phase==='done' && here()===-1 && s.caughtBy===2 && s.landingFall==='Hard Fall'")
                check("s.p[s.caughtBy].h.includes(Guide.Wanderer) && !slot(-1) && !s.seen[-3]")
            step("End turn")

    def give_and_fall(recipient):
        step("Roll dice")
        check("s.a===2 && here()===-1 && s.dice.join()==='4,5' && scores().join()==='5,5' && result()==='Balance'")
        check("canUse(Guide.Shepherd) && !document.querySelector('.seat.active .gCard.use').disabled")
        step("Shepherd")
        click("Give the Wanderer to " + recipient)
        check(f"usedGuide(Guide.Shepherd) && s.p.find(p=>p.name==='{recipient}').h.includes(Guide.Wanderer)")
        check("result()==='Dark' && !hardFall() && routes()[0].steps===1 && routes()[0].x===-3")
        check("s.p.filter(p=>p.x===-1).length===2 && !s.p.some(p=>p.x===-2) && !slot(-2) && !s.seen[-3]")
        collection(6, 2, 1, 2)
        check("!collectionTable(0).includes(gname(Guide.Alchemist)) && !collectionTable(1).includes(pathName(at(-3)))")
        travel(-3)
        check("s.phase==='discover' && here()===-3 && s.caughtBy==null && s.landingFall==='Fall'")
        check("s.seen[-3] && s.known[-3] && s.slot[-3]===Guide.Alchemist")
        collection(7, 3, 1, 2)
        check("collectionTable(0).includes(gname(Guide.Alchemist)) && collectionTable(1).includes(pathName(at(-3)))")

    def finish():
        check("lesson.steps.length===28 && lesson.steps.length===lessonPlan.length && lesson.current.next==='Finish tutorial'")
        check("lesson.current.text.includes('The rest of the climb is yours.')")
        check("!thresholdReached(lightLimit()) && !thresholdReached(-darkLimit())")
        check("document.querySelector('#lessonProgress').textContent.includes('4 / 4')")
        collection(7, 3, 1, 2)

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

    # Both builds now offer local play and the tutorial after Begin journey.
    page.locator("#openLobby").click()
    page.locator("#learnEntry").click()
    check("tutorialFromHome && lesson.steps.length === 1")
    page.locator("#returnGame").click()
    page.locator("#entry").wait_for()
    assert page.evaluate("!lesson && localStorage.getItem(saveKey) === null")
    page.locator("#localPlay").click()
    page.locator("#table").wait_for()
    def saved_turn():
        # The visible board updates before Web Locks finish saving. Compare
        # complete turns, including the exact persisted revision, on both sides.
        page.wait_for_function("""() => {
            const saved = JSON.parse(localStorage.getItem(saveKey));
            return localSave.status === 'Saved locally' && saved &&
                saved.saveRevision === localSave.revision && saved.phase === s.phase;
        }""")
        return page.evaluate("[JSON.stringify(s),JSON.stringify(historyStack),localStorage.getItem(saveKey)]")

    untouched = saved_turn()
    start()
    click("Previous tutorial step")
    check("s.dice.join()==='2,5' && canUse(Guide.Seer)")
    step("Seer")
    first_pair(dark_first=True)
    prepare_catch()
    second_pair(dark_first=True)
    give_and_fall("Ember")
    finish()
    click("Replay")
    check("lesson.steps.length===1 && !s.revealed.length")
    collection(4, 0, 0, 0)
    page.locator("#returnJourney").click()
    page.locator("#learnGame").wait_for()
    # The final landing, replay and exit should all leave
    # the lobby's original loop uninterrupted.
    assert page.evaluate("musicLoops.length === 1")
    assert page.locator("#lessonStrip").count() == 0
    assert saved_turn() == untouched

    # Re-enter from an in-progress local game. The board, previous moves
    # and saved game must all survive learning and finishing a second time.
    if page.locator("#opening").is_visible():
        page.keyboard.press("Escape")
    click("Reveal Celestial 1")
    if page.locator("#opening").is_visible():
        page.keyboard.press("Escape")
    initial = saved_turn()
    page.set_viewport_size({"width": 390, "height": 844})
    start()
    check("document.documentElement.scrollWidth<=innerWidth")
    first_pair(dark_first=False)
    prepare_catch()
    second_pair(dark_first=False)
    give_and_fall("Jade")
    finish()
    step("Finish tutorial")
    assert page.evaluate("!lesson && !document.querySelector('#lessonStrip')")
    assert saved_turn() == initial

    # An interlude in the tutorial must also leave practice and its undo stack alone.
    click("Playtest")
    page.select_option("#practiceTopic", label="Movement")
    click("Meet on Light I")
    practice = "[JSON.stringify(s),JSON.stringify(historyStack),sessionStorage.getItem(practiceKey)]"
    before = page.evaluate(practice)
    click("Tutorial")
    step("Begin")
    click("Exit tutorial")
    assert page.evaluate(practice) == before
    click("Return to journey")
    assert saved_turn() == initial
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        exercise(browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce"))
        browser.close()
    print("Tutorial checks passed")
