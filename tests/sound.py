"""Check sound settings and actual Web Audio playback on the tutorial table."""
import os
import sys

from playwright.sync_api import expect, sync_playwright


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.add_init_script("""{
        window.starts = { music: 0, effects: 0 };
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            start.apply(this, args);
            starts[this.loop ? 'music' : 'effects']++;
        };
    }""")
    page.goto(url)
    music, effects = page.locator("#musicVolume"), page.locator("#effectsVolume")
    mute = page.locator("#muteSound")

    def settings():
        button = page.get_by_role("button", name="Sound settings", exact=True)
        panel = page.locator("#soundPanel")
        # Sample the first layout synchronously, before an async toggle event
        # could correct coordinates left behind by a previously hidden panel.
        bounds_js = """() => {
            const p = document.getElementById('soundPanel');
            const {left, right, top, bottom} = p.getBoundingClientRect();
            return {left, right, top, bottom, width: innerWidth, height: innerHeight,
                content: p.scrollWidth, available: p.clientWidth, page: document.documentElement.scrollWidth};
        }"""
        first = button.evaluate("button => { button.click(); return (" + bounds_js + ")(); }")
        expect(panel).to_be_visible()
        page.wait_for_function("document.querySelector('#soundPanel').style.left !== ''")
        for bounds in [first, page.evaluate(bounds_js)]:
            assert 0 <= bounds["left"] < bounds["right"] <= bounds["width"], bounds
            assert 0 <= bounds["top"] < bounds["bottom"] <= bounds["height"], bounds
            assert bounds["content"] <= bounds["available"] and bounds["page"] <= bounds["width"], bounds

    settings()
    for slider, level in [(music, 30), (effects, 70)]:
        slider.evaluate("""(input, value) => {
            input.value = value;
            for (const type of ['input', 'change']) input.dispatchEvent(new Event(type, {bubbles: true}));
        }""", level)
    mute.click()
    page.reload()
    settings()
    expect(music).to_have_value("30")
    expect(effects).to_have_value("70")
    expect(mute).to_have_attribute("aria-pressed", "true")
    mute.click()
    expect(mute).to_have_attribute("aria-pressed", "false")
    page.keyboard.press("Escape")

    page.locator("#learnHome").click()
    page.locator(".lessonTarget").filter(has_text="Begin").first.click()
    for name in ["Reveal Celestial 6", "Roll dice"]:
        before = page.evaluate("starts.effects")
        page.get_by_role("button", name=name, exact=True).click()
        page.wait_for_function("before => starts.effects > before", arg=before)
    page.wait_for_function("starts.music === 1")
    settings()
    expect(music).to_have_value("30")
    expect(effects).to_have_value("70")
    assert page.evaluate("starts.music") == 1
    mute.click()
    assert page.evaluate("""async () => {
        const before = starts.effects;
        await journeyAudio.play(['roll']);
        return before === starts.effects;
    }""")
    assert not errors, errors


def without_audio(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("window.AudioContext = window.webkitAudioContext = undefined")
    page.goto(url)
    page.locator("#learnHome").click()
    page.locator(".lessonTarget").filter(has_text="Begin").first.click()
    page.get_by_role("button", name="Reveal Celestial 6", exact=True).click()
    page.get_by_role("button", name="Roll dice", exact=True).click()
    page.wait_for_function("s.rolled")
    page.get_by_role("button", name="Sound settings", exact=True).click()
    expect(page.locator("#soundNotice")).to_be_visible()
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000/"
        for width, height in [(1440, 900), (390, 844)]:
            page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
            exercise(page, url)
            page.close()
        without_audio(browser.new_page(reduced_motion="reduce"), url)
        browser.close()
    print("Sound checks passed")
