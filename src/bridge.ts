import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import type { Transcript } from "./chat";

export const native = isTauri();
export const models = () => invoke<string[]>("available_models");
export const openCloud = () => invoke<void>("open_cloud");
export const stop = (id: number) => invoke<void>("stop_generation", { id });
export function chat(id: number, model: string, messages: Transcript[], append: (s: string) => void) {
  const delta = new Channel<string>(append);
  return invoke<string>("send_message", { id, model, messages, delta });
}
