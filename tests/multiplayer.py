"""Exercise private rooms with isolated clients and two tabs in one browser."""
import os
import re
import sys
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


# Observe actual cue dispatch without replacing playback or relying on audio hardware.
TRACK_CUES = """document.addEventListener('DOMContentLoaded', () => {
    window.heardCues = [];
    const play = journeyAudio.play.bind(journeyAudio);
    journeyAudio.play = (cues, ...timing) => {
        heardCues.push(...cues);
        return play(cues, ...timing);
    };
});"""


def check_first_turn(host, guest, common):
    assert host.evaluate("heardCues") == ["turnStart"] + common
    assert guest.evaluate("heardCues") == common


def reroll_oppression(actor):
    light = actor.get_by_role("button", name="Oppression · Reroll Light die, showing 6", exact=True)
    expect(light).to_have_class(re.compile(r"\boppressed\b"))
    light.click()
    actor.wait_for_function("s.phase === 'after'")


def finish_turn(actor, turn):
    # The table hides End turn and hands off automatically if no actions remain.
    if actor.evaluate("turn => s.turn === turn && !onlyEndTurnLeft()", turn):
        actor.get_by_role("button", name="End turn →", exact=True).click()
    actor.wait_for_function("turn => s.turn === turn + 1", arg=turn)


def resolve_opening_roll(host, guest):
    # Random opening skies can require the active player to reroll a Light six.
    for tab in (host, guest):
        tab.wait_for_function("s.rolled && ['oppression', 'after'].includes(s.phase)")
    expected = ["awaken", "roll"]
    if host.evaluate("s.phase === 'oppression'"):
        assert host.evaluate("s.dice[0] === 6 && active(Sky.Oppression)")
        assert guest.evaluate("s.phase === 'oppression'")
        expect(guest.locator(".stage button:enabled")).to_have_count(0)
        reroll_oppression(host)
        expected.append("reroll")
    for tab in (host, guest):
        tab.wait_for_function("s.phase === 'after' && s.dice.length === 2")
    check_first_turn(host, guest, expected)
    return expected


def play_opening_result(host):
    # A fresh table always has a Guide at every Dark landing. Head that way
    # on either win, unless the dice sent us back to the Celestial spread.
    if host.evaluate("pickingSky()"):
        cue = "awaken"
        host.locator(".spread .back:enabled").first.click()
    elif host.evaluate("result() === 'Quiet'"):
        cue = "clear"
        host.get_by_role("button", name="Quiet the Skies", exact=True).click()
    else:
        cue = "move"
        if host.evaluate("result() === 'Dark'"):
            cue = "hardFall" if host.evaluate("hardFall()") else "fall"
            expect(host.locator(".tile.reachable")).to_have_count(1)
        host.locator('.tile.reachable[data-x^="-"]').first.click()
    host.wait_for_function("['discover', 'done'].includes(s.phase)")
    # Repeated steps and hard impacts arrive over the full trip.
    if cue not in ("move", "fall", "hardFall"):
        return [cue]
    count = host.evaluate("Math.abs(here() - s.origin)")
    if cue == "move":
        return [cue] * count
    if count == 1:
        return [cue]
    return ["fallAir"] + [cue + "Step"] * (count - 1) + [cue + "Impact"]


def open_entry(page):
    """Ordinary visits and deliberate exits start on the title screen."""
    page.locator("#openLobby").click()
    expect(page.locator("#displayName")).to_be_visible()


def open_two_tab_game(browser, url):
    context = browser.new_context()
    context.add_init_script(TRACK_CUES)
    host, guest = context.new_page(), context.new_page()
    for tab, name in [(host, "Ana"), (guest, "Leo")]:
        tab.set_default_timeout(15000)
        tab.goto(url)
        open_entry(tab)
        tab.locator("#displayName").fill(name)
    host.locator("#createRoom").click()
    guest.locator("#roomCode").fill(host.locator("#inviteCode").inner_text())
    guest.locator("#joinRoom").click()
    expect(host.locator("#lobby .member")).to_have_count(2)
    expect(guest.locator("#editRoomName, #roomVisibility")).to_have_count(0)
    host.locator("#editRoomName").click()
    host.locator("#roomName").fill("Along the Milky Way")
    host.locator("#saveRoomName").click()
    expect(guest.locator("#roomHeading")).to_have_text("Along the Milky Way")
    expect(host.locator("#startRoom")).to_be_disabled()
    guest.locator("#readyRoom").click()
    host.locator("#startRoom").click()
    for tab in (host, guest):
        tab.wait_for_function("online?.match && s.phase === 'spread'")
        tab.keyboard.press("Escape")
    expect(host.locator(".stage h2")).to_have_text("Touch a star in the sky to begin.")
    expect(guest.locator(".stage h2")).to_have_text("Choosing a Celestial")
    expect(guest.locator(".spread .back:enabled")).to_have_count(0)
    return context, host, guest


def delayed_actions(browser, url):
    """The room stream can update both tabs before the active tab gets its reply."""
    context, host, guest = open_two_tab_game(browser, url)

    # Let reveal reach the server, but hold its direct reply. Hold the next
    # roll before delivery so we can also test stale errors and double clicks.
    host.evaluate("""() => {
      const send = requestRoom;
      window.sent = [];
      requestRoom = async (path, data, signal) => {
        if (path !== 'act') return send(path, data, signal);
        sent.push(data.action.name);
        if (data.action.name === 'roll') await new Promise(r => window.releaseRoll = r);
        const result = await send(path, data, signal);
        if (data.action.name === 'reveal') {
          await new Promise(r => window.releaseReveal = r);
          throw new Error('Late reply');
        }
        return result;
      };
    }""")
    host.locator(".spread .back:enabled").first.click()
    host.wait_for_function("s.phase === 'before' && !!window.releaseReveal")
    guest.wait_for_function("s.phase === 'before'")
    roll = host.get_by_role("button", name="Roll dice", exact=True)
    roll.click()
    assert host.evaluate("sent.join() === 'reveal,roll' && !!window.releaseRoll")
    expect(host.locator(".stage")).to_have_attribute("data-casting", "2")
    host.evaluate("releaseReveal()")
    roll.click()
    assert host.evaluate("sent.join() === 'reveal,roll' && !s.rolled")
    assert host.evaluate("heardCues") == ["turnStart", "awaken", "roll"]
    assert guest.evaluate("heardCues") == ["awaken"]
    expect(host.locator("#networkMessage")).to_be_hidden()
    host.evaluate("releaseRoll()")
    resolve_opening_roll(host, guest)
    for tab in (host, guest):
        expect(tab.locator(".stage[aria-busy], .submitted")).to_have_count(0)
    assert host.evaluate("s") == guest.evaluate("s")
    # The last cast is still in the server snapshot. Rejoining must not replay it.
    guest.reload()
    guest.wait_for_function("online?.match && s.phase === 'after'")
    assert guest.evaluate("heardCues") == []
    context.close()


def rapid_guide_pickup(browser, url):
    """A quick End Turn depends on the pickup. Only confirmed actions reach the other tab."""
    context, host, guest = open_two_tab_game(browser, url)
    host.locator(".spread .back:enabled").first.click()

    # Play through any opening pairs. Until someone moves, every possible
    # Dark destination has an unknown Guide and each traveler has a free slot.
    actor, peer = host, guest
    for turn in range(1, 21):
        actor.wait_for_function("turn => s.turn === turn && s.phase === 'before'", arg=turn)
        actor.get_by_role("button", name="Roll dice", exact=True).click()
        actor.wait_for_function("s.rolled")
        if actor.evaluate("s.phase === 'oppression'"):
            reroll_oppression(actor)
        play_opening_result(actor)
        if actor.evaluate("s.phase === 'discover'"):
            break
        finish_turn(actor, turn)
        actor, peer = peer, actor
    else:
        raise AssertionError("No movement after 20 consecutive opening rolls")

    peer.wait_for_function("s.phase === 'discover'")
    for tab in [actor, peer]:
        tab.wait_for_function("!document.querySelector('.token.flight')")
    before = actor.evaluate("s")
    revision = actor.evaluate("online.revision")
    actor.evaluate("""() => {
      const send = requestRoom;
      window.sent = [];
      requestRoom = async (path, data, ...rest) => {
        if (path === 'act') {
          sent.push([data.action.name, data.revision]);
          if (data.action.name === 'discover') {
            const stale = await new Promise(release => window.releasePickup = release);
            if (stale) data = { ...data, revision: data.revision - 1 };
          }
        }
        return send(path, data, ...rest);
      };
    }""")
    for stale in (True, False):
        actor.evaluate("sent.length = heardCues.length = 0; window.releasePickup = null")
        peer.evaluate("heardCues.length = 0")
        actor.get_by_role("button", name=re.compile("^Take ")).click()
        actor.wait_for_function("!!window.releasePickup")
        assert actor.evaluate("s.phase === 'done' && !slot(here()) && hand().length === 2")
        expect(actor.locator(".seat.active .gCard")).to_have_count(2)
        assert actor.evaluate("heardCues") == ["take"]
        assert actor.evaluate("online.match.game") == peer.evaluate("s") == before
        actor.get_by_role("button", name="End turn →", exact=True).click()
        assert actor.evaluate("sent") == [["discover", revision]]
        assert peer.evaluate("heardCues") == []
        actor.evaluate("stale => releasePickup(stale)", stale)
        if stale:
            actor.wait_for_function("!sending && s.phase === 'discover'")
            assert actor.evaluate("s") == peer.evaluate("s") == before
            assert actor.evaluate("sent") == [["discover", revision]]
            expect(actor.locator(".seat.active .gCard")).to_have_count(1)
            expect(actor.locator(".stage[aria-busy], .submitted")).to_have_count(0)
    for tab in (actor, peer):
        tab.wait_for_function("v => online.revision === v && s.phase === 'before'", arg=revision + 2)
    assert actor.evaluate("sent") == [["discover", revision], ["nextTurn", revision + 1]]
    assert actor.evaluate("s") == actor.evaluate("online.match.game") == peer.evaluate("s")
    assert actor.evaluate("heardCues") == ["take", "turnEnd"]
    assert peer.evaluate("heardCues") == ["take", "turnStart"]
    context.close()


def delayed_join_and_reconnect(browser, url):
    """Start during a guest's join, then interrupt the connection for a reveal."""
    context = browser.new_context()
    context.add_init_script(TRACK_CUES)
    host, guest = context.new_page(), context.new_page()
    for page in (host, guest):
        page.set_default_timeout(15000)
        page.goto(url)
        open_entry(page)
        page.locator("#displayName").fill("Ana")
    host.locator("#createRoom").click()
    code = host.locator("#inviteCode").inner_text()
    guest.locator("#roomCode").fill(code)
    guest.locator("#joinRoom").click()
    expect(guest.locator("#entryError")).to_contain_text("already in use")
    expect(guest.locator("#roomCode")).to_have_value(code)
    guest.locator("#displayName").fill("Leo")
    guest.evaluate("""() => {
      const send = requestRoom;
      requestRoom = async (...args) => {
        const reply = await send(...args);
        if (args[0] === 'join') await new Promise(r => window.releaseJoin = r);
        return reply;
      };
    }""")
    guest.locator("#joinRoom").click()
    guest.wait_for_function("!!window.releaseJoin")
    # A host setting change can arrive before the join acknowledgement.
    expect(host.locator("#startRoom")).to_be_disabled()
    host.locator("#roomJourney").select_option(label="Transcendence")
    guest.wait_for_function("session.pending.length > 0")
    guest.evaluate("releaseJoin()")
    expect(guest.locator("#roomJourneyName")).to_have_text("Transcendence")
    guest.locator("#readyRoom").click()
    host.locator("#startRoom").click()
    for page in (host, guest):
        page.wait_for_function("online?.match && s.phase === 'spread'")
        page.keyboard.press("Escape")
    assert guest.evaluate("s") == host.evaluate("s")
    # Drop the link after the server accepts the reveal but before this
    # client applies it. Once a traveler is offline the room cannot advance.
    guest.evaluate("""() => {
      const socket = session.socket;
      window.seatBefore = online.you;
      socket.io.reconnection(false);
      const receive = acceptUpdate;
      acceptUpdate = (client, next) => {
        if (next.match?.game.phase !== 'before') return receive(client, next);
        acceptUpdate = receive;
        socket.io.engine.close();
      };
    }""")
    host.locator(".spread .back:enabled").first.click()
    host.wait_for_function("s.phase === 'before'")
    guest.wait_for_function("!session.ready && s.phase === 'spread'")
    for page in (host, guest):
        expect(page.locator("#wayHome")).to_be_visible()
        assert page.evaluate("mainTable.inert && !!pausedTraveler()")
    expect(host.locator("#wayRoom")).to_be_visible()
    expect(guest.locator("#wayRoom")).to_be_hidden()
    guest.evaluate("session.socket.connect() && true")
    guest.wait_for_function("session.ready && s.phase === 'before'")
    for page in (host, guest):
        expect(page.locator("#wayHome")).to_be_hidden()
        assert page.evaluate("!mainTable.inert && !pausedTraveler()")
    assert guest.evaluate("online.you === seatBefore && heardCues.length === 0")
    assert guest.evaluate("s") == host.evaluate("s")
    host.get_by_role("button", name="Roll dice", exact=True).click()
    for page in (host, guest):
        page.wait_for_function("s.rolled")
    assert guest.evaluate("heardCues") == ["roll"]
    assert guest.evaluate("s") == host.evaluate("s")
    context.close()


def journey_lengths(browser, url):
    """Changing journey length in a room keeps the local table separate."""
    context = browser.new_context()
    host, guest = context.new_page(), context.new_page()
    errors = []
    for tab in (host, guest):
        tab.on("pageerror", lambda exc: errors.append(str(exc)))
        tab.goto(url)
        open_entry(tab)
    host.locator("#localPlay").click()
    host.locator("#setup").click()
    journeys = ["Departure", "Awakening", "Transcendence"]
    expect(host.locator("#localJourney option")).to_have_text(journeys)
    expect(host.locator("#localJourney")).to_have_value("5/5")
    host.locator("#localJourney").select_option(label="Awakening")
    host.get_by_role("button", name="Start journey", exact=True).click()
    host.keyboard.press("Escape")
    expect(host.locator(".board .tile")).to_have_count(15)
    host.reload()
    expect(host.locator(".board .tile")).to_have_count(15)
    assert host.evaluate("s.journey === '5/9' && s.p.every(p => p.h.length === 1)")
    host.locator("#goHome").click()
    open_entry(host)
    host.locator("#displayName").fill("Ana")
    guest.locator("#displayName").fill("Leo")
    host.locator("#createRoom").click()
    guest.locator("#roomCode").fill(host.locator("#inviteCode").inner_text())
    guest.locator("#joinRoom").click()
    expect(host.locator("#lobby .member")).to_have_count(2)
    expect(host.locator("#roomJourney option")).to_have_text(journeys)
    expect(guest.locator("#roomJourney")).to_have_count(0)
    expect(guest.locator("#roomJourneyName")).to_have_text("Departure")
    # Confirm the setting via the room stream, even if the direct reply is slow.
    host.evaluate("""() => {
      const send = requestRoom;
      requestRoom = async (path, data, signal) => {
        const result = await send(path, data, signal);
        if (path === 'journey') await new Promise(r => window.releaseLength = r);
        return result;
      };
    }""")
    host.locator("#roomJourney").select_option(label="Transcendence")
    expect(guest.locator("#roomJourneyName")).to_have_text("Transcendence")
    guest.locator("#readyRoom").click()
    host.locator("#startRoom").click()
    for tab in (host, guest):
        expect(tab.locator(".board .tile")).to_have_count(19)
        assert tab.evaluate("s.journey === '9/9' && s.p.every(p => !p.h.length)")
        assert tab.evaluate("Object.values(s.slot).length === 9")
        assert tab.evaluate("Object.keys(s.map).length === 0 && s.slot[-1] === -1")
    host.wait_for_function("!!window.releaseLength")
    host.evaluate("releaseLength()")
    assert not errors, errors
    context.close()


def exercise(browser, url):
    errors = []
    expect.set_options(timeout=15000)
    host = browser.new_page(permissions=["clipboard-read", "clipboard-write"])
    guest = browser.new_page(viewport={"width": 390, "height": 844})
    for page in (host, guest):
        page.set_default_timeout(15000)
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.add_init_script(TRACK_CUES)
        page.goto(url)
        open_entry(page)

    def leave(page):
        page.get_by_role("button", name=re.compile(r"^Leave (room|lobby)$")).click()
        page.locator("#confirmLeave").click()
        open_entry(page)

    def create():
        host.locator("#displayName").fill("Ada")
        host.locator("#createRoom").click()
        code = host.locator("#inviteCode")
        expect(code).to_have_text(re.compile(r"^[A-HJ-NP-Z2-9]{4}$"))
        assert host.url == url
        return code.inner_text().strip()

    def join():
        guest.locator("#displayName").fill("Kai")
        guest.locator("#joinRoom").click()
        for page in (host, guest):
            expect(page.locator("#lobby .member")).to_have_count(2)
            expect(page.locator(".allocation [data-traveler]")).to_have_count(4)
            assert "room" not in parse_qs(urlsplit(page.url).query)
        assert not guest.locator("#startRoom:visible:enabled").count()

    def synchronized():
        # The acting tab may have drawn the next board before confirmation.
        host.wait_for_function("!sending && s === online?.match?.game")
        rev = host.evaluate("online.revision")
        guest.wait_for_function("rev => !sending && online?.revision === rev && s === online.match.game", arg=rev)
        assert guest.evaluate("s") == host.evaluate("s")
        assert not errors, errors

    # Leave a distinct local game behind. An invitation and a reload in the
    # online room must never overwrite that game, even in the same browser tab.
    guest.locator("#localPlay").click()
    guest.locator(".spread .back:enabled").first.click()
    guest.keyboard.press("Escape")
    guest.locator("#goHome").click()
    local = guest.evaluate("localStorage.getItem(saveKey)")
    assert local

    # The invite must carry a room code without the host's private session.
    code = create()
    host.bring_to_front()
    host.locator("#copyInvite").click()
    host.wait_for_function("async code => (await navigator.clipboard.readText()).includes(code)", arg=code)
    invite = host.evaluate("navigator.clipboard.readText()")
    link = urlsplit(invite)
    assert link.netloc == urlsplit(url).netloc
    assert parse_qs(link.query) == {"room": [code]} and not link.fragment
    # An expired six-character invitation must not select a different room.
    guest.goto(invite + "AB")
    expect(guest.locator("#roomCode")).to_have_value("")
    expect(guest.locator("#entryError")).to_contain_text("invalid")
    guest.locator("#displayName").fill("Kai")
    guest.locator("#roomCode").fill(code[:3])
    guest.locator("#joinRoom").click()
    expect(guest.locator("#entryError")).to_contain_text("four-character")
    guest.goto(invite + "&theme=night#table")
    expect(guest.locator("#roomCode")).to_have_value(code)
    join()
    assert guest.url == url + "?theme=night#table"
    first, second = host.evaluate("online.you"), guest.evaluate("online.you")
    assert first != second
    for page in (host, guest):
        assert page.evaluate("online.seats") == [first, second, first, second]
    guest.locator("#readyRoom").click()
    host.locator("#startRoom").click()
    for page in (host, guest):
        page.wait_for_function("online?.match && s.phase === 'spread'")
        expect(page.locator(".seat")).to_have_count(4)
        expect(page.locator(".seat.mine")).to_have_count(2)
        assert page.evaluate("s.p.every(p => p.x === 0 && p.h.length === 1)")
        assert page.evaluate("Object.keys(s.map).length === 0 && s.slot[-1] === -1")
    synchronized()
    check_first_turn(host, guest, [])

    # Only the host owns the opening traveler. Both see the same revealed sky.
    assert not guest.locator(".spread .back:enabled").count()
    for page in (host, guest):
        if page.locator("#opening").is_visible():
            page.keyboard.press("Escape")
    host.locator(".spread .back:enabled").first.click()
    host.wait_for_function("s.phase === 'before' && s.revealed.length === 1")
    synchronized()
    assert not guest.locator(".stage button:enabled").filter(has_text="Roll dice").count()
    # Isolation can prevent a gift. Otherwise Kai can decline Ada's offer
    # without changing either hand or giving up Ada's chance to roll.
    if host.evaluate("transfers().length"):
        before = host.evaluate("s.p")
        host.get_by_role("button", name="Give Guide", exact=True).click()
        host.locator('dialog .choice:has([data-seat="2"])').click()
        host.wait_for_function("online.match.prompt?.kind === 'gift'")
        guest.get_by_role("button", name="Decline", exact=True).click()
        host.wait_for_function("!online.match.prompt")
        synchronized()
        assert guest.evaluate("s.p") == before
        check_first_turn(host, guest, ["awaken"])
    host.get_by_role("button", name="Roll dice", exact=True).click()
    opening_cues = resolve_opening_roll(host, guest)
    synchronized()

    landings = play_opening_result(host)
    synchronized()
    for tab, turn_start in [(host, 1), (guest, 0)]:
        tab.wait_for_function("n => heardCues.length >= n",
                              arg=turn_start + len(opening_cues) + len(landings))
    check_first_turn(host, guest, opening_cues + landings)
    assert host.evaluate("s.turn === 1 && s.a === 0")
    if host.evaluate("s.phase === 'discover'"):
        assert host.evaluate("""s.known[here()] && s.seen[here()] && !s.seen[here()-1] &&
            !s.known[here()-1] && Object.keys(s.map).length === 1 && at(here()) < 8""")
        host.get_by_role("button", name="Leave here", exact=True).click()
        host.wait_for_function("s.phase === 'done'")
    finish_turn(host, 1)
    host.wait_for_function("s.a === 1 && s.turn === 2")
    synchronized()
    assert host.evaluate("heardCues") == ["turnStart"] + opening_cues + landings + ["turnEnd"]
    assert guest.evaluate("heardCues") == opening_cues + landings + ["turnStart"]

    # Reload during the guest's turn. Their original seat and controls return.
    guest.reload()
    guest.wait_for_function("online?.match && s.a === 1")
    assert guest.evaluate("online.you") == second
    assert guest.url == url + "?theme=night#table"
    synchronized()
    assert guest.evaluate("heardCues") == []
    expect(guest.get_by_role("button", name="Roll dice", exact=True)).to_be_enabled()
    assert not host.locator(".stage button:enabled").filter(has_text="Roll dice").count()
    guest.locator("#roomButton").click()
    leave(guest)
    assert guest.url == url + "?theme=night#table"
    host.wait_for_function("online.players.length === 1 && online.seats.every(id => id === online.you)")
    expect(host.locator(".seat.mine")).to_have_count(4)
    expect(host.get_by_role("button", name="Roll dice", exact=True)).to_be_enabled()
    assert host.evaluate("s.turn === 2 && s.a === 1")
    assert host.evaluate("heardCues") == ["turnStart"] + opening_cues + landings + ["turnEnd"]
    assert guest.evaluate("localStorage.getItem(saveKey)") == local
    host.locator("#roomButton").click()
    leave(host)

    # Manual code entry and lobby departure use the same two people.
    code = create()
    guest.locator("#roomCode").fill(code)
    join()
    leave(guest)
    expect(host.locator("#lobby .member")).to_have_count(1)
    host.evaluate("heardCues.length = 0")
    host.locator("#startRoom").click()
    expect(host.locator(".seat.mine")).to_have_count(4)
    assert host.evaluate("heardCues") == []
    host.keyboard.press("Escape")
    host.locator(".spread .back:enabled").first.click()
    host.get_by_role("button", name="Roll dice", exact=True).click()
    host.wait_for_function("s.rolled")
    if host.evaluate("s.phase === 'oppression'"):
        reroll_oppression(host)
    play_opening_result(host)
    if host.evaluate("s.phase === 'discover'"):
        host.get_by_role("button", name="Leave here", exact=True).click()
    finish_turn(host, 1)
    assert host.evaluate("heardCues.filter(cue => cue.startsWith('turn'))") == ["turnPass"]
    host.locator("#roomButton").click()
    leave(host)
    guest.locator("#localPlay").click()
    guest.locator(".stage").wait_for()
    assert guest.evaluate("localStorage.getItem(saveKey)") == local
    # A trio can give the extra traveler to someone other than the host.
    # The same invitation accommodates a fourth person until play begins.
    guest.locator("#goHome").click()
    open_entry(guest)
    code = create()
    guest.locator("#roomCode").fill(code)
    join()
    third, fourth = browser.new_page(), browser.new_page()
    for number, (person, name) in enumerate([(third, "Luz"), (fourth, "Sol")], 3):
        person.on("pageerror", lambda exc: errors.append(str(exc)))
        person.goto(url + "?room=" + code)
        person.locator("#displayName").fill(name)
        person.locator("#joinRoom").click()
        expect(host.locator("#lobby .member")).to_have_count(number)
        if number == 3:
            host.locator("#extraTraveler").select_option(label="Luz")
            third.wait_for_function("online?.seats[0]===online?.you && !!online && online.seats[2]===online.you")
            host.wait_for_function("!sending && online.seats[0]!==online.you")
    expect(host.locator("#extraTraveler")).to_have_count(0)
    for person in (guest, third, fourth):
        person.locator("#readyRoom").click()
    host.locator("#startRoom").click()
    for person in (host, guest, third, fourth):
        expect(person.locator(".seat.mine")).to_have_count(1)
        assert person.evaluate("s.p.map(p=>p.name)") == ["Ada", "Kai", "Luz", "Sol"]
        assert person.locator(".back:enabled").count() == (12 if person == host else 0)
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000/"
        delayed_actions(browser, url)
        rapid_guide_pickup(browser, url)
        delayed_join_and_reconnect(browser, url)
        journey_lengths(browser, url)
        exercise(browser, url)
        browser.close()
    print("Multiplayer browser checks passed")
