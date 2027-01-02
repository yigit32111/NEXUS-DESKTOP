import { checkLive } from "./live-ui.mjs";
import { checkDesktop } from "./desktop-ui.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

// Serve the built connection page and intercept every Nexus request. These
// fixtures stand in for web routes, never real accounts or the live backend.
const site = "https://nexus-ifn5.onrender.com";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const start = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const context = await browser.newContext({
    viewport: { width: 1240, height: 820 }, locale: "tr-TR", reducedMotion: "no-preference",
  });
  await context.addInitScript({ path: "src/login.js" });
  const errors = [], unexpected = [];
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(start).origin) return route.continue();
    if (url.origin !== site) {
      unexpected.push(url.origin);
      return route.abort();
    }
    if (url.pathname === "/login") {
      if ((await route.request().allHeaders()).cookie?.includes("signed-in=1"))
        // Playwright routes only the first hop of an HTTP redirect. Use a
        // document redirect so the workspace stays intercepted as well.
        return route.fulfill({ contentType: "text/html", body: '<script>location.replace("/")</script>' });
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<!doctype html><main class="auth-shell nexus-auth-redesign">
          <div class="auth-showcase"><div class="auth-ribbon"></div></div>
          <section class="auth-card"><form class="auth-form" method="post" action="/">
            <label>E-posta<input type="email" required></label>
            <label>Şifre<input type="password" required></label>
            <button class="auth-submit">Giriş yap</button>
          </form></section></main>`,
      });
    }
    return route.fulfill({ contentType: "text/html; charset=utf-8",
      body: '<main><h1>Sohbet</h1><a href="/workspace">Çalışma</a><a href="/login">Çıkış</a></main>' });
  });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  const launch = async () => page.goto(start, { waitUntil: "commit" });

  await launch();
  await page.waitForURL(site + "/login");
  const card = page.locator(".auth-card");
  const entry = () => card.evaluate(el => getComputedStyle(el).animationName);
  assert.equal(await entry(), "nx-entry");
  assert.equal(await page.evaluate(() => sessionStorage.getItem("nexus:intro:seen")), "1");
  await page.getByLabel("E-posta").fill("test@example.invalid");
  await page.getByLabel("Şifre").fill("dummy-value");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL(site + "/");
  await page.getByText("Çalışma").click();
  await page.waitForURL(site + "/workspace");
  assert.equal(await page.evaluate(() => document.adoptedStyleSheets.length), 0);

  await page.setViewportSize({ width: 740, height: 560 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByText("Çıkış").click();
  await page.waitForURL(site + "/login");
  assert.equal(await entry(), "none");
  await page.getByLabel("E-posta").waitFor();

  await context.addCookies([{ name: "signed-in", value: "1", url: site }]);
  await launch();
  await page.waitForURL(site + "/");
  await page.getByRole("heading", { name: "Sohbet" }).waitFor();
  assert.equal(context.pages().length, 1);
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
  console.log("Passed: automatic sign-in page, form, workspace, reduced motion, logout, session resume.");
  await checkDesktop(browser, site);
  await checkLive(browser, site);
} finally {
  await browser?.close();
  await server.close();
}
