"""Check a public Skyward journey with old development preferences and saves."""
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
      localStorage.setItem("celestial-3d-view", "false");
      sessionStorage.setItem(practiceKey, "old practice");
      sessionStorage.setItem(tabKey, JSON.stringify({local: true}));
    }""")
    page.reload()
    expect(page.locator("#home")).to_be_visible()
    expect(page.locator("#localPlay")).to_have_count(0)
    page.get_by_role("button", name="Tutorial", exact=True).click()
    expect(page.locator("#lessonStrip")).to_be_visible()
    expect(page.locator("body.is-world #vista")).to_be_visible()
    page.get_by_role("button", name="Exit tutorial", exact=True).click()
    expect(page.locator("#home")).to_be_visible()
    page.locator("#openLobby").click()
    expect(page.locator("#browseRooms")).to_be_visible()
    page.locator("#displayName").fill("Luz")
    page.locator("#createRoom").click()
    expect(page.locator("#lobbyLooks")).to_be_visible()
    expect(page.locator("#roomHeading")).to_have_text("Luz’s Room")
    page.locator("#editRoomName").click()
    page.locator("#roomName").fill("Among the Stars")
    page.locator("#roomName").press("Enter")
    expect(page.locator("#roomHeading")).to_have_text("Among the Stars")
    private = page.locator('[data-visibility="private"]')
    public = page.locator('[data-visibility="public"]')
    expect(private).to_have_attribute("aria-pressed", "true")
    public.click()
    expect(public).to_have_attribute("aria-pressed", "true")
    code = page.locator("#inviteCode").inner_text()
    directory = url.rstrip("/") + "/api/browse"
    assert page.request.post(directory, data={}).json()["rooms"] == [
        {"code": code, "roomName": "Among the Stars", "journey": "5/5", "count": 1}
    ]
    private.click()
    expect(private).to_have_attribute("aria-pressed", "true")
    assert page.request.post(directory, data={}).json() == {"rooms": []}
    expect(page.locator("#lobby [data-dress]")).to_have_count(4)
    expect(page.locator(".viewPicker, [data-view]")).to_have_count(0)
    page.locator("#startRoom").click()
    page.locator("#opening").click()
    expect(page.locator("body.is-world #vista")).to_be_visible()
    expect(page.locator("#changeView")).to_be_hidden()
    expect(page.locator("#companions .travelerLine")).to_have_count(4)
    expect(page.locator(".starPrompt h2")).to_have_text("Choose a Celestial")
    expect(page.locator(".starPrompt .sub")).to_have_text("Touch a star in the sky to begin.")
    expect(page.get_by_role("button", name="Set up players", exact=True)).to_have_count(0)
    expect(page.locator(".spread .back:enabled")).to_have_count(12)
    page.locator(".spread .back").first.click()
    page.wait_for_function("online?.match?.game.phase === 'before'")
    page.reload()
    page.wait_for_function("online?.match && s.phase === 'before'")
    expect(page.locator("body.is-world #rollDice")).to_be_visible()
    expect(page.locator("#changeView")).to_be_hidden()
    expect(page.locator("#playtest, #undoFlight, #soundLibrary, #effectPicker, #soundtrack")).to_have_count(0)
    expect(page.get_by_role("button", name="Undo", exact=False)).to_have_count(0)
    page.locator("#hud-react").click()
    expect(page.locator("#reactionMenu [data-react]")).to_have_count(6)
    page.keyboard.press("3")
    page.keyboard.press("s")
    page.keyboard.press("d")
    page.keyboard.press("f")
    expect(page.locator("#reactionLayer .reactionBubble")).to_contain_text("A little help?")
    expect(page.locator("#reactionMenu")).to_be_hidden()
    page.locator("#hud-menu").click()
    expect(page.locator("#modal .menuLine")).to_contain_text("Room")
    expect(page.locator("#modal .wayChoices button")).to_have_text([
        "Room", "How to play", "Path atlas", "Celestials", "Card collection", "Keyboard shortcuts",
    ])
    page.get_by_role("button", name="Room", exact=True).click()
    expect(page.locator(".viewPicker, [data-view]")).to_have_count(0)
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
