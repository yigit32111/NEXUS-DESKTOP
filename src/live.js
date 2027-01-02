// Windows-only input for the existing Nexus Live screen. Live keeps ownership
// of finalization, streaming, voice playback, history and the account budget.
(() => {
  if (window !== top || location.origin !== "https://nexus-ifn5.onrender.com" ||
      !["/","/workspace"].includes(location.pathname)) return;

  const t = (tr,en) => document.documentElement.lang==="en" ? en : tr;
  const words = text => text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"")
    .replace(/[^\p{L}\p{N}]+/gu," ").trim();

  // Ignore recognizable speaker feedback, including short fragments of the
  // last sentence. A headset is preferable to relying on text matching.
  function echo(transcript, answer) {
    if (!answer || !transcript) return false;
    if ((" "+answer+" ").includes(" "+transcript+" ")) return true;
    const tokens=transcript.split(" ");
    if (tokens.length<4) return false;
    const seen=new Set(answer.split(" "));
    return tokens.filter(word=>seen.has(word)).length/tokens.length>=0.8;
  }

  function conversation(view, Native, interrupt, ended) {
    const mic=view.querySelector(".live-ctrl-btn");
    const cut=view.querySelector(".live-turn-actions button:last-child");
    const original=Object.getOwnPropertyDescriptor(window,"SpeechRecognition");
    let running=true, input=null, engine=null, started=false, retry, retryCount=0;
    let language, cursor=0, finals=[], partial="", finishing=false, rearm=false;
    let answer="", echoUntil=0, lastState=view.dataset.voiceState, commandPending=false;
    const usable=()=>running && view.isConnected && !document.hidden;
    const phase=()=>view.dataset.voiceState;
    function disconnect() {
      clearTimeout(retry);
      const old=engine;
      engine=null;
      started=false;
      if (!old) return;
      old.onstart=old.onend=old.onspeechstart=old.onresult=old.onerror=null;
      try { old.abort(); } catch { /* already ended */ }
    }
    function close(reason="") {
      if (!running) return;
      running=false;
      input=null;
      finals=[];
      answer=partial="";
      disconnect();
      if (window.SpeechRecognition === LiveInput) {
        if (original) Object.defineProperty(window,"SpeechRecognition",original);
        else delete window.SpeechRecognition;
      }
      ended(reason);
    }
    function fail(code) {
      const target=input;
      close(target?"":t("Dinleme durdu. Mikrofonu yeniden açabilirsin.","Listening stopped. You can restart the microphone."));
      if (target) target.onerror?.({error:code});
      else if (view.isConnected && !mic.classList.contains("muted")) mic.click();
    }
    function nextEngine() {
      if (!usable() || (!input && !interrupt)) return;
      // Some speech services rotate an idle connection. Never spin when a
      // service repeatedly disconnects before it has begun capturing audio.
      if (++retryCount>5) return fail("network");
      clearTimeout(retry);
      retry=setTimeout(connect,Math.min(3000,300*2**(retryCount-1)));
    }
    function finishTurn() {
      if (!usable() || !input) return;
      const target=input;
      input=null;
      finishing=false;
      rearm=!finals.length;
      finals=[];
      partial="";
      // Rotate occasionally at a turn boundary so the service doesn't
      // accumulate an entire long conversation in one result list.
      const rotate=engine && cursor>=64;
      if (!interrupt || rearm || rotate) disconnect();
      target.onend?.();
      if (rotate && interrupt && !rearm) nextEngine();
    }
    function control(text) {
      // Turkish speech services sometimes spell the wake word phonetically.
      text=text.replace(/^neksus /,"nexus ");
      const mute=/^nexus (sessize al|mikrofonu kapat|mute|stummschalten)$/.test(text);
      const end=/^nexus (gorusmeyi bitir|sohbeti bitir|end call|gesprach beenden)$/.test(text);
      if (!mute && !end) return false;
      commandPending=true;
      const button=end ? view.querySelector(".live-end-btn") : mic;
      close();
      button?.click();
      return true;
    }
    function result(event) {
      if (!usable() || commandPending) return;
      retryCount=0;
      const accepted=[];
      const interim=[];
      for (let i=cursor;i<event.results.length;i++) {
        const row=event.results[i];
        const text=row[0]?.transcript?.trim();
        if (row.isFinal) cursor++;
        if (!text) continue;
        const normal=words(text);
        if (!normal) continue;
        if ((!input || performance.now()<echoUntil) && echo(normal,answer)) continue;
        if (row.isFinal && control(normal)) return;
        if (row.isFinal) accepted.push(text);
        else interim.push(text);
      }
      const hypothesis=interim.join(" ");
      if (!input) {
        if (!interrupt || !["thinking","speaking"].includes(phase()) || cut.disabled) return;
        // Wait for a meaningful hypothesis rather than interrupting on a
        // noise event. Keep the very same recognizer for the first words.
        if (!accepted.length && words(hypothesis).length<4) return;
        cut.click();
        if (!input || !usable()) return;
      }
      partial=hypothesis;
      if (!accepted.length && !partial) return;
      finals.push(...accepted);
      const results=finals.map(transcript=>({isFinal:true,0:{transcript}}));
      if (partial) results.push({isFinal:false,0:{transcript:partial}});
      input.onresult?.({results});
    }
    function connect() {
      retry=undefined;
      if (!usable() || engine || (!input && !interrupt)) return;
      clearTimeout(retry);
      let rec;
      try { rec=new Native(); } catch { return fail("audio-capture"); }
      engine=rec;
      cursor=0;
      rec.lang=language;
      rec.continuous=true;
      rec.interimResults=true;
      rec.maxAlternatives=1;
      const current=()=>engine===rec && usable();
      let began;
      rec.onstart=()=>{
        if (!current()) return;
        began=performance.now();
        started=true;
        input?.ready();
      };
      rec.onspeechstart=()=>{if(current())input?.onspeechstart?.();};
      rec.onresult=event=>{if(current())result(event);};
      const restart=()=>{
        if (!current()) return;
        if (started && performance.now()-began>2500) retryCount=0;
        disconnect();
        if (finishing) finishTurn();
        if (usable() && !rearm) nextEngine();
      };
      rec.onerror=event=>{
        if (!current()) return;
        if (event.error==="no-speech") restart();
        else fail(event.error);
      };
      rec.onend=restart;
      try { rec.start(); } catch (error) { fail(error.name); }
    }

    // Only during a user-started Live session, adapt its per-turn Web Speech
    // lifecycle to one continuous recognizer. No change to normal dictation.
    class LiveInput {
      constructor() {
        if (!usable() || input || !view.contains(mic)) return new Native();
      }
      ready() {
        if (this.active || input!==this) return;
        this.active=true;
        this.onstart?.();
      }
      start() {
        if (!usable()) return;
        language=this.lang;
        input=this;
        rearm=false;
        partial="";
        finals=[];
        if (started) this.ready();
        else if (!engine) connect();
      }
      stop() {
        if (input!==this || !usable() || finishing) return;
        if (partial && engine) {
          // Request a final result for an explicit send or the Live deadline.
          finishing=true;
          try { engine.stop(); } catch { fail("audio-capture"); }
        } else finishTurn();
      }
      abort() {
        if (input===this) close();
      }
    }
    Object.defineProperty(window,"SpeechRecognition",{configurable:true,writable:true,value:LiveInput});
    return {
      close,
      sync() {
        if (!usable()) {close();return;}
        const state=phase();
        if (state==="speaking" || state==="thinking") {
          const reply=view.querySelector(".live-ai-caption")?.textContent;
          if (reply) answer=words(reply);
        }
        if (state===lastState) return;
        if (lastState==="speaking") echoUntil=performance.now()+1200;
        lastState=state;
        if (state==="muted") {
          // The 45 s Live watchdog ended a silent turn. Never restart after
          // mute, a permission error, an API failure, or an explicit close.
          if (rearm && mic.classList.contains("muted")) {
            rearm=false;
            mic.click();
          } else close();
        }
      },
    };
  }

  function mount(view) {
    const mic=view.querySelector(".live-ctrl-btn");
    const settings=view.querySelector(".live-voice-settings");
    const actions=view.querySelector(".live-turn-actions");
    const stage=view.querySelector(".live-stage");
    if (!mic || !settings || !actions?.querySelector("button:last-child") || !stage) return;
    const controls=document.createElement("div");
    controls.className="nx-live-options";
    controls.innerHTML='<label><input type="checkbox" checked>'+t("Sürekli konuşma","Continuous conversation")+'</label>'+
      '<label><input type="checkbox" checked>'+t("Sesle araya gir","Interrupt by speaking")+'</label>'+
      '<button type="button" aria-expanded="false">'+t("Ses ayarları","Voice settings")+'</button>'+
      '<p aria-live="polite"></p>';
    const [continuous,interrupt]=controls.querySelectorAll("input");
    const toggle=controls.querySelector("button");
    toggle.onclick=()=>{
      const open=view.toggleAttribute("data-nx-settings");
      toggle.setAttribute("aria-expanded",String(open));
      if (open) settings.scrollIntoView({block:"nearest"});
    };
    const description=controls.querySelector("p");
    const badge=document.createElement("div");
    badge.className="nx-live-pill";
    badge.innerHTML='<i></i>'+t("Sürekli görüşme","Hands-free")+'<time>00:00</time>';
    const recent=document.createElement("p");
    recent.className="nx-live-recent";
    recent.hidden=true;
    const caption=view.querySelector(".live-caption-panel");
    caption?.append(recent);
    stage.prepend(badge);
    settings.before(controls);
    let session, timer, began;
    const describe=()=>{
      interrupt.disabled=!continuous.checked || Boolean(session);
      description.textContent=!continuous.checked ? t("Standart Nexus Live.","Standard Nexus Live.") :
        session ? t("“Nexus sessize al” veya “Nexus görüşmeyi bitir” diyebilirsin.",
          "Say “Nexus mute” or “Nexus end call”.") :
        interrupt.checked ? t("Mikrofon, Nexus konuşurken de açık kalır. Durakladığında sözlerin gönderilir. Yankıyı azaltmak için kulaklık kullan.",
          "The mic stays on while Nexus speaks. Your words are sent at pauses. Use headphones to reduce echo.") :
        t("Durakladığında sözlerin gönderilir. Yanıt bitince Nexus tekrar dinler.",
          "Your words are sent at pauses. Listening resumes after each reply.");
    };
    continuous.onchange=interrupt.onchange=describe;
    describe();
    function ended(reason) {
      clearInterval(timer);
      session=null;
      view.removeAttribute("data-nx-conversation");
      continuous.disabled=false;
      recent.textContent="";
      recent.hidden=true;
      describe();
      if (reason) description.textContent=reason;
    }
    const tick=()=>{
      const secs=Math.floor((Date.now()-began)/1000);
      const two=n=>String(n).padStart(2,"0");
      badge.querySelector("time").textContent=two(Math.floor(secs/60))+":"+two(secs%60);
    };
    function click(event) {
      const button=event.target.closest?.("button");
      if (!button) return;
      if (button.matches(".live-close,.live-end-btn,.live-replay") ||
          (button===mic && !mic.classList.contains("muted"))) {
        session?.close();
        return;
      }
      if (button!==mic || !event.isTrusted || !continuous.checked || session || document.hidden) return;
      const Native=window.SpeechRecognition||window.webkitSpeechRecognition;
      if (!Native) return;
      try {session=conversation(view,Native,interrupt.checked,ended);}
      catch {ended(t("Standart sesli görüşme kullanılacak.","Using standard voice chat."));return;}
      continuous.disabled=true;
      view.setAttribute("data-nx-conversation","");
      began=Date.now();
      tick();
      timer=setInterval(tick,1000);
      describe();
    }
    function suspend() {
      session?.close();
      if (!mic.classList.contains("muted") && view.isConnected) mic.click();
    }
    function sync() {
      const active=view.dataset.voiceState!=="muted";
      // Hide only the duplicate start hint, never a service/permission error.
      caption?.toggleAttribute("data-nx-intro",!active &&
        caption.querySelector(".live-ai-caption")?.textContent==="Başlamak için mikrofonu aç." &&
        !caption.querySelector("[role=status],.live-user-caption"));
      continuous.disabled=active || Boolean(session);
      interrupt.disabled=active || !continuous.checked || Boolean(session);
      if (!session) return;
      const state=view.dataset.voiceState;
      if (state==="thinking" || state==="speaking") {
        const last=view.querySelector(".live-ai-caption")?.textContent;
        if (last && last!==recent.textContent) recent.textContent=last;
      }
      const visible=state==="listening" && recent.textContent && !view.querySelector(".live-user-caption");
      recent.hidden=!visible;
      session.sync();
    }
    const observer=new MutationObserver(sync);
    observer.observe(view,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["data-voice-state"]});
    sync();
    view.addEventListener("click",click,true);
    return {
      view,suspend,
      destroy() {
        observer.disconnect();
        view.removeEventListener("click",click,true);
        session?.close();
        controls.remove();recent.remove();badge.remove();
      },
    };
  }

  const style=new CSSStyleSheet();
  style.replaceSync(
    '.nx-live-options{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px;padding:12px 15px;border-radius:16px;background:var(--panel);border:1px solid var(--line)}'+
    '.nx-live-options label{display:flex;align-items:center;gap:8px;font:600 13px/1.4 "Segoe UI",sans-serif;cursor:pointer}'+
    '.nx-live-options input{margin:0;accent-color:var(--accent);width:16px;height:16px}'+
    '.nx-live-options button{background:var(--panel-2);border:1px solid var(--line);border-radius:10px;color:var(--text);font-size:12px;padding:8px 11px;cursor:pointer}'+
    '.nx-live-options button[aria-expanded=true]{border-color:var(--accent)}'+
    '.nx-live-options button:after{content:" ▾"}.nx-live-options button[aria-expanded=true]:after{content:" ▴"}'+
    '.nx-live-options p{color:var(--muted);margin:0;width:100%;font-size:12px;line-height:1.45}'+
    '.nx-live-pill{display:none;align-items:center;gap:9px;padding:7px 14px;border:1px solid var(--line);border-radius:99px;font:600 13px "Segoe UI",sans-serif;background:var(--panel)}'+
    '.nx-live-pill i{height:8px;width:8px;border-radius:50%;background:var(--green,#48d299)}'+
    '.nx-live-pill time{color:var(--muted);font-variant-numeric:tabular-nums}'+
    '.live-v21[data-nx-conversation] .nx-live-pill{display:inline-flex}'+
    '.live-v21:has(.nx-live-options):not([data-nx-settings]) .live-voice-settings,.live-v21[data-voice-state=muted]:has(.nx-live-options) :is(.live-turn-actions,[data-nx-intro]){display:none}'+
    '.live-v21[data-nx-conversation] :is(.live-badge,.live-voice-settings,.nx-live-options label,.nx-live-options button){display:none}'+
    '.live-v21[data-nx-conversation] .nx-live-options{border:none;background:none;padding:2px;text-align:center}'+
    '.live-v21[data-nx-conversation] .live-caption-panel:has(.nx-live-recent:not([hidden])) :is(.live-caption-empty,.live-caption-turn){display:none}'+
    '.nx-live-recent{color:var(--text);font-size:14px;line-height:1.55;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}'+
    '.live-v21:has(.nx-live-options) .live-voice-center{padding-block:14px;gap:14px}'+
    '.live-v21:has(.nx-live-options) .live-orb.muted{width:clamp(80px,12vh,120px)}'+
    '@media(max-height:760px){.live-v21:has(.nx-live-options) .live-voice-center{gap:8px}.live-v21:has(.nx-live-options) .live-stage{gap:5px}.live-v21:has(.nx-live-options) .live-orb{width:96px}.live-v21:has(.nx-live-options) .live-bottom{gap:6px}}'+
    '@media(max-height:620px){.live-v21:has(.nx-live-options) :is(.live-guidance,.live-badge,.live-caption-panel:has(.live-caption-empty):not(:has(.live-caption-turn,[role=status],.nx-live-recent:not([hidden])))){display:none}.live-v21:has(.nx-live-options) .live-voice-center{padding:4px 0 10px}.live-v21:has(.nx-live-options) .live-orb{width:76px}}'+
    '@media(max-height:540px){.live-v21[data-nx-conversation] .live-orb{display:none}.live-v21[data-nx-conversation] .live-caption-panel{min-height:70px;max-height:100px;gap:6px;padding:10px}}'
  );
  document.adoptedStyleSheets=[...document.adoptedStyleSheets,style];
  let live;
  function syncModal() {
    if (live?.view.isConnected) return;
    live?.destroy();
    const view=document.querySelector("main.nexus-app .live-voice-overlay[data-voice-state]");
    live=view ? mount(view) : null;
  }
  new MutationObserver(syncModal).observe(document,{childList:true,subtree:true});
  syncModal();
  window.addEventListener("pagehide",()=>live?.suspend());
  window.addEventListener("nexus:voice-suspend",()=>live?.suspend());
  document.addEventListener("visibilitychange",()=>{ if (document.hidden) live?.suspend(); });
})();
