// Observe only visible workspace state transitions. No request interception,
// background polling, chat text or identifiers sent to the desktop process.
(() => {
  if (window !== top || location.origin !== "https://nexus-ifn5.onrender.com" ||
      !["/", "/workspace"].includes(location.pathname)) return;

  let enabled = false;
  let run, turn;
  function complete(start) {
    if (performance.now() - start < 10_000) return;
    window.chrome?.webview?.postMessage(["nexus-research-done"]);
  }
  function check() {
    const app = document.querySelector("main.nexus-app[data-area]");
    if (!enabled || !app) { run = turn = null; return; }

    // In WorkRun, completion replaces the running section with its edit
    // button. A stopped or failed run stays in the section for retry.
    const card = app.querySelector(".nx-inline .nx-run:has(.nx-search-options)");
    const running = card?.querySelector(':scope > ol[aria-live]')?.textContent.match(/·\s*(Running|Çalışıyor)/);
    if (run && (run.card !== card || !running)) {
      if (!run.card.isConnected && run.parent.isConnected &&
          run.parent.querySelector(":scope > button.nx-close")) complete(run.start);
      run = null;
    }
    if (running && !run) run = { card, parent: card.parentElement, start: performance.now() };

    // A conversation may do its own research instead of opening WorkRun.
    // Require a fresh, finished, cited answer in the same conversation.
    const busy = app.querySelector(".composer-send .stop-button");
    if (!turn && !busy) return;
    const chat = app.querySelector(".chat-list-item.active");
    if (busy) {
      if (!turn) turn = { start: performance.now(), chat,
        previous: new Set(app.querySelectorAll(".message-row.assistant .web-source-chevron")) };
      if (turn.chat !== chat) turn.cancelled = true;
      return;
    }
    const last = [...app.querySelectorAll(".message-row.assistant")].at(-1);
    const sources = last?.querySelector(".web-source-chevron");
    if (!turn.cancelled && chat === turn.chat && sources && !turn.previous.has(sources) &&
        last.querySelector(".message-toolbar") && !last.querySelector(".refine-pills[role=status],.typing-caret")) {
      complete(turn.start);
    }
    turn = null;
  }
  const observer = new MutationObserver(check);
  window.addEventListener("nexus:desktop-state", event => {
    if (typeof event.detail?.alerts !== "boolean") return;
    enabled = event.detail.alerts;
    if (enabled) observer.observe(document, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:["class"]});
    else observer.disconnect();
    check();
  });
  document.addEventListener("click", event => {
    if (turn && event.target.closest?.(".composer-send .stop-button")) turn.cancelled = true;
  }, true);
  window.addEventListener("pagehide", () => { run = turn = null; });
})();
