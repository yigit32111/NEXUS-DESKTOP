import assert from "node:assert/strict";

// Emulate the existing Nexus Live turn contract without permissions,
// microphone access, accounts, real speech services or model requests.
export async function checkLive(browser, site) {
  const page = await browser.newPage({ locale: "tr-TR" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.route("**/*", route => route.fulfill({
    contentType: "text/html; charset=utf-8",
    body: `<!doctype html><html lang="tr"><main class="nexus-app">
      <div class="live-voice-overlay live-v21" data-voice-state="muted">
        <button class="live-close">Kapat</button>
        <section class="live-stage"></section>
        <section class="live-caption-panel"><p class="live-ai-caption"></p></section>
        <div class="live-voice-settings">Türkçe</div>
        <div class="live-turn-actions"><button>Gönder</button><button>Kes</button></div>
        <button class="live-ctrl-btn muted">Mikrofon</button>
        <button class="live-end-btn">Bitir</button>
      </div></main></html>`,
  }));
  await page.addInitScript({ path: "src/live.js" });
  await page.goto(site + "/");
  await page.evaluate(() => {
    window.sent = [];
    window.starts = 0;
    window.SpeechRecognition = window.Original = class {
      results = [];
      start() {
        window.starts++;
        window.engine = this;
        this.onstart?.();
      }
      abort() { this.stopped = true; this.onend?.(); }
      stop() { this.abort(); }
      say(text, final = true) {
        if (this.results.at(-1)?.isFinal === false) this.results.pop();
        this.results.push({ isFinal: final, 0: { transcript: text } });
        this.onresult?.({ results: this.results });
      }
    };
    const view = document.querySelector(".live-voice-overlay");
    const mic = view.querySelector(".live-ctrl-btn");
    const [send, cut] = view.querySelectorAll(".live-turn-actions button");
    const status = value => {
      view.dataset.voiceState = value;
      mic.classList.toggle("muted", value === "muted");
      cut.disabled = !["speaking", "thinking"].includes(value);
    };
    window.listen = () => {
      const turn = window.turn = new window.SpeechRecognition();
      let finals = [];
      turn.lang = "tr-TR";
      turn.continuous = false;
      turn.onstart = () => status("listening");
      turn.onerror = event => { window.failure = event.error; status("muted"); };
      turn.onresult = event => {
        finals = Array.from(event.results).filter(r => r.isFinal).map(r => r[0].transcript);
        window.transcript = Array.from(event.results).map(r => r[0].transcript).join(" ");
      };
      turn.onend = () => {
        if (!finals.length) return status("muted");
        window.sent.push(finals.join(" "));
        view.querySelector(".live-ai-caption").textContent = "İşte test yanıtı.";
        status("speaking");
      };
      status("starting");
      turn.start();
    };
    send.onclick = () => window.turn.stop();
    cut.onclick = window.listen;
    mic.onclick = () => {
      if (mic.classList.contains("muted")) return window.listen();
      window.turn.onend = null;
      window.turn.abort();
      status("muted");
    };
    view.querySelector(".live-end-btn").onclick = () => view.remove();
  });

  const mic = page.locator(".live-ctrl-btn");
  const state = value => page.locator('[data-voice-state="' + value + '"]').waitFor();
  const say = (text, final = true) => page.evaluate(([t, f]) => engine.say(t, f), [text, final]);
  const stopped = async () => {
    await state("muted");
    assert.equal(await page.evaluate(() => engine.stopped && SpeechRecognition === Original), true);
  };
  const settings = page.locator(".live-voice-settings");
  assert.equal(await settings.isVisible(), false);
  await page.getByRole("button", { name: /Ses ayarları/ }).click();
  assert.equal(await settings.isVisible(), true);
  assert.equal(await page.evaluate(() => starts), 0);
  await mic.click();
  await state("listening");
  assert.equal(await page.evaluate(() => engine.continuous && engine.lang === "tr-TR"), true);
  await page.evaluate(() => engine.onerror({ error: "no-speech" }));
  await page.waitForFunction(() => starts === 2);
  await page.evaluate(() => turn.stop()); // Live's idle deadline
  await page.waitForFunction(() => starts === 3);
  await state("listening");
  assert.deepEqual(await page.evaluate(() => sent), []);

  await say("Merhaba");
  await say("dünya.");
  await page.evaluate(() => turn.stop());
  await state("speaking");
  await say("test yanıtı");
  await state("speaking");
  await say("Bunu aç", false);
  await state("listening");
  assert.equal(await page.evaluate(() => transcript), "Bunu aç");
  await say("Bunu açar mısın?");
  await page.evaluate(() => turn.stop());
  await state("speaking");
  await page.evaluate(() => listen()); // Playback drained
  await state("listening");
  assert.equal(await page.locator(".nx-live-recent").innerText(), "İşte test yanıtı.");
  await page.evaluate(() => { window.late = engine.onresult; });
  await say("Nexus sessize al.");
  await stopped();
  await page.evaluate(() => late({ results: [{ isFinal: true, 0: { transcript: "Geç gelen ses" } }] }));
  assert.deepEqual(await page.evaluate(() => sent), ["Merhaba dünya.", "Bunu açar mısın?"]);

  await mic.click();
  await page.evaluate(() => engine.onerror({ error: "not-allowed" }));
  await stopped();
  assert.equal(await page.evaluate(() => failure), "not-allowed");
  await mic.click();
  await page.evaluate(() => engine.onerror({ error: "no-speech" }));
  await page.evaluate(() => dispatchEvent(new Event("nexus:voice-suspend")));
  await stopped();
  const before = await page.evaluate(() => starts);
  await page.waitForTimeout(450); // pending restart after silence must be cancelled
  assert.equal(await page.evaluate(() => starts), before);

  await page.getByLabel("Sesle araya gir").uncheck();
  await mic.click();
  await say("Son bir soru.");
  await page.evaluate(() => turn.stop());
  await state("speaking");
  assert.equal(await page.evaluate(() => engine.stopped), true);
  await page.evaluate(() => listen());
  await state("listening");
  await mic.click();
  await stopped();
  await page.getByLabel("Sürekli konuşma").uncheck();
  await mic.click();
  assert.equal(await page.evaluate(() => SpeechRecognition === Original && !engine.continuous), true);
  await mic.click();
  await stopped();
  await page.getByLabel("Sürekli konuşma").check();
  await mic.click();
  await say("Nexus görüşmeyi bitir.");
  await mic.waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => engine.stopped && SpeechRecognition === Original), true);
  assert.equal(await page.evaluate(() => sent.length), 3);
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Passed: Nexus Live silence, interruption, speaker echo, commands, permission denial, suspend and opt-out.");
}
