import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const origin = "https://nexus-ifn5.onrender.com";
const config = JSON.parse(read("src-tauri/tauri.conf.json"));

test("one manually created main window, web file drops, no desktop commands", () => {
  assert.deepEqual(config.app.windows.map(w => w.label), ["main"]);
  assert.equal(config.app.windows[0].create, false);
  assert.equal(config.app.windows[0].dragDropEnabled, false);
  assert.deepEqual(config.app.security.capabilities, []);
  assert.doesNotMatch(read("src-tauri/src/windows.rs"), /invoke_handler|tauri::command/);
  assert.doesNotMatch(read("index.html"), /<input|<form/i);
});

function start(onLine) {
  const visits = [], events = {};
  const status = {}, button = { addEventListener(name, fn) { events[name] = fn; } };
  const navigator = { language: "tr-TR", onLine };
  let timer;
  runInNewContext(read("src/boot.js"), {
    navigator,
    window: {
      location: { replace: url => visits.push(url) },
      addEventListener(name, fn) { events[name] = fn; },
    },
    document: { documentElement: {}, querySelector: selector => selector === "button" ? button : status },
    setTimeout(fn) { timer = fn; return 1; },
    clearTimeout() { timer = undefined; },
  });
  return { visits, button, events, navigator, status, timeout: () => timer?.() };
}

test("starts immediately, offers a retry on a slow connection, never redirects elsewhere", () => {
  const s = start(true);
  assert.deepEqual(s.visits, [origin + "/login"]);
  assert.equal(s.button.hidden, true);
  s.timeout();
  assert.equal(s.button.hidden, false);
  s.events.click();
  assert.deepEqual(s.visits, [origin + "/login", origin + "/login"]);
  s.events.offline();
  s.timeout();
  assert.match(s.status.textContent, /İnternet/);
});

test("offline launch waits for connectivity without sending a request", () => {
  const s = start(false);
  assert.equal(s.button.hidden, false);
  s.events.click();
  assert.equal(s.visits.length, 0);
  s.navigator.onLine = true;
  s.events.online();
  assert.deepEqual(s.visits, [origin + "/login"]);
});

test("only the Nexus top frame sets the intro flag, only its login gets styles", () => {
  for (const [host, path, frame, seen, styled] of [
    [origin, "/login", false, true, true],
    [origin, "/login", true, false, false],
    [origin, "/workspace", false, true, false],
    [origin, "/reset-password", false, true, false],
    [origin + ".example.com", "/login", false, false, false],
    ["http://tauri.localhost", "/", false, false, false],
  ]) {
    const document = { adoptedStyleSheets: ["existing"] }, writes = [];
    const window = {};
    window.top = frame ? {} : window;
    runInNewContext(read("src/login.js"), {
      window, document, location: { origin: host, pathname: path },
      sessionStorage: { setItem: (...args) => writes.push(args) },
      CSSStyleSheet: class { replaceSync(css) { this.css = css; } },
    });
    assert.deepEqual(writes, seen ? [["nexus:intro:seen", "1"]] : []);
    assert.equal(document.adoptedStyleSheets[0], "existing");
    assert.equal(document.adoptedStyleSheets.length, styled ? 2 : 1);
  }
});
