"""Optional Playwright check against a running instance or the exported file."""
import os
import sys

from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    page.goto(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000")
    page.locator(".stage").wait_for()
    assert page.locator(".seat").count() == 4

    def click(text):
        page.get_by_role("button", name=text, exact=True).click()
        assert not errors, errors

    def preset(text):
        click("Playtest")
        click(text)

    def state(expression):
        assert page.evaluate(expression), (expression, page.locator(".stage").inner_text())

    def turn_layout():
        return page.evaluate("""() => {
            const panel = document.querySelector('.stage').getBoundingClientRect()
            const top = selector => document.querySelector(selector).getBoundingClientRect().top
            return [panel.top, panel.height, top('.dice'), top('footer')]
        }""")

    initial_layout = turn_layout()
    click("Reveal Celestial 5")
    state("s.revealed.length===1 && s.revealed[0]===s.spread[4] && s.phase==='before'")
    hand = page.evaluate("s.p.map(p=>p.h[0])")
    click("Share Guides")
    give = page.locator("dialog .choice")
    assert give.count() == 3
    assert all(label.startswith("Give ") for label in give.all_text_contents())
    assert page.locator("dialog details").count() == 0
    for index in range(3):
        assert give.nth(index).inner_text().endswith(" to Player " + str(index+2))
    give.first.click()
    assert page.evaluate("s.p[1].h") == [hand[1], hand[0]]
    state("!hand().length && !transfers().length")
    assert page.get_by_role("button", name="Share Guides").count() == 0
    click("↶ Undo")
    assert page.evaluate("s.p.map(p=>p.h[0])") == hand
    click("Cards")
    for tab, count in [("Guides", 9), ("Dark Paths", 8), ("Light Paths", 8), ("Celestials", 12)]:
        page.get_by_role("tab", name=tab).click()
        assert page.locator("tbody tr").count() == count
    click("Close")
    assert turn_layout() == initial_layout
    preset("Meet on Light I")
    state("s.phase === 'after' && !transfers().length")
    click("→ Light I")
    state("s.phase === 'done' && here() === s.p[1].x")
    click("Share Guides")
    assert give.all_text_contents() == ["Give Shepherd to Player 2"]
    assert page.locator("dialog details").count() == 0
    click("Give Shepherd to Player 2")
    state("s.a === 0 && s.phase === 'done' && !hand().length && s.p[1].h.join() === '0,4'")
    click("↶ Undo")
    state("hand().join() === '4' && s.p[1].h.join() === '0' && s.slot[1] === 2")
    click("End turn · Next up: Player 2 →")
    state("s.a === 1 && s.phase === 'before' && hand().join() === '0'")
    click("Share Guides")
    assert give.all_text_contents() == ["Give Seer to Player 1"]
    click("Give Seer to Player 1")
    state("!hand().length && s.p[0].h.join() === '4,0' && s.slot[1] === 2")
    preset("Stack up to four steps")
    click("Use Shepherd")
    gifts = page.locator("dialog .choice").all_text_contents()
    assert gifts and all(label.startswith("Give Wanderer to ") for label in gifts)
    click("Give Wanderer to Player 2")
    state("hand().join() === '4' && s.p[1].h.includes(7) && usedGuide(4)")
    click("↶ Undo")
    assert turn_layout() == initial_layout
    state("document.documentElement.scrollHeight === innerHeight")
    click("→ Light II · 4 steps · Wanderer")
    click("Shepherd")
    click("Replace Shepherd")
    click("Leave Wanderer · Take Shepherd")
    state("s.slot[2] === 7 && hand().includes(4)")
    click("↶ Undo")
    state("s.slot[2] === 4 && hand().includes(7)")
    # Fix the replacement die, independent of SVG stars and deck randomness.
    page.evaluate("die = () => 1")
    preset("Light and Dark rerolls")
    state("s.dice.join() === '1,5'")
    page.locator(".sky").click()
    page.locator("dialog button.primary").click()
    state("s.rollNotes[0].includes('same face')")
    state("!diceActions().some(a => a.source === 'Providence')")
    click("Change Dark die, showing 5")
    page.locator("dialog").get_by_role("button", name="Echo Cave · reroll Dark").click()
    state("result() === 'Quiet' && canUse(2)")
    click("Use Weaver")
    click("Reroll Light · 1")
    state("s.used === 2 && !diceActions().length")
    click("↶ Undo")
    state("canUse(2) && s.rerolled.length === 2")
    page.reload()
    state("canUse(2) && s.rerolled.length === 2")
    page.evaluate("die = () => 2")
    preset("Oppression · Light 6")
    state("s.dice[0] === 2 && s.rollNotes.length === 1")
    click("Playtest")
    page.select_option("#ld", "6")
    click("Replace dice")
    state("s.dice[0] === 2 && s.rollNotes[0].includes('Oppression')")
    preset("The Narrow Gate + Oppression")
    state("s.dice.join() === '2,4' && result() === 'Dark'")
    assert page.locator(".roll-note").all_text_contents() == [
        "The Narrow Gate · Light 6 → 6 (same face)",
        "Oppression · Light 6 → 2",
    ]
    click("Playtest")
    page.select_option("#ld", "6")
    click("Replace dice")
    state("s.rollNotes.length === 1 && s.rollNotes[0].includes('The Narrow Gate')")
    assert "No automatic reroll needed" in page.locator(".sky").inner_text()
    preset("The Rampart + Reversal")
    state("s.dice.join() === '6,2' && result() === 'Dark' && routes().length > 0")
    click("Stay · The Rampart")
    state("s.phase === 'done' && here() === -1")
    click("↶ Undo")
    click("Use Alchemist")
    assert page.locator("dialog .choice").all_text_contents() == ["Flip Light · 6 → 1"]
    click("Flip Light · 6 → 1")
    assert page.get_by_role("button", name="Stay · The Rampart").count() == 0
    click("↶ Undo")
    click("Playtest")
    page.select_option("#ld", "3")
    page.select_option("#dd", "3")
    click("Replace dice")
    assert page.get_by_role("button", name="Use Alchemist").count() == 0
    assert page.locator("button.die").count() == 0
    page.locator(".seat.i0 .gCard").click()
    assert "The dice match" in page.locator("dialog").inner_text()
    click("Close")
    click("Playtest")
    page.select_option("#ld", "2")
    page.select_option("#dd", "5")
    click("Replace dice")
    click("Change Dark die, showing 5")
    assert page.locator("dialog .choice").all_text_contents() == ["Flip Dark · 5 → 2"]
    click("Flip Dark · 5 → 2")
    state("usedGuide(1) && !canUse(1) && s.dice.join() === '2,2' && result() === 'Celestial'")
    preset("Sunless Court · blocked sky")
    assert "Sunless Court blocks Providence" in page.locator(".sky").inner_text()
    state("!diceActions().some(a => a.source === 'Providence')")
    preset("The Crossroads · Lost")
    page.locator(".tile.here").click()
    page.locator("dialog button.primary").click()
    state("s.dice.join() === '2,2' && s.rerolled.includes('The Crossroads')")
    preset("Guided tie")
    click("Choose Celestial")
    page.locator(".spread .back").first.click()
    state("s.revealed.length===2 && s.phase==='done'")
    page.reload()
    state("s.revealed.length===2")
    preset("Stacked skies")
    state("canUse(6) && !active(11) && s.revealed.length===5")
    click("Use Hermit")
    state("s.hermit && !active(10) && s.slot[1]===6")
    preset("Guardian · rescue")
    click("Fall to Dark III")
    click("Place Guardian")
    state("s.slot[-1]===3 && here()===-1")
    preset("Martyr · rescue")
    click("→ Light I")
    page.locator(".seat.i1 .gCard.use").click()
    page.locator("dialog").get_by_role("button", name="Player 2 offers Martyr").click()
    state("s.slot[1] === 5")
    preset("Stack up to four steps")
    click("→ Light II · 4 steps · Wanderer")
    click("Shepherd")
    state("s.slot[2] === 4 && s.used === 7")
    # Switching from a short turn to the tallest movement list must keep the board still.
    for width, height in [(2560, 1440), (1280, 720)]:
        page.set_viewport_size({"width": width, "height": height})
        short_turn = turn_layout()
        page.evaluate("preset(10)")
        assert turn_layout() == short_turn
        state("document.documentElement.scrollHeight === innerHeight && scrollY === 0")
        page.evaluate("preset(12)")
        assert turn_layout() == short_turn
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        exercise(browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce"))
        browser.close()
    print("Browser checks passed")
