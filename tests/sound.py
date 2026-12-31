"""Check sound settings, Web Audio playback and board-driven music."""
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

    def volume(slider, level):
        slider.evaluate("""(input, value) => {
            input.value = value;
            for (const type of ['input', 'change']) input.dispatchEvent(new Event(type, {bubbles: true}));
        }""", level)

    settings()
    volume(music, 30)
    volume(effects, 70)
    mute.click()
    page.reload()
    page.keyboard.press("Tab")
    settings()
    expect(music).to_have_value("30")
    expect(effects).to_have_value("70")
    expect(mute).to_have_attribute("aria-pressed", "true")
    preview = page.locator("#previewToggle")
    development = not url.startswith("file:")
    if development:
        expect(preview).to_be_disabled()
    else:
        expect(page.locator("#soundtrack, #previewTrack")).to_have_count(0)
    assert page.evaluate("starts") == {"music": 0, "effects": 0}
    mute.click()
    expect(mute).to_have_attribute("aria-pressed", "false")
    page.wait_for_function("starts.music === 1")
    music.press("Home")
    if development:
        expect(preview).to_be_disabled()
    volume(music, 30)
    if development:
        expect(preview).to_be_enabled()
    page.keyboard.press("Escape")

    page.locator("#learnHome").click()
    page.locator(".lessonTarget").filter(has_text="Begin").first.click()
    for control in [page.get_by_role("button", name="Reveal Celestial 6", exact=True), page.locator("#rollDice")]:
        before = page.evaluate("starts.effects")
        control.click()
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


def adaptive_music(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.add_init_script(r"""{
        window.score = { starts: [], previews: [], playing: new Set() };
        // Track the MP3 that actually starts, including embedded files. A
        // requested track can be superseded while an earlier one decodes.
        const names = new WeakMap();
        const read = Response.prototype.arrayBuffer;
        Response.prototype.arrayBuffer = async function (...args) {
            const bytes = await read.apply(this, args);
            if (this.url.startsWith("data:audio/")) {
                const data = this.url.slice(this.url.indexOf(",") + 1);
                const file = [...document.querySelectorAll('script[id^="embedded-"]')]
                    .find(tag => tag.textContent === data);
                if (file) names.set(bytes, file.id.slice("embedded-".length));
            } else names.set(bytes, this.url.split('/').pop().replace(/\.mp3$/, ''));
            return bytes;
        };
        const decode = BaseAudioContext.prototype.decodeAudioData;
        BaseAudioContext.prototype.decodeAudioData = async function (bytes, ...args) {
            const buffer = await decode.call(this, bytes, ...args);
            names.set(buffer, names.get(bytes));
            return buffer;
        };
        // Follow each loop through its crossfade gain to the music fader.
        const outputs = new WeakMap();
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (output, ...args) {
            outputs.set(this, output);
            return connect.call(this, output, ...args);
        };
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            start.apply(this, args);
            const track = names.get(this.buffer);
            if (track === 'effects') return;
            if (this.loop) {
                score.starts.push(track);
                // The first bell is 5.51 seconds into Origin. Allow a late
                // decoder to skip ahead by measuring when the note will play.
                const delay = Math.max(0, (args[0] ?? 0) - this.context.currentTime);
                score.bell = performance.now() + 1000 * (delay + 5.51 - (args[1] ?? 0));
                score.level = outputs.get(outputs.get(this)).gain;
            } else {
                const overlap = [...score.playing].some(node => !node.loop);
                score.previews.push({track, offset: args[1] || 0, overlap});
            }
            score.playing.add(this);
            this.addEventListener('ended', () => score.playing.delete(this));
        };
    }""")
    page.goto(url)
    expected = []

    def check(track):
        expected.append(track)
        page.wait_for_function("count => score.starts.length >= count", arg=len(expected))
        assert page.evaluate("score.starts") == expected

    def check_level(quiet):
        target = float(page.locator("#musicVolume").input_value()) / 100
        if quiet:
            target *= .6
        page.wait_for_function("target => Math.abs(score.level.value - target) < .01", arg=target)
        assert page.evaluate("score.starts") == expected
        return target

    def opening(skip=None):
        quote = page.locator("#opening")
        expect(quote).to_be_visible()
        check("journey")
        assert page.evaluate("document.getElementById('opening').open")
        if skip == "click":
            quote.click()
        elif skip == "escape":
            page.keyboard.press("Escape")
        else:
            page.evaluate("""() => {
                const message = document.getElementById('opening');
                const board = document.querySelector('main');
                function sample() {
                    if (Number(getComputedStyle(board).opacity) === 1 &&
                        !message.getClientRects().length) {
                        score.reveal = performance.now();
                    } else requestAnimationFrame(sample);
                }
                requestAnimationFrame(sample);
                const volume = document.getElementById('musicVolume');
                volume.stepUp();
                volume.dispatchEvent(new Event('input'));
                volume.stepDown();
                volume.dispatchEvent(new Event('input'));
                document.getElementById('muteSound').click();
                document.getElementById('muteSound').click();
            }""")
        expect(quote).to_be_hidden(timeout=8000)
        if not skip:
            page.wait_for_function("score.reveal")
            elapsed, drift = page.evaluate("[score.reveal - score.begin, score.reveal - score.bell]")
            assert abs(elapsed - 5000) < 300 and abs(drift) < 300, (elapsed, drift)
        # Dismissal, changes to sound settings and a subsequent repaint
        # should leave the same opening loop playing.
        page.evaluate("render(); render()")
        check_level(quiet=False)
        page.wait_for_function("score.playing.size === 1 && [...score.playing][0].loop")
        assert page.evaluate("score.starts") == expected

    # The lobby and the whole tutorial share a single, quieter Origin loop.
    check("journey")
    check_level(quiet=True)
    page.locator("#learnHome").click()
    page.wait_for_function("lesson?.steps.length === 1")
    page.locator(".lessonTarget").filter(has_text="Begin").first.click()
    check_level(quiet=True)
    page.locator("#returnGame").click()
    expect(page.locator("#home")).to_be_visible()
    check_level(quiet=True)
    hosted = not url.startswith("file:")
    if hosted:
        page.locator("#openLobby").click()
        page.locator("#displayName").focus()
        page.keyboard.type("Ada")
        page.locator("#createRoom").click()
        expect(page.locator("#startRoom")).to_be_visible()
        check_level(quiet=True)
        # Hold the host's request so neither music nor the visual opening
        # can depend on how quickly the server starts the game.
        page.evaluate("""() => {
            const send = requestRoom;
            requestRoom = async (...args) => {
                if (args[0] === 'start') await new Promise(resolve => score.sendStart = resolve);
                return send(...args);
            };
            document.getElementById('startRoom').addEventListener('click', () => {
                score.begin = performance.now();
            }, { capture: true });
        }""")
        page.locator("#startRoom").click()
        expect(page.locator("#opening")).to_be_visible(timeout=2000)
        page.wait_for_function("score.sendStart && score.starts.length === 2", timeout=2000)
        assert abs(page.evaluate("score.bell - score.begin") - 5000) < 250
        page.evaluate("score.sendStart()")
        expect(page.locator(".seat.mine")).to_have_count(4)
        opening("click")
        page.locator("#roomButton").click()
        page.locator("#leaveRoom").click()
        page.locator("#confirmLeave").click()
    # Both the hosted and exported builds put local play behind Begin journey.
    page.locator("#openLobby").click()
    check_level(quiet=True)
    page.emulate_media(reduced_motion="no-preference")
    page.locator("#localPlay").click()
    expect(page.locator(".stage")).to_be_visible()
    check_level(quiet=True)
    reveal = page.locator(".spread .back:enabled").first
    reveal.evaluate("el => el.addEventListener('click', () => score.begin = performance.now(), true)")
    reveal.click()
    opening()
    if not hosted:
        # The exported build has no room lobby. Start another local journey
        # to exercise keyboard dismissal too.
        page.locator("#setup").click()
        page.get_by_role("button", name="Start journey", exact=True).click()
        opening("escape")
    page.emulate_media(reduced_motion="reduce")
    # Lead with two companions while the active traveler stays at Origin.
    page.evaluate("""() => {
        for (let i = 1; i <= 5; i++) {
            s.slot[i] = s.slot[-i];
            delete s.slot[-i];
        }
        resetSpread();
        begin();
    }""")
    for light, dark, track in [(3, 0, "light"), (3, -3, "balance"), (0, -3, "dark"),
                               (5, -3, "tension"), (5, -5, "thresholds"), (3, -5, "undertone"),
                               (0, -5, "precipice"), (5, 0, "summit")]:
        page.evaluate("""([light, dark]) => {
            arrive(s.p[1], light);
            arrive(s.p[2], dark);
            render();
            render();
        }""", [light, dark])
        check(track)

    if hosted:
        preview_music(page, check)
        # Resume the original Summit layout after simulating a remote move.
        page.evaluate("arrive(s.p[2], 0); render()")
        check("summit")
    for side, track in [("Light", "enlightenment"), ("Dark", "abyss")]:
        page.evaluate("""light => {
            delete s.end;
            s.a = light ? 1 : 2;
            if (!light) arrive(s.p[1], 0);
            arrive(me(), light ? 5 : -5);
            begin();
            roll(light ? [6, 1] : [1, 6]);
            render();
        }""", side == "Light")
        if side == "Dark":
            check("precipice")
        page.get_by_role("button", name="Confirm " + side, exact=True).click()
        check(track)
        page.wait_for_function("score.playing.size === 1")
        assert page.evaluate("s.phase === 'end' && document.getElementById('soundNotice').hidden")

    page.locator("#goHome").click()
    check("journey")
    page.wait_for_function("score.playing.size === 1")
    check_level(quiet=True)
    assert not errors, errors


def preview_music(page, check_live):
    toggle = page.locator("#previewToggle")
    track = page.locator("#previewTrack")
    seek = page.locator("#previewSeek")
    speaker = page.get_by_role("button", name="Sound settings", exact=True)
    before = page.evaluate("s")

    def playing(name):
        expect(track).to_have_value(name)
        expect(toggle).to_have_text("Pause")
        page.wait_for_function("name => score.previews.at(-1)?.track === name", arg=name)

    def scrub(seconds):
        expect(seek).to_be_enabled()
        seek.evaluate("""(slider, seconds) => {
            slider.value = seconds < 0 ? Number(slider.max) + seconds : seconds;
            for (const type of ['input', 'change'])
                slider.dispatchEvent(new Event(type, {bubbles: true}));
        }""", seconds)

    def restored(name, state):
        check_live(name)
        page.wait_for_function("score.playing.size === 1 && [...score.playing][0].loop")
        assert page.evaluate("s") == state

    speaker.click()
    expect(toggle).to_have_text("Play all")
    assert track.evaluate("el => [...el.options].map(option => option.value)") == [
        "journey", "light", "summit", "tension", "thresholds", "undertone",
        "balance", "dark", "precipice", "abyss", "enlightenment",
    ]
    toggle.click()
    playing("journey")
    scrub(23)
    page.wait_for_function("score.previews.at(-1).offset >= 22")
    toggle.click()
    expect(toggle).to_have_text("Resume")
    page.wait_for_function("score.playing.size === 0")
    count = page.evaluate("score.previews.length")
    toggle.click()
    page.wait_for_function("count => score.previews.length > count", arg=count)
    playing("journey")
    assert 22 <= page.evaluate("score.previews.at(-1).offset") < 30
    page.locator("#previewNext").click()
    playing("light")
    assert page.evaluate("score.previews.at(-1).overlap")
    page.locator("#previewPrevious").click()
    playing("journey")
    track.select_option("summit")
    playing("summit")
    # Let the player advance on its own using the actual end of the track.
    scrub(-1)
    playing("tension")
    track.select_option("enlightenment")
    playing("enlightenment")
    scrub(-1)
    expect(toggle).to_have_text("Play all")
    expect(track).to_have_value("journey")
    restored("summit", before)

    toggle.click()
    playing("journey")
    page.locator("#previewStop").click()
    expect(toggle).to_have_text("Play all")
    restored("summit", before)
    toggle.click()
    playing("journey")
    # A remote turn can change the board's score while someone listens.
    updated = page.evaluate("arrive(s.p[2], -5); render(); s")
    expect(toggle).to_have_text("Pause")
    page.keyboard.press("Escape")
    expect(page.locator("#soundPanel")).to_be_hidden()
    restored("thresholds", updated)


def blocked_autoplay(page, url):
    # Report from the page itself. Evaluating JS through the driver can
    # grant a user activation before the keyboard or pointer test.
    page.add_init_script("""{
        window.loops = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            start.apply(this, args);
            if (this.loop) {
                loops.push(this);
                console.log('Initial audio state ' + this.context.state);
            }
        };
    }""")
    with page.expect_console_message(predicate=lambda m: m.text.startswith("Initial audio state ")) as event:
        page.goto(url)
    assert event.value.text == "Initial audio state suspended"
    page.keyboard.press("Tab")
    page.wait_for_function("loops[0].context.currentTime > .1")
    page.locator("#openLobby").click()
    page.locator("#displayName").click()
    assert page.evaluate("loops.length === 1 && loops[0].context.state === 'running'")
    expect(page.locator("#soundNotice")).to_be_hidden()


def without_audio(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("window.AudioContext = window.webkitAudioContext = undefined")
    page.goto(url)
    page.locator("#learnHome").click()
    page.locator(".lessonTarget").filter(has_text="Begin").first.click()
    page.get_by_role("button", name="Reveal Celestial 6", exact=True).click()
    page.locator("#rollDice").click()
    page.wait_for_function("s.rolled")
    page.get_by_role("button", name="Sound settings", exact=True).click()
    expect(page.locator("#soundNotice")).to_be_visible()
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                     args=["--autoplay-policy=no-user-gesture-required"])
        url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000/"
        for width, height in [(1440, 900), (390, 844)]:
            page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
            exercise(page, url)
            page.close()
        adaptive_music(browser.new_page(reduced_motion="reduce"), url)
        without_audio(browser.new_page(reduced_motion="reduce"), url)
        browser.close()
        if not url.startswith("file:"):
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                         args=["--autoplay-policy=document-user-activation-required"])
            blocked_autoplay(browser.new_page(), url)
            browser.close()
    print("Sound checks passed")
