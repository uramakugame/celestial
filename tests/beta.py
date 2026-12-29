"""Smoke-test the public lobby with an existing development tab and save."""
import os
import sys

from playwright.sync_api import expect, sync_playwright


def lobby_audio(page, url):
    """Check a fresh visit before any click or key could unlock audio."""
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("""{
        window.themes = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            start.apply(this, args);
            if (this.loop) themes.push(this);
        };
    }""")
    page.goto(url)
    expect(page.locator("#home")).to_be_visible()
    expect(page.locator("#soundtrack, #previewTrack, #soundLibrary, #effectPicker")).to_have_count(0)
    page.wait_for_function("""themes[0]?.context.state === 'running' &&
        themes[0].context.currentTime > 0""", timeout=15000)
    assert page.evaluate("""performance.getEntriesByType('resource')
        .some(entry => entry.name.endsWith('/journey.mp3'))""")

    page.get_by_role("button", name="Sound settings", exact=True).click()
    expect(page.locator("#soundPanel")).to_be_visible()
    expect(page.locator("#soundtrack, #previewTrack, #soundLibrary, #effectPicker")).to_have_count(0)
    for channel in ["master", "music", "effects"]:
        slider = page.locator(f"#{channel}Volume")
        expect(slider).to_be_visible()
        slider.press("End")
        expect(page.locator(f'output[for="{channel}Volume"]')).to_have_text("100%")
    mute = page.locator("#muteSound")
    for pressed in ["true", "false"]:
        mute.click()
        expect(mute).to_have_attribute("aria-pressed", pressed)
    assert page.evaluate("themes.length") == 1
    assert not errors, errors


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(url + "?preview=1")
    assert page.evaluate("!journeyPreview && !localPlayEnabled && typeof preset === 'undefined'")
    expect(page.locator('#playtest, script[src="practice.js"]')).to_have_count(0)
    assert page.request.get(url.rstrip("/") + "/practice.js").status == 404
    page.evaluate("""() => {
      localStorage.setItem(saveKey, "old save");
      sessionStorage.setItem(practiceKey, "old practice");
      sessionStorage.setItem(tabKey, JSON.stringify({local: true}));
    }""")
    page.reload()
    expect(page.locator("#home")).to_be_visible()
    expect(page.locator("#localPlay")).to_have_count(0)
    page.get_by_role("button", name="Tutorial", exact=True).click()
    expect(page.locator("#lessonStrip")).to_be_visible()
    page.get_by_role("button", name="Exit tutorial", exact=True).click()
    expect(page.locator("#home")).to_be_visible()
    page.locator("#displayName").fill("Luz")
    page.locator("#createRoom").click()
    page.locator("#startRoom").click()
    expect(page.locator(".seat.mine")).to_have_count(4)
    page.keyboard.press("Escape")
    expect(page.locator(".stage h2")).to_have_text("Choose a Celestial")
    expect(page.locator(".stage .sub")).to_have_text("Choose a star above the board. Guide all 5 Light locations and win the roll at the Summit.")
    expect(page.get_by_role("button", name="Set up players", exact=True)).to_have_count(0)
    page.locator(".spread .back").first.click()
    page.wait_for_function("s.phase === 'before'")
    page.reload()
    page.wait_for_function("online?.match && s.phase === 'before'")
    expect(page.locator("#playtest")).to_have_count(0)
    expect(page.get_by_role("button", name="Undo", exact=False)).to_have_count(0)
    expect(page.locator("#saved")).to_contain_text("Room")
    page.locator("#tableReact").click()
    expect(page.locator("#reactionMenu [data-react]")).to_have_count(6)
    page.keyboard.press("3")
    page.keyboard.press("s")
    page.keyboard.press("d")
    page.keyboard.press("f")
    expect(page.locator("#reactionLayer .reactionBubble")).to_contain_text("A little help?")
    expect(page.locator("#reactionMenu")).to_be_hidden()
    page.locator("#roomButton").click()
    page.locator("#leaveRoom").click()
    page.locator("#confirmLeave").click()
    expect(page.locator("#home")).to_be_visible()
    expect(page.locator("#localPlay")).to_have_count(0)
    assert page.evaluate("localStorage.getItem(saveKey)==='old save' && sessionStorage.getItem(practiceKey)==='old practice'")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH"),
            args=["--autoplay-policy=no-user-gesture-required"],
        )
        exercise(browser.new_page(reduced_motion="reduce"), sys.argv[1])
        lobby_audio(browser.new_page(), sys.argv[1])
        browser.close()
    print("Public beta checks passed")
