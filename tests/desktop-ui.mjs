import assert from "node:assert/strict";
import { resolve } from "node:path";
import { checkAssistants } from "./assistants.mjs";

// Use the web workspace's public DOM contract. Never open a system picker,
// touch a live account or capture the test runner's screen.
export async function checkDesktop(browser, site) {
  const context = await browser.newContext({ locale: "tr-TR", serviceWorkers: "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.route("**/*", route => route.fulfill({
    contentType: "text/html; charset=utf-8", body: `<!doctype html><html lang="tr">
    <main class="nexus-app" data-area="chat" ondragover="event.preventDefault()">
      <aside class="sidebar">Hesabım</aside>
      <div class="main-area">
        <header class="topbar"><span class="topbar-context">Nexus</span></header>
        <div role="group" aria-label="Çalışma alanı seçimi">
          <button onclick="this.closest('main').dataset.area='chat'">Sohbet</button>
          <button onclick="if(window.allowed) this.closest('main').dataset.area='work'">Çalışma</button>
        </div>
        <div class="prompt-grid">Örnekler</div>
        <form class="composer-box" onsubmit="event.preventDefault();window.sent=true">
          <input type="file" multiple hidden onchange="window.files.push(...Array.from(this.files,f=>f.name))">
          <textarea></textarea>
          <button type="button" aria-label="NEXUS Live — Tam ekran eller serbest sesli sohbet" onclick="window.live()">Live</button>
          <div class="composer-send"><button type="submit">Gönder</button></div>
        </form>
      </div>
    </main></html>`,
  }));
  await page.addInitScript({ path: "src/desktop.js" });
  await page.addInitScript({ path: "src/research.js" });
  await page.addInitScript(() => {
    window.files = [];
    window.actions = [];
    window.requests = [];
    window.open = url => window.actions.push(url);
    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", { value: async options => {
      window.requests.push(options);
      if (window.denied) throw new DOMException("Denied", "NotAllowedError");
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffdc21";
      ctx.fillRect(0, 0, 300, 150);
      window.stream = canvas.captureStream(20);
      setTimeout(() => ctx.fillRect(0, 0, 1, 1), 35);
      return window.stream;
    } });
  });
  const trigger = page.locator(".nx-pc-trigger");
  const button = id => page.locator('dialog [data-pc="' + id + '"]');
  const preview = page.locator(".nx-pc-preview canvas");
  const draft = page.locator("textarea");
  const screenshot = () => page.keyboard.press("Control+Shift+s");
  for (const url of [site + "/login", site + "/admin", "https://other.invalid/"]) {
    await page.goto(url);
    assert.equal(await trigger.count(), 0);
  }
  await page.goto(site + "/workspace");
  await trigger.click();
  await button("pin").click();
  assert.deepEqual(await page.evaluate(() => window.actions), [site + "/#nx-desktop-pin"]);
  await draft.fill("Kısa bir taslak");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("nexus:desktop-state", {
    detail: { layout: "quick", pinned: true, tray: true, shortcut: true, focus: true },
  })));
  assert.equal(await draft.evaluate(el => el === document.activeElement), true);
  assert.equal(await page.locator(".prompt-grid").isVisible(), false);
  await page.setViewportSize({ width: 400, height: 480 });
  const dock = page.locator(".nx-pc-dock");
  assert.equal(await dock.getByRole("button").count(), 4);
  await dock.getByText("Geri dön").click();
  assert.equal(await page.evaluate(() => window.actions.at(-1)), site + "/#nx-desktop-restore");
  await page.keyboard.press("Control+Shift+d");
  assert.equal(await button("pin").getAttribute("aria-pressed"), "true");
  assert.equal(await button("quick").getAttribute("aria-pressed"), "true");
  assert.match(await button("hide").innerText(), /Tepsiye/);
  assert.equal(await page.locator(".nx-pc-panel").evaluate(el => el.scrollWidth <= el.clientWidth), true);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Shift+f");
  assert.equal(await page.locator(".sidebar").isVisible(), false);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".sidebar").isVisible(), true);

  // An unsuccessful area switch must never trigger the screen chooser.
  await screenshot();
  await button("switch").click();
  assert.equal(await page.locator("main").getAttribute("data-area"), "chat");
  assert.deepEqual(await page.evaluate(() => window.requests), []);
  await page.evaluate(() => { window.allowed = true; window.denied = true; });
  await screenshot();
  await button("switch").click();
  await button("capture").click();
  await page.getByText(/Görüntü alınmadı/).waitFor();
  await page.keyboard.press("Escape");
  await page.evaluate(() => { window.denied = false; });
  await screenshot();
  await preview.waitFor();
  assert.equal(await page.evaluate(() => window.stream.getTracks()[0].readyState), "ended");
  assert.deepEqual(await page.evaluate(() => window.requests.at(-1)), { video: true, audio: false });
  await page.keyboard.press("Escape");
  assert.deepEqual(await page.evaluate(() => window.files), []);
  await screenshot();
  await preview.waitFor();
  await button("attach").click();
  await page.waitForFunction(() => window.files.length > 0);
  assert.deepEqual(await page.evaluate(() => window.files), ["nexus-screenshot.jpg"]);
  assert.equal(await draft.inputValue(), "Kısa bir taslak");
  assert.equal(await page.evaluate(() => !!window.sent), false);

  // Chromium's drag protocol delivers a trusted drop with a real File.
  await page.goto(site + "/");
  assert.equal(await dock.isVisible(), false);
  const cdp = await context.newCDPSession(page);
  const { x, y } = await draft.boundingBox();
  for (const type of ["dragEnter", "dragOver", "drop"]) {
    await cdp.send("Input.dispatchDragEvent", { type, x: x+5, y: y+5,
      data: { items: [], files: [resolve("README.md")], dragOperationsMask: 1 } });
  }
  await button("switch").waitFor();
  assert.deepEqual(await page.evaluate(() => window.files), []);
  await page.evaluate(() => { window.allowed = true; });
  await button("switch").click();
  await page.waitForFunction(() => window.files.length > 0);
  assert.deepEqual(await page.evaluate(() => window.files), ["README.md"]);
  assert.equal(await page.evaluate(() => !!window.sent), false);
  await checkAssistants(page, site);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("Passed: desktop menu, quick layout, focus, Work guard, screen preview, cancellation, file drop.");
}
