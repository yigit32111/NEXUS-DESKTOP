import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function checkAssistants(page, site) {
  await page.addInitScript(() => {
    window.reads = 0;
    window.calls = 0;
    window.signals = [];
    window.chrome ||= {};
    window.chrome.webview = { postMessage(value) { window.signals.push(value); } };
    Object.defineProperty(navigator, "clipboard", { value: { readText: async () => {
      window.reads++;
      if (window.deny) throw new DOMException("Denied", "NotAllowedError");
      return "<strong>nur Text</strong>";
    } } });
    window.live = () => {
      window.calls++;
      const overlay = document.createElement("div");
      overlay.className = "live-voice-overlay";
      overlay.setAttribute("aria-modal", "true");
      overlay.innerHTML = '<button class="live-close">End</button>';
      overlay.firstChild.onclick = () => overlay.remove();
      document.querySelector("main").append(overlay);
    };
    document.addEventListener("change", event => {
      if (!event.target.matches('.composer-box input[type="file"]')) return;
      const tray = document.createElement("div");
      tray.className = "attachment-tray";
      for (const file of event.target.files) {
        const chip = document.createElement("div");
        chip.className = "attachment-chip";
        const span = document.createElement("span");
        span.textContent = window.mismatch ? "wrong.txt" : file.name;
        chip.append(span);
        tray.append(chip);
        window.filePath = file.webkitRelativePath;
      }
      document.querySelector("main").append(tray);
    });
  });
  const press = key => page.keyboard.press("Control+Shift+" + key);
  const button = name => page.locator('dialog [data-pc="' + name + '"]');
  const draft = page.locator(".composer-box textarea");
  const sent = () => page.evaluate(() => !!window.sent);
  const asWork = () => page.evaluate(() => { document.querySelector("main").dataset.area = "work"; });
  const reset = async () => {
    await page.goto(site + "/");
    await page.locator(".nx-pc-trigger").waitFor();
  };

  await reset();
  assert.equal(await page.evaluate(() => window.reads), 0);
  await press("y");
  assert.equal(await page.locator(".nx-pc-source").inputValue(), "<strong>nur Text</strong>");
  assert.equal(await page.locator("dialog strong").count(), 0);
  await page.getByRole("button", {name:"Özetle"}).click();
  assert.match(await page.locator(".nx-pc-question").inputValue(), /özetle/);
  await page.keyboard.press("Escape");
  assert.equal(await draft.inputValue(), "");
  assert.equal(await sent(), false);
  await press("y");
  await page.getByRole("button", {name:"Çevir"}).click();
  await page.locator(".nx-pc-lang select").selectOption("Deutsch");
  await button("send").click();
  await page.waitForFunction(() => window.sent);
  assert.match(await draft.inputValue(), /Deutsch[\s\S]+nur Text/);
  await reset();
  await page.evaluate(() => { window.deny = true; });
  await draft.fill("Mevcut taslak");
  await press("y");
  await page.getByText(/Ctrl \+ V/).waitFor();
  assert.equal(await button("send").count(), 0);
  await page.locator(".nx-pc-source").fill("deneme");
  await button("draft").click();
  assert.match(await draft.inputValue(), /^Mevcut taslak[\s\S]+deneme$/);
  assert.equal(await sent(), false);

  await reset();
  assert.equal(await page.evaluate(() => window.calls), 0);
  await press("m");
  await page.locator(".live-close").waitFor();
  await press("m");
  assert.equal(await page.locator(".live-close").count(), 0);
  await asWork();
  await press("m");
  assert.equal(await page.evaluate(() => window.calls), 1);
  await button("switch").click();
  await page.locator(".live-close").waitFor();
  assert.equal(await page.evaluate(() => window.calls), 2);

  await reset();
  await asWork();
  await press("s");
  await page.locator(".nx-pc-question").fill("Bu ekranı açıkla.");
  assert.equal(await sent(), false);
  await button("send").click();
  await page.waitForFunction(() => window.sent);
  assert.equal(await draft.inputValue(), "Bu ekranı açıkla.");
  assert.deepEqual(await page.evaluate(() => window.files), ["nexus-screenshot.jpg"]);
  await reset();
  await asWork();
  await page.evaluate(() => { window.mismatch = true; });
  await press("s");
  await button("send").click();
  await page.locator(".nx-pc-actions [data-pc=close]").click();
  assert.equal(await sent(), false);

  await reset();
  const root = await mkdtemp(join(tmpdir(), "nexus-folder-"));
  try {
    await mkdir(join(root, "alt"));
    for (const file of ["a.txt","b.csv","c.docx","d.pptx","alt/e.txt","x.exe",".hidden.txt"]) {
      await writeFile(join(root,file), "fixture");
    }
    await press("o");
    await button("switch").click();
    assert.equal(await page.locator("main").getAttribute("data-area"), "chat");
    await reset();
    await asWork();
    const choose = page.waitForEvent("filechooser");
    await press("o");
    await (await choose).setFiles(root);
    const checks = page.locator(".nx-pc-files input");
    await checks.first().waitFor();
    assert.equal(await checks.count(), 5);
    assert.equal(await button("send").isDisabled(), true);
    for (let i=0; i<4; i++) await checks.nth(i).check();
    assert.equal(await checks.nth(4).isDisabled(), true);
    for (let i=0; i<4; i++) await checks.nth(i).uncheck();
    await page.locator(".nx-pc-filter").fill("e.txt");
    await checks.first().check();
    assert.deepEqual(await page.evaluate(() => window.files), []);
    await button("send").click();
    await page.waitForFunction(() => window.sent);
    assert.deepEqual(await page.evaluate(() => window.files), ["e.txt"]);
    assert.equal(await page.evaluate(() => window.filePath), "");
  } finally { await rm(root, {recursive:true,force:true}); }

  await reset();
  await page.evaluate(() => {
    window.now = 0;
    performance.now = () => window.now;
    window.alerts = value => window.dispatchEvent(new CustomEvent("nexus:desktop-state",{detail:{alerts:value}}));
    window.alerts(true);
    const work = document.createElement("section");
    work.className = "nx-inline";
    document.querySelector("main").append(work);
    window.start = () => { work.innerHTML = '<section class="nx-run"><div class="nx-search-options"></div><ol aria-live="polite">Araştırma · Çalışıyor</ol></section>'; };
    window.finish = (duration, success) => {
      window.now += duration;
      work.innerHTML = success ? '<button class="nx-close">Düzenle ve indir</button>' : '<p role="alert">İptal</p>';
    };
  });
  for (const [ms,ok] of [[1000,true],[15000,false],[12000,true]]) {
    await page.evaluate(() => window.start());
    await page.evaluate(([ms,ok]) => window.finish(ms,ok), [ms,ok]);
  }
  const signals = () => page.evaluate(() => window.signals);
  assert.deepEqual(await signals(), [["nexus-research-done"]]);
  await page.evaluate(() => {
    document.querySelector(".composer-send button").className="stop-button";
  });
  await page.evaluate(() => {
    window.now += 12000;
    document.querySelector(".composer-send button").className="";
    document.querySelector("main").insertAdjacentHTML("beforeend",'<article class="message-row assistant"><span class="web-source-chevron"></span><div class="message-toolbar"></div></article>');
  });
  assert.equal((await signals()).length, 2);
  await page.evaluate(() => { window.alerts(false); window.start(); });
  await page.evaluate(() => window.finish(20000,true));
  assert.equal((await signals()).length, 2);
  console.log("Passed: clipboard, voice, screen send, folder selection, research completion and cancellation.");
}
