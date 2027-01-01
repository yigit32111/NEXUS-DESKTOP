import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  Cloud,
  CodeXml,
  Copy,
  Cpu,
  ListChecks,
  MessageSquare,
  Monitor,
  NotebookPen,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Square,
  Trash2,
  X,
} from "lucide-react";
import * as bridge from "./bridge";
import { context, matches, readChats, storageKey, type Chat, type Turn } from "./chat";
import { Orbit } from "./Orbit";

function load() {
  try {
    const raw = localStorage.getItem(storageKey);
    return { chats: readChats(raw ?? "[]"), remember: raw !== null, warning: "" };
  } catch {
    return {
      chats: [],
      remember: false,
      warning: "Kayıtlı sohbetlere erişilemedi. Geçmiş bu oturumda kapalı.",
    };
  }
}

function CopyText({ text }: { text: string }) {
  const [state, set] = useState("");
  return (
    <button
      className="copy"
      title="Kopyala"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set("Kopyalandı");
        } catch {
          set("Kopyalanamadı");
        }
        setTimeout(() => set(""), 1800);
      }}
    >
      {state === "Kopyalandı" ? <Check /> : <Copy />}
      {state || "Kopyala"}
    </button>
  );
}

const presets = [
  { icon: NotebookPen, title: "Yazı yaz", value: "Şu konuda kısa ve anlaşılır bir metin yaz: " },
  { icon: CodeXml, title: "Kod geliştir", value: "Şu kodu incele ve nasıl geliştirebileceğimi göster:\n" },
  { icon: ListChecks, title: "Plan oluştur", value: "Şu hedef için haftalık bir plan oluştur: " },
];

function Transcript({ turns, partial, retry }: { turns: Turn[]; partial: boolean; retry: () => void }) {
  return (
    <div className="transcript">
      {turns.map((turn, i) => {
        const last = i === turns.length - 1;
        const live = partial && last;
        return (
          <article key={i}>
            <div className="question">{turn.question}</div>
            <div className="byline">
              <img src="/nexus.svg" alt="" />
              Nexus <span>{turn.model}</span>
            </div>
            {live ? (
              <div className="stream">
                {turn.answer || "Yanıt hazırlanıyor"}
                <i />
              </div>
            ) : (
              <div className="markdown">
                <Markdown skipHtml disallowedElements={["img", "a"]} unwrapDisallowed>
                  {turn.answer}
                </Markdown>
              </div>
            )}
            {turn.error && (
              <div role="status" className="fault">
                {turn.error}
              </div>
            )}
            <div className="actions">
              {turn.answer && !live && <CopyText text={turn.answer} />}
              {last && turn.error && !live && (
                <button onClick={retry}>
                  <RefreshCw />
                  Tekrar dene
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    el.current?.showModal();
  }, []);
  return (
    <dialog ref={el} aria-label={title} onCancel={close}>
      <div className="modal-head">
        <h2>{title}</h2>
        <button aria-label="Kapat" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function App() {
  const [initial] = useState(load);
  const [chats, setChats] = useState(initial.chats);
  const [remember, setRemember] = useState(initial.remember);
  const [warning, warn] = useState(initial.warning);
  const [current, select] = useState("");
  const [query, search] = useState("");
  const [side, setSide] = useState(true);
  const [drafts, write] = useState<Record<string, string>>({});
  const draft = drafts[current] ?? "";
  const edit = (text: string) => write((d) => ({ ...d, [current]: text }));
  const [models, updateModels] = useState<string[]>([]);
  const [model, pick] = useState("");
  const [checking, check] = useState(true);
  const [reason, explain] = useState("");
  const [dialog, show] = useState<"setup" | "settings" | "delete" | "clear" | null>(null);
  const [pending, setPending] = useState<(Turn & { retry: boolean }) | null>(null);
  const [stopping, setStopping] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const finder = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLElement>(null);
  const follow = useRef(true);
  const live = useRef<number | null>(null);
  const request = useRef(0);
  const active = chats.find((c) => c.id === current);
  const turns = active?.turns ?? [];
  const visible = chats.filter((c) => matches(c, query));

  function save(next: Chat[], enabled = remember) {
    setChats(next);
    if (!enabled) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      warn("Sohbetler kaydedilemedi. Bu oturumdaki değişiklikler kapanınca kaybolabilir.");
    }
  }
  async function refresh() {
    check(true);
    try {
      const list = bridge.native ? await bridge.models() : [];
      updateModels(list);
      pick((m) => (list.includes(m) ? m : (list[0] ?? "")));
      explain(
        bridge.native
          ? "İndirilmiş yerel model bulunamadı."
          : "Yerel modeller Windows uygulamasında çalışır.",
      );
      if (list.length) show(null);
    } catch (e) {
      pick("");
      updateModels([]);
      explain(String(e));
    } finally {
      check(false);
    }
  }
  async function cloud() {
    if (!bridge.native) {
      window.open("https://nexus-ifn5.onrender.com/login", "_blank", "noopener,noreferrer");
      return;
    }
    try {
      await bridge.openCloud();
    } catch {
      warn("Nexus Bulut açılamadı. Bağlantını kontrol edip tekrar dene.");
    }
  }
  function switchChat(id: string) {
    if (live.current !== null) return;
    select(id);
    search("");
    follow.current = true;
    requestAnimationFrame(() => input.current?.focus());
  }
  function newChat() {
    if (!model && !current) {
      show("setup");
      return;
    }
    switchChat("");
  }

  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dialog || !event.ctrlKey || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSide(true);
        requestAnimationFrame(() => finder.current?.focus());
      }
      if (event.key.toLowerCase() === "n" && live.current === null) {
        event.preventDefault();
        newChat();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    const el = body.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [pending, current, chats]);

  async function submit(retry = false) {
    if (!model) {
      show("setup");
      return;
    }
    const question = retry ? turns.at(-1)?.question : draft.trim();
    if (!question || !model || live.current !== null || checking) return;
    const prior = retry ? turns.slice(0, -1) : turns;
    const id = ++request.current;
    live.current = id;
    follow.current = true;
    const chatId = current || crypto.randomUUID();
    const turn = { question, model, answer: "" } as Turn;
    if (!retry) edit("");
    select(chatId);
    search("");
    setPending({ ...turn, retry });
    try {
      turn.answer = await bridge.chat(id, model, context(prior, question), (piece) => {
        if (live.current !== id) return;
        turn.answer += piece;
        setPending({ ...turn, retry });
      });
    } catch (e) {
      turn.error = String(e);
    } finally {
      live.current = null;
      save([{ id: chatId, turns: [...prior, turn] }, ...chats.filter((c) => c.id !== chatId)]);
      setPending(null);
      setStopping(false);
      requestAnimationFrame(() => input.current?.focus());
    }
  }

  async function cancel() {
    const id = live.current;
    if (id === null) return;
    setStopping(true);
    try {
      await bridge.stop(id);
    } catch {
      warn("Yanıt durdurulamadı.");
      setStopping(false);
    }
  }

  function forget(all: boolean) {
    const next = all ? [] : chats.filter((c) => c.id !== current);
    try {
      if (all) localStorage.removeItem(storageKey);
      else if (remember) localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      show(null);
      warn("Tarayıcı deposuna erişilemedi. Silme işlemi tamamlanmadı.");
      return;
    }
    if (all) setRemember(false);
    setChats(next);
    write((prev) => {
      const copy = { ...prev };
      delete copy[current];
      return all ? {} : copy;
    });
    switchChat("");
    show(null);
  }

  const ready = Boolean(model);
  const busy = Boolean(pending);
  const empty = !turns.length && !busy;
  return (
    <div className="shell">
      {side && (
        <aside>
          <div className="brand">
            <img src="/nexus.svg" alt="" />
            Nexus <small>Desktop</small>
          </div>
          <button className="new" onClick={newChat} disabled={busy}>
            <Plus />
            Yeni sohbet<kbd>Ctrl N</kbd>
          </button>
          <label className="search">
            <Search />
            <input
              ref={finder}
              value={query}
              onChange={(e) => search(e.target.value)}
              aria-label="Sohbetlerde ara"
              placeholder="Sohbetlerde ara"
            />
            {query ? (
              <button aria-label="Aramayı temizle" onClick={() => search("")}>
                <X />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </label>
          <h3>{query ? "Arama sonuçları" : remember ? "Yerel geçmiş" : "Bu oturum"}</h3>
          <nav>
            {!visible.length && (
              <p>{query ? "Eşleşen sohbet yok." : "Yerel sohbetlerin burada görünecek."}</p>
            )}
            {visible.map((chat) => (
              <button
                key={chat.id}
                className={current === chat.id ? "selected" : ""}
                disabled={busy}
                onClick={() => switchChat(chat.id)}
                title={chat.turns[0].question}
              >
                <MessageSquare />
                <span>{chat.turns[0].question}</span>
              </button>
            ))}
          </nav>
          <div className="bottom">
            <button onClick={() => show("setup")}>
              <Cpu />
              Yerel modeller
              <span className={ready ? "dot on" : "dot"} />
            </button>
            <button onClick={() => show("settings")}>
              <Settings />
              Ayarlar
            </button>
          </div>
        </aside>
      )}
      <main>
        <header>
          <button
            title={side ? "Kenar çubuğunu gizle" : "Kenar çubuğunu aç"}
            onClick={() => setSide(!side)}
          >
            <PanelLeft />
          </button>
          <div className="separator" />
          <strong>{active?.turns[0].question || "Yerel sohbet"}</strong>
          {active && (
            <button title="Sohbeti sil" disabled={busy} onClick={() => show("delete")}>
              <Trash2 />
            </button>
          )}
          <button className="cloud" onClick={cloud}>
            <Cloud />
            Nexus Bulut
            <ArrowUpRight />
          </button>
        </header>
        {warning && (
          <div role="alert">
            {warning}
            <button onClick={() => warn("")} aria-label="Bildirimi kapat">
              <X />
            </button>
          </div>
        )}
        <section
          ref={body}
          className={empty ? "welcome" : "scroll"}
          onScroll={(e) => {
            const el = e.currentTarget;
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 84;
          }}
        >
          {empty ? (
            <div className="intro">
              <Orbit />
              <h1>{ready ? "Nasıl yardımcı olabilirim?" : "Nexus’a hoş geldin"}</h1>
              <p>
                {checking
                  ? "Yerel modeller aranıyor…"
                  : ready
                    ? "Bu sohbet bilgisayarında seçtiğin modelle çalışır."
                    : "Hesabınla devam et veya bilgisayarında bir model çalıştır."}
              </p>
              {!checking &&
                (ready ? (
                  <div className="ideas">
                    {presets.map(({ icon: Icon, title, value }) => (
                      <button
                        key={title}
                        onClick={() => {
                          edit(value);
                          input.current?.focus();
                        }}
                      >
                        <Icon />
                        {title}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="choices">
                    <button onClick={cloud}>
                      <Cloud />
                      <div>
                        <b>Nexus Bulut</b>
                        <span>Hesabını ve sohbetlerini aç</span>
                      </div>
                      <ArrowUpRight />
                    </button>
                    <button onClick={() => show("setup")}>
                      <Cpu />
                      <div>
                        <b>Yerel model kur</b>
                        <span>Ollama ile bu cihazda çalış</span>
                      </div>
                      <ArrowUpRight />
                    </button>
                  </div>
                ))}
            </div>
          ) : (
            <Transcript
              turns={pending ? [...(pending.retry ? turns.slice(0, -1) : turns), pending] : turns}
              partial={busy}
              retry={() => void submit(true)}
            />
          )}
        </section>
        {ready ? (
          <footer>
            <div className="composer">
              <textarea
                rows={1}
                ref={input}
                aria-label="Mesaj"
                maxLength={16000}
                placeholder="Nexus’a bir mesaj yaz…"
                value={draft}
                onChange={(e) => edit(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void submit();
                  }
                }}
              />
              <div className="bar">
                <label className="model">
                  <span className="dot on" />
                  <select
                    aria-label="Yerel model"
                    disabled={busy || checking}
                    value={model}
                    onChange={(e) => pick(e.target.value)}
                  >
                    {models.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
                {busy ? (
                  <button className="send" title="Durdur" onClick={cancel} disabled={stopping}>
                    <Square fill="currentColor" />
                  </button>
                ) : (
                  <button
                    className="send"
                    title="Gönder"
                    onClick={() => void submit()}
                    disabled={!draft.trim() || checking}
                  >
                    <ArrowUp />
                  </button>
                )}
              </div>
            </div>
            <small>
              {remember
                ? "Sohbetler bu cihazda saklanıyor."
                : "Geçmiş kapalı. Yerel sohbetler pencere kapanınca silinir."}
            </small>
          </footer>
        ) : (
          <div className="offline">
            <Monitor />
            {checking ? "Ollama kontrol ediliyor" : reason}
            <button disabled={checking} onClick={refresh} title="Modelleri yenile">
              <RefreshCw />
            </button>
          </div>
        )}
      </main>
      {dialog === "setup" && (
        <Modal title="Yerel modeller" close={() => show(null)}>
          <p>{ready ? "Kullanılabilir modeller" : reason}</p>
          {ready && (
            <ul>
              {models.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          <ol>
            <li>
              Windows için Ollama’yı <b>ollama.com/download</b> adresinden kur ve aç.
            </li>
            <li>
              PowerShell’de bir sohbet modeli indir. Örnek komut
              <div className="command">
                <code>ollama pull qwen3:1.7b</code>
                <CopyText text="ollama pull qwen3:1.7b" />
              </div>
            </li>
            <li>Listeyi yenile ve mesaj kutusundan modelini seç.</li>
          </ol>
          <p>
            Yerel istekler 127.0.0.1:11434 adresindeki Ollama’ya gider. Nexus Bulut ayrı bir pencerede
            çalışır.
          </p>
          <button className="yellow" disabled={checking || busy} onClick={refresh}>
            <RefreshCw />
            {checking ? "Aranıyor…" : "Listeyi yenile"}
          </button>
        </Modal>
      )}
      {dialog === "settings" && (
        <Modal title="Ayarlar" close={() => show(null)}>
          <label className="toggle">
            <input
              type="checkbox"
              disabled={busy}
              checked={remember}
              onChange={(e) => {
                if (!e.target.checked) {
                  show("clear");
                  return;
                }
                try {
                  localStorage.setItem(storageKey, JSON.stringify(chats));
                  setRemember(true);
                } catch {
                  warn("Geçmiş açılamadı.");
                  show(null);
                }
              }}
            />
            Yerel sohbetleri bu cihazda sakla
          </label>
          <p>
            Bu seçenek açıkken mevcut ve yeni yerel sohbetler Windows profilinde düz metin olarak saklanır.
            Nexus hesabına yüklenmez.
          </p>
          <button disabled={busy} onClick={() => show("clear")}>
            <Trash2 />
            Yerel geçmişi temizle
          </button>
          <p className="version">Nexus Desktop · 0.1.0 Önizleme</p>
        </Modal>
      )}
      {(dialog === "delete" || dialog === "clear") && (
        <Modal
          title={dialog === "delete" ? "Sohbet silinsin mi?" : "Yerel geçmiş temizlensin mi?"}
          close={() => show(null)}
        >
          <p>
            {dialog === "delete"
              ? "Bu yerel sohbet kalıcı olarak silinecek."
              : "Tüm yerel sohbetler ve taslaklar silinecek. Cihazda saklama kapatılacak."}{" "}
            Bulut sohbetlerin etkilenmez.
          </p>
          <div className="confirm">
            <button onClick={() => show(null)}>Vazgeç</button>
            <button className="danger" onClick={() => forget(dialog === "clear")}>
              Sil
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
