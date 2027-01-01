export type Turn = { question: string; answer: string; model: string; error?: string };
export type Chat = { id: string; turns: Turn[] };
export type Transcript = { role: "user" | "assistant"; content: string };
export const storageKey = "nexus.local.v1";

export function readChats(text: string): Chat[] {
  const chats: unknown = JSON.parse(text);
  if (
    !Array.isArray(chats) ||
    chats.some(
      (c) =>
        typeof c?.id !== "string" ||
        !c.id ||
        !Array.isArray(c.turns) ||
        !c.turns.length ||
        c.turns.some(
          (t: Turn) =>
            !t ||
            typeof t.question !== "string" ||
            typeof t.answer !== "string" ||
            typeof t.model !== "string" ||
            (t.error !== undefined && typeof t.error !== "string"),
        ),
    ) ||
    new Set(chats.map((c) => c.id)).size !== chats.length
  )
    throw Error("history");
  return chats;
}

// The UI keeps all turns. Only whole, completed pairs enter the model context.
export function context(turns: Turn[], question: string): Transcript[] {
  const size = (text: string) => new TextEncoder().encode(text).length;
  let left = 256 * 1024 - size(question);
  const result: Transcript[] = [{ role: "user", content: question }];
  for (let i = turns.length - 1; i >= 0 && result.length < 31; i--) {
    const turn = turns[i];
    if (turn.error || !turn.answer.trim()) continue;
    left -= size(turn.question) + size(turn.answer);
    if (left < 0) break;
    result.unshift({ role: "user", content: turn.question }, { role: "assistant", content: turn.answer });
  }
  return result;
}

export function matches(chat: Chat, query: string) {
  const key = query.trim().toLocaleLowerCase("tr");
  return (
    !key ||
    chat.turns.some((t) => [t.question, t.answer].some((s) => s.toLocaleLowerCase("tr").includes(key)))
  );
}
