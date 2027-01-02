// Runs only in the Windows WebView. Everything attaches to the existing
// authenticated workspace; there is no parallel account or message store.
(() => {
  if (window !== window.top || location.origin !== "https://nexus-ifn5.onrender.com" ||
      !["/", "/workspace"].includes(location.pathname)) return;

  const t = (tr, en) => document.documentElement.lang === "en" ? en : tr;
  const native = {layout:"restore", pinned:false, shortcut:false, tray:false};
  const icons = {
    desktop: "M4 4h16a2 2 0 0 1 2 2v10H2V6a2 2 0 0 1 2-2ZM9 20h6m-3-4v4",
    quick: "M3 5h18v14H3z M12 11h6v5h-6z",
    left: "M3 5h18v14H3z M12 5v14 M7.5 9v6",
    right: "M3 5h18v14H3z M12 5v14 M16.5 9v6",
    restore: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
    pin: "m14 3 7 7-3 1-4 5-1 4-9-9 4-1 5-4zM9 15l-6 6",
    focus: "M8 3H4v4m12-4h4v4M8 21H4v-4m12 4h4v-4M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    capture: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    file: "M9 12 15 6a2 2 0 0 1 3 3L9 18a4 4 0 1 1-6-6l9-9a6 6 0 0 1 9 8L11 21",
    hide: "M3 14v5h18v-5M12 3v12m-5-5 5 5 5-5",
    close: "m6 6 12 12M6 18 18 6",
  };
  const icon = name => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;

  let current;
  window.addEventListener("nexus:desktop-state", ({detail}) => {
    Object.assign(native, detail);
    current?.update(detail.focus);
  });

  function mount(app, header) {
    const controller = new AbortController();
    const listen = (node, event, fn, capture=false) =>
      node.addEventListener(event, fn, {signal:controller.signal, capture});
    const composer = () => app.querySelector(".composer-box textarea");
    const work = () => app.dataset.area === "work";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "nx-pc-trigger";
    trigger.setAttribute("aria-haspopup","dialog");
    trigger.setAttribute("aria-keyshortcuts","Control+Shift+D");
    header.insertBefore(trigger, header.querySelector(".topbar-context"));

    const dock = document.createElement("div");
    dock.className = "nx-pc-dock";
    dock.setAttribute("role","group");
    header.closest(".main-area").append(dock);

    const panel = document.createElement("dialog");
    panel.className = "nx-pc-panel";
    panel.setAttribute("aria-labelledby","nx-pc-title");
    document.body.append(panel);
    let focused = false;
    let pending = null;
    let captureId = null;
    let stream;
    function update(focusInput=false) {
      const text = focused ? t("Odaktan çık","Exit focus") : t("Masaüstü","Desktop");
      trigger.innerHTML = icon(focused ? "focus" : "desktop") + `<span>${text}</span>`;
      trigger.title = text + " · Ctrl+Shift+D";
      trigger.setAttribute("aria-label",text);
      trigger.setAttribute("aria-expanded",String(panel.open));
      trigger.classList.toggle("nx-active",native.pinned || focused);
      app.toggleAttribute("data-nx-focus",focused);
      app.toggleAttribute("data-nx-quick",native.layout === "quick");
      dock.setAttribute("aria-label", t("Hızlı sohbet araçları","Quick chat tools"));
      dock.innerHTML = row("pin",t("Üstte tut","Pin")) + row("capture",t("Ekran","Screen"))
        + row("file",t("Dosya","File")) + row("restore",t("Geri dön","Restore"));
      dock.querySelector('[data-pc="pin"]').setAttribute("aria-pressed", String(native.pinned));
      if (focusInput && !document.querySelector("dialog[open], [aria-modal=true]")) composer()?.focus();
    }

    function show(title, body) {
      panel.innerHTML = `<div class="nx-pc-heading">${icon("desktop")}<h2 id="nx-pc-title">${title}</h2>
        <button type="button" data-pc="close" aria-label="${t("Kapat","Close")}">${icon("close")}</button></div>${body}`;
      if (!panel.open) panel.showModal();
      trigger.setAttribute("aria-expanded","true");
    }
    function close() {
      pending = null;
      panel.close();
      panel.replaceChildren();
      trigger.setAttribute("aria-expanded","false");
    }
    function row(id, label, hint="") {
      return `<button type="button" data-pc="${id}">${icon(id)}${label}${hint}</button>`;
    }
    const key = label => `<kbd>${label}</kbd>`;
    function menu() {
      const layouts = [["quick",t("Hızlı","Quick")],["left",t("Sol","Left")],
        ["right",t("Sağ","Right")],["restore",t("Normal","Restore")]];
      const toggle = active => `<i class="nx-pc-toggle ${active?"on":""}" aria-hidden="true"></i>`;
      show(t("Masaüstü","Desktop"),`
        <div class="nx-pc-layouts">${layouts.map(([id,label]) => row(id,label)).join("")}</div>
        <div class="nx-pc-list">
          ${row("pin",t("Her zaman üstte","Always on top"),toggle(native.pinned))}
          ${row("focus",t("Odak modu","Focus mode"),key("Ctrl ⇧ F")+toggle(focused))}
          <hr>
          ${row("capture",t("Ekran görüntüsü ekle","Attach screenshot"), key("Ctrl ⇧ S"))}
          ${row("file",t("Dosya ekle","Attach files"))}
          ${row("hide",native.tray ? t("Tepsiye gizle","Hide to tray") : t("Simge durumuna küçült","Minimize"))}
        </div>
        <footer>${native.shortcut ? t("Hızlı sohbet","Quick chat")+key("Ctrl + Alt + Space") :
          t("Hızlı sohbet kısayolu kullanılamıyor.","Quick chat shortcut unavailable.")}</footer>`);
      for (const [id] of layouts) panel.querySelector(`[data-pc="${id}"]`).setAttribute("aria-pressed",String(native.layout===id));
      panel.querySelector('[data-pc="pin"]').setAttribute("aria-pressed",String(native.pinned));
      panel.querySelector('[data-pc="focus"]').setAttribute("aria-pressed",String(focused));
    }
    function toggleFocus() {
      close();
      focused = !focused;
      update(true);
    }
    function notice(message) {
      show(t("Dosya ekle","Attach files"),`<p>${message}</p>`);
    }
    function ready() {
      return app.isConnected && trigger.isConnected && work() && composer() && !composer().disabled &&
        !document.querySelector('dialog[open]:not(.nx-pc-panel), [aria-modal="true"]') &&
        !composer().closest("[inert]");
    }
    function attach(files) {
      const input = app.querySelector('.composer-box input[type="file"]');
      if (!ready() || !input) return notice(t("Çalışma alanı hazır olduğunda tekrar dene.","Try again when Work is ready."));
      const dt = new DataTransfer();
      for (const file of files) dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event("change",{bubbles:true}));
      composer()?.focus();
    }
    // Let the web app check the subscription and select its own Work chat.
    // An attachment only reaches the existing file input after that succeeds.
    function requestWork(next) {
      pending = next;
      show(t("Çalışma modu","Work mode"),`
        <p>${t("Dosya ve ekran görüntüsü eklemek için Çalışma moduna geçmen gerekiyor.",
          "Switch to Work to add files and screenshots.")}</p>
        <div class="nx-pc-actions"><button data-pc="close">${t("Vazgeç","Cancel")}</button>
        <button data-pc="switch">${t("Çalışma’ya geç","Switch to Work")}</button></div>`);
    }
    function changeArea() {
      const next = pending;
      close();
      const button = app.querySelector('.main-area [role="group"]:is([aria-label="Çalışma alanı seçimi"],[aria-label="Workspace area"]) button:last-child');
      if (!button || button.disabled) return notice(t("Çalışma moduna geçip tekrar dene.","Switch to Work and try again."));
      button.click();
      requestAnimationFrame(() => {
        if (!ready()) return;
        if (next.files) attach(next.files);
        else {
          // Screen and file pickers require a fresh click after changing area.
          const screen = next.id === "capture";
          show(t("Çalışma modu","Work mode"), `
            <p>${screen ? t("Paylaşmak istediğin ekranı veya pencereyi seç. Önce bir önizleme göreceksin.",
              "Select a screen or window. You will see a preview first.") :
              t("Dosyaların mesaj taslağına eklenecek.","Your files will be added to the draft.")}</p>
            <div class="nx-pc-actions"><button data-pc="close">${t("Vazgeç","Cancel")}</button>
              ${screen ? row("capture",t("Ekran seç","Choose screen")) : row("file",t("Dosya seç","Choose files"))}</div>`);
        }
      });
    }

    function stopCapture() {
      stream?.getTracks().forEach(track => track.stop());
      stream = null;
      captureId = null;
    }
    async function capture() {
      if (captureId || !ready()) return;
      const id = captureId = Symbol();
      const video = document.createElement("video");
      const canvas = document.createElement("canvas");
      try {
        // One frame of the user-selected surface. Never record audio or
        // start background capture. Stop tracks before opening the preview.
        const selected = await navigator.mediaDevices.getDisplayMedia({video:true, audio:false});
        if (id !== captureId) {
          selected.getTracks().forEach(track => track.stop());
          return;
        }
        stream = selected;
        if (!ready()) return;
        video.muted = true;
        video.srcObject = stream;
        let timer;
        try {
          await Promise.race([video.play(),new Promise((_, reject) => {timer=setTimeout(reject,5000);})]);
          if (!video.videoWidth || !video.videoHeight) throw Error("No video frame");
          const ratio = Math.min(1, 2400 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth*ratio);
          canvas.height = Math.round(video.videoHeight*ratio);
          canvas.getContext("2d").drawImage(video,0,0,canvas.width,canvas.height);
        } finally { clearTimeout(timer); }
      } catch (err) {
        if (id === captureId && app.isConnected && err?.name!=="AbortError") notice(t(
          "Görüntü alınmadı. Windows’ta Win + Shift + S ile bir alan seçip mesaj kutusuna Ctrl + V ile yapıştırabilirsin.",
          "No screenshot captured. Select a region with Win + Shift + S and paste with Ctrl + V."));
        return;
      } finally {
        if (id === captureId) stopCapture();
        video.srcObject = null;
      }
      if (!ready() || !canvas.width || !canvas.height) return;
      pending = {canvas};
      show(t("Ekran görüntüsü","Screenshot"),`
        <div class="nx-pc-preview"></div>
        <p>${t("Göndermeden önce özel bilgileri kontrol et. Görüntü yalnızca taslağa eklenecek.",
          "Check for private information. The screenshot will only be attached to your draft.")}</p>
        <div class="nx-pc-actions"><button data-pc="close">${t("Vazgeç","Cancel")}</button>
        <button data-pc="attach">${t("Taslağa ekle","Add to draft")}</button></div>`);
      panel.querySelector(".nx-pc-preview").append(canvas);
    }
    function run(id) {
      if (id==="switch") return changeArea();
      if (id==="focus") return toggleFocus();
      const preview = pending?.canvas;
      close();
      if (id==="attach" && preview) {
        preview.toBlob(blob => {
          if (blob && ready()) attach([new File([blob],"nexus-screenshot.jpg",{type:blob.type})]);
        },"image/jpeg",.94);
      } else if (id==="file" || id==="capture") {
        if (!work()) return requestWork({id});
        if (!ready()) return notice(t("Devam eden işlemin tamamlanmasını bekle.","Wait for the current task to finish."));
        if (id==="file") app.querySelector('.composer-box input[type="file"]')?.click();
        else void capture();
      } else if (["quick","restore","right","left","pin","hide"].includes(id)) {
        // WebView2 consumes only a fixed, user-activated window action. No
        // Tauri command permissions are delegated to the remote document.
        window.open(location.origin + "/#nx-desktop-" + id, "_blank", "noopener,noreferrer");
      }
    }
    listen(trigger,"click",() => focused ? toggleFocus() : menu());
    listen(dock,"click",event => {
      const action = event.target.closest("button[data-pc]");
      if (action && event.isTrusted) run(action.dataset.pc);
    });
    listen(panel,"click",event => {
      const action = event.target.closest("button[data-pc]");
      if (action && event.isTrusted) run(action.dataset.pc);
      else if (event.target===panel) {
        const rect=panel.getBoundingClientRect();
        if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) close();
      }
    });
    listen(panel,"cancel",event=>{event.preventDefault();close();});
    listen(window,"pagehide",()=>{stopCapture();close();});
    listen(document,"keydown",event=>{
      if (event.repeat || event.isComposing || !event.isTrusted || event.altKey || event.metaKey) return;
      if (document.querySelector('dialog[open]:not(.nx-pc-panel), [aria-modal="true"]')) return;
      if (event.key==="Escape" && focused && !panel.open) return toggleFocus();
      if (!event.ctrlKey || !event.shiftKey || !["KeyD","KeyF","KeyS"].includes(event.code)) return;
      event.preventDefault();
      event.stopPropagation();
      if (panel.open) return close();
      if (event.code==="KeyD") menu();
      if (event.code==="KeyF") toggleFocus();
      if (event.code==="KeyS") run("capture");
    },true);
    // Native drag/drop in Work already goes through the web file validator.
    // In Chat, offer to use Work instead of discarding the user's drop.
    listen(app,"drop",event=>{
      if (work() || !event.dataTransfer?.files.length || panel.open || !event.isTrusted) return;
      event.preventDefault();
      event.stopPropagation();
      requestWork({files:Array.from(event.dataTransfer.files)});
    },true);
    update();
    return {app,trigger,update,destroy(){
      controller.abort();
      stopCapture();
      close();
      panel.remove();
      dock.remove();
      trigger.remove();
      app.removeAttribute("data-nx-focus");
      app.removeAttribute("data-nx-quick");
    }};
  }

  function sync() {
    if (current?.trigger.isConnected) return;
    current?.destroy();
    current = null;
    const app = document.querySelector("main.nexus-app[data-area]");
    const header = app?.querySelector(".main-area header.topbar");
    if (header) current = mount(app,header);
  }

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .nexus-app .topbar .nx-pc-trigger {
      flex:none;display:inline-flex;gap:7px;align-items:center;justify-content:center;
      padding:0 11px;height:36px;border-radius:12px;cursor:pointer;
      font-weight:600;font-size:12px;background:var(--panel-2);color:var(--text);border:1px solid var(--line)
    }
    .nexus-app .topbar .nx-pc-trigger svg {color:var(--accent);width:17px}
    .nexus-app .topbar .nx-pc-trigger:is(:hover,.nx-active,[aria-expanded="true"]) {
      color:var(--accent);background:color-mix(in srgb,var(--accent) 9%, var(--panel));
      border-color:color-mix(in srgb,var(--accent) 45%, var(--line))
    }
    .nexus-app[data-nx-focus] .sidebar:not(.mobile-open),
    .nexus-app[data-nx-focus] :is(.topbar-search,.topbar-context),
    .nexus-app:is([data-nx-focus],[data-nx-quick]) :is(.nexus-home-actions,.prompt-grid,.welcome-foot) {display:none!important}
    .nexus-app[data-nx-focus] .topbar .topbar-right {margin-left:auto}
    .nexus-app[data-nx-quick] .welcome-panel .nexus-hero-mark img {width:76px}
    .nexus-app .nx-pc-dock {display:none}
    @media(max-width:820px) {
      .nexus-app[data-nx-quick] .nexus-mobile-nav {display:none!important}
      .nexus-app[data-nx-quick] .nx-pc-dock {
        order:3;flex:none;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;
        border-top:1px solid var(--line);padding:6px 10px;background:var(--panel)
      }
      .nx-pc-dock button {
        display:flex;align-items:center;justify-content:center;gap:6px;color:var(--muted);
        padding:8px 0;border-radius:9px;background:transparent;border:0;cursor:pointer;
        font-size:12px;font-weight:600;min-height:34px
      }
      .nx-pc-dock button svg {width:16px;height:16px}
      .nx-pc-dock button:is(:hover,[aria-pressed="true"]) {background:var(--panel-2);color:var(--accent)}
    }
    @media(max-width:1290px){
      .nexus-app .topbar .nx-pc-trigger {padding:0;width:36px}
      .nx-pc-trigger span {display:none}
    }
    @media(max-width:1160px){
      .nexus-app .topbar-search {display:none!important}
      .nexus-app .topbar .topbar-right {margin-left:auto}
    }
    @media(max-width:690px){
      .nexus-app .topbar {overflow-x:auto;scrollbar-width:thin}
      .nexus-app .topbar .topbar-right {min-width:max-content}
      .nexus-app .topbar .model-switcher-btn {max-width:110px}
      .nexus-app .topbar .topbar-context {display:none}
    }
    @media(max-width:510px){
      .nexus-app .topbar .topbar-right .model-switcher-btn {width:48px}
      .nexus-app .topbar .model-switcher-btn>span:not(.model-brand) {display:none}
      .nexus-app .topbar .icon-button {width:35px;min-width:35px}
    }
    .nx-pc-panel {
      box-sizing:border-box;width:min(414px,calc(100vw - 24px));max-height:calc(100dvh - 28px);
      overflow-y:auto;overscroll-behavior:contain;padding:20px;border-radius:22px;
      border:1px solid var(--line,#393939);background:var(--panel,#141414);
      color:var(--text,#fafafa);box-shadow:0 28px 90px #0008;
      font:500 14px/1.45 "Manrope Variable","Segoe UI",system-ui,sans-serif;
      margin:auto;scrollbar-width:thin
    }
    .nx-pc-panel::backdrop {background:#0009;backdrop-filter:blur(5px)}
    .nx-pc-panel button {display:flex;align-items:center;gap:12px;background:transparent;color:inherit;
      font:inherit;cursor:pointer;border:1px solid transparent;border-radius:11px;min-height:42px;padding:8px 11px}
    .nx-pc-panel button:hover {background:var(--panel-2,#252525);border-color:var(--line,#343434)}
    .nx-pc-panel button:focus-visible, .nx-pc-trigger:focus-visible {outline:2px solid var(--accent,#ffd500);outline-offset:1px}
    .nx-pc-panel .nx-pc-heading {display:flex;gap:10px;align-items:center}
    .nx-pc-heading>svg {color:var(--accent,#ffd500);width:22px;height:22px}
    .nx-pc-panel h2 {font-weight:700;font-size:19px;letter-spacing:-.03em;margin:0}
    .nx-pc-heading button {padding:5px;min-height:32px;margin-left:auto;color:var(--muted,#bbb)}
    .nx-pc-layouts {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:17px 0 12px}
    .nx-pc-layouts button {flex-direction:column;font-size:12px;font-weight:600;gap:7px;
      background:var(--panel-2,#202020);border-color:var(--line,#333);padding:12px 4px}
    .nx-pc-layouts svg {width:24px;height:24px}
    .nx-pc-layouts button:is(:hover,[aria-pressed="true"]) {color:var(--accent,#ffd500);background:color-mix(in srgb,var(--accent,#ffd500) 8%,var(--panel,#161616));border-color:color-mix(in srgb,var(--accent,#ffd500) 44%,transparent)}
    .nx-pc-panel .nx-pc-list {display:grid;gap:3px}
    .nx-pc-list svg{color:var(--muted,#bbb)}
    .nx-pc-panel hr {border:0;border-top:1px solid var(--line,#333);margin:6px 0}
    .nx-pc-panel kbd {margin-left:auto;font:500 11px/1.5 "Segoe UI",sans-serif;color:var(--muted,#bbb);letter-spacing:.02em}
    .nx-pc-panel footer {display:flex;align-items:center;font-size:12px;color:var(--muted,#bbb);padding:14px 10px 0;border-top:1px solid var(--line,#333);margin-top:10px}
    .nx-pc-toggle {margin-left:auto;width:32px;height:19px;border-radius:18px;display:flex;align-items:center;background:#7778}
    .nx-pc-toggle::before {content:"";width:13px;height:13px;background:white;margin:0 3px;border-radius:50%}
    kbd+.nx-pc-toggle {margin-left:0}
    .nx-pc-toggle.on {background:var(--accent,#ffd500);justify-content:flex-end}
    .nx-pc-toggle.on::before {background:#141414}
    .nx-pc-panel p {color:var(--muted,#ccc);font-size:14px;line-height:1.6;margin:16px 0 8px}
    .nx-pc-panel:has(.nx-pc-preview) {width:min(620px,calc(100vw - 24px))}
    .nx-pc-preview canvas {display:block;max-width:100%;max-height:48dvh;margin:16px auto 0;border-radius:10px}
    .nx-pc-actions {margin-top:18px;display:flex;justify-content:flex-end;gap:9px}
    .nx-pc-actions button:last-child {background:var(--accent,#ffd500);color:#111;font-weight:700;padding-inline:16px}
    @media(prefers-reduced-motion:no-preference){
      .nx-pc-panel[open] {animation:nx-pc-in 155ms ease-out}
      @keyframes nx-pc-in {from{opacity:0;transform:translateY(6px) scale(.985)}}
    }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets,sheet];

  const observer = new MutationObserver(sync);
  function start() {
    observer.observe(document.body,{childList:true,subtree:true});
    sync();
    new MutationObserver(()=>current?.update()).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  }
  if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
