"""Smoke-test the public lobby with an existing development tab and save."""
import os
import sys

from playwright.sync_api import expect, sync_playwright


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(url)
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
    page.locator(".spread .back").first.click()
    page.wait_for_function("s.phase === 'before'")
    page.reload()
    page.wait_for_function("online?.match && s.phase === 'before'")
    expect(page.locator("#playtest")).to_be_hidden()
    page.locator("#roomButton").click()
    page.locator("#leaveRoom").click()
    page.locator("#confirmLeave").click()
    expect(page.locator("#home")).to_be_visible()
    expect(page.locator("#localPlay")).to_have_count(0)
    assert page.evaluate("localStorage.getItem(saveKey)==='old save' && sessionStorage.getItem(practiceKey)==='old practice'")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        exercise(browser.new_page(reduced_motion="reduce"), sys.argv[1])
        browser.close()
    print("Public beta checks passed")
