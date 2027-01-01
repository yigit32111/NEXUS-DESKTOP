import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readChats, matches, context } from "../src/chat.ts";

const turn = { question: "İstanbul", answer: "Türkiye", model: "sample:latest" };
const chat = { id: "x", turns: [turn] };

test("only complete answers inform future requests", () => {
  assert.deepEqual(context([turn, { ...turn, error: "stopped" }], "next"), [
    { role: "user", content: "İstanbul" },
    { role: "assistant", content: "Türkiye" },
    { role: "user", content: "next" },
  ]);
});
test("limits apply to full pairs and utf8 bytes", () => {
  assert.equal(context(Array(17).fill(turn), "test").length, 31);
  assert.equal(context([turn, { ...turn, answer: "ü".repeat(140000) }], "test").length, 1);
});
test("history handles Turkish case and rejects malformed or duplicate records", () => {
  assert.ok(matches(chat, "istanbul"));
  assert.ok(matches(chat, "TÜRKİYE"));
  assert.deepEqual(readChats(JSON.stringify([chat])), [chat]);
  for (const data of [[chat, chat], [null], [{ id: "x", turns: [{}] }], {}]) {
    assert.throws(() => readChats(JSON.stringify(data)));
  }
});
test("native commands are local to the bundled main window", () => {
  const conf = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
  assert.deepEqual(conf.app.security.capabilities, ["local-desktop"]);
  assert.ok(conf.app.security.csp.includes("frame-src 'none'"));
  const cap = JSON.parse(readFileSync("src-tauri/capabilities/local-desktop.json", "utf8"));
  assert.equal(cap.remote, undefined);
  assert.deepEqual(cap.windows, ["main"]);
  assert.deepEqual(cap.permissions, [
    "allow-available-models",
    "allow-send-message",
    "allow-stop-generation",
    "allow-open-cloud",
  ]);
});
