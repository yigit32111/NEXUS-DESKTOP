import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 1216, height: 800 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    // Exercise the packaged interface and Tauri channel, without a model or account.
    window.isTauri = true;
    window.fixture = { models: [], requests: [], cloud: 0 };
    let pending;
    window.__TAURI_INTERNALS__ = {
      transformCallback() {
        return 1;
      },
      invoke: async (command, args) => {
        const f = window.fixture;
        if (command === "available_models") return f.models;
        if (command === "open_cloud") {
          f.cloud++;
          return;
        }
        if (command === "send_message") {
          f.requests.push(args.messages);
          args.delta.onmessage("Yazılıyor");
          if (f.hold)
            return new Promise((_, reject) => {
              pending = reject;
            });
          return "Yanıt **tamamlandı** ![görsel](https://example.invalid/image.png)";
        }
        if (command === "stop_generation") {
          pending("Yanıt durduruldu.");
          return;
        }
        throw Error(command);
      },
    };
  });
  const screenshot = async (name) => {
    if (process.env.CAPTURE_UI) await page.screenshot({ path: "test-results/" + name + ".png" });
  };
  const btn = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByText("Yerel model kur", { exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await screenshot("welcome");
  await page.locator("header .cloud").click();
  assert.equal(await page.evaluate(() => window.fixture.cloud), 1);
  await page.getByText("Yerel model kur", { exact: true }).click();
  await page.evaluate(() => (window.fixture.models = ["sample:latest", "qwen3:1.7b"]));
  await btn("Listeyi yenile").click();
  const box = page.getByLabel("Mesaj", { exact: true });
  await box.waitFor();
  await page.getByLabel("Yerel model", { exact: true }).selectOption("qwen3:1.7b");
  await screenshot("home");
  await btn("Plan oluştur").click();
  assert.match(await box.inputValue(), /haftalık/);
  await box.fill("İstanbul");
  await box.press("Enter");
  await page.getByText("tamamlandı", { exact: true }).waitFor();
  assert.equal(await page.locator('article img:not([src="/nexus.svg"])').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  await page.evaluate(() => (window.fixture.hold = true));
  await box.fill("Durdurulacak");
  await box.press("Enter");
  await page.getByText("Yazılıyor", { exact: true }).waitFor();
  await page.getByTitle("Durdur").click();
  await page.getByText("Yanıt durduruldu.").waitFor();
  await page.evaluate(() => (window.fixture.hold = false));
  await btn("Tekrar dene").click();
  await page.locator("article .markdown strong").nth(1).waitFor();
  assert.equal(await page.evaluate(() => window.fixture.requests[2].length), 3);
  await btn("Ayarlar").click();
  await page.getByRole("checkbox").check();
  await btn("Kapat").click();
  await page.reload();
  await page.getByText("Nexus’a hoş geldin").waitFor();
  await page.getByLabel("Sohbetlerde ara").fill("istanbul");
  await page.locator("nav button").first().click();
  await page.setViewportSize({ width: 820, height: 600 });
  await screenshot("narrow");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByTitle("Sohbeti sil").click();
  await btn("Sil").click();
  assert.equal(await page.locator("nav button").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Desktop UI passed: first start, cloud, local, stop, retry, history, search and delete");
} finally {
  await browser?.close();
  await server.close();
}
