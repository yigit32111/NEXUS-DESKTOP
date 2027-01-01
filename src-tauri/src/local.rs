use reqwest::{redirect, Client, Response};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{sync::Mutex, time::Duration};
use tokio::sync::oneshot;

pub type Result<T> = std::result::Result<T, &'static str>;
const UNAVAILABLE: &str = "Ollama yanıt vermiyor. Uygulamayı başlatıp yeniden dene.";
const INVALID: &str = "Ollama yanıtı okunamadı.";
const LIMIT: &str = "Yanıt boyut sınırını aştı.";
const MAX_TEXT: usize = 256 * 1024;
const MAX_LINE: usize = 128 * 1024;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Message {
    role: String,
    content: String,
}

fn validate(messages: &[Message]) -> Result<()> {
    if messages.is_empty()
        || messages.len() > 31
        || messages.len() % 2 == 0
        || messages.iter().enumerate().any(|(i, m)| {
            m.role != if i % 2 == 0 { "user" } else { "assistant" } || m.content.trim().is_empty()
        })
        || messages.iter().map(|m| m.content.len()).sum::<usize>() > MAX_TEXT
    {
        return Err("Mesaj sırası geçersiz veya sohbet çok uzun. Yeni bir sohbet başlat.");
    }
    Ok(())
}

fn acceptable_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 160
        && !name.to_ascii_lowercase().contains("cloud")
        && !name.contains("..")
        && !name.contains("//")
        && !name.contains(":/")
        && !name.starts_with('/')
        && name
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-_./:".contains(&c))
}

fn remote(data: &Value) -> bool {
    ["remote_host", "remote_model"].iter().any(|k| {
        data.get(k)
            .is_some_and(|v| !v.is_null() && v.as_str() != Some(""))
    })
}

async fn read_metadata(mut response: Response) -> Result<Value> {
    if !response.status().is_success() {
        return Err("Ollama modeli doğrulayamadı. Model listesini yenile.");
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| UNAVAILABLE)? {
        if bytes.len() + chunk.len() > 4 * 1024 * 1024 {
            return Err(LIMIT);
        }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| INVALID)
}

#[derive(Default)]
struct Reply {
    line: Vec<u8>,
    text: String,
    total: usize,
}

impl Reply {
    fn feed(&mut self, chunk: &[u8], emit: &mut impl FnMut(String) -> Result<()>) -> Result<bool> {
        self.total += chunk.len();
        if self.total > 16 * 1024 * 1024 {
            return Err(LIMIT);
        }
        for part in chunk.split_inclusive(|b| *b == b'\n') {
            if self.line.len() + part.len() > MAX_LINE {
                return Err(LIMIT);
            }
            self.line.extend_from_slice(part);
            if !part.ends_with(b"\n") {
                continue;
            }
            if self.line.iter().all(u8::is_ascii_whitespace) {
                self.line.clear();
                continue;
            }
            let event: Value = serde_json::from_slice(&self.line).map_err(|_| INVALID)?;
            self.line.clear();
            if event.get("error").is_some() {
                return Err("Model yanıt üretemedi.");
            }
            if let Some(content) = event.pointer("/message/content").and_then(Value::as_str) {
                if self.text.len() + content.len() > MAX_TEXT {
                    return Err(LIMIT);
                }
                if !content.is_empty() {
                    self.text.push_str(content);
                    emit(content.to_owned())?;
                }
            }
            if event["done"] == true {
                if event["done_reason"] == "length" {
                    return Err("Model yanıt sınırına ulaştı.");
                }
                if self.text.trim().is_empty() {
                    return Err("Model boş yanıt verdi.");
                }
                return Ok(true);
            }
        }
        Ok(false)
    }
}

pub struct Ollama {
    client: Client,
    origin: String,
}

impl Ollama {
    pub fn new() -> Self {
        let client = Client::builder()
            .no_proxy()
            .redirect(redirect::Policy::none())
            .connect_timeout(Duration::from_secs(3))
            .timeout(Duration::from_secs(600))
            .build()
            .expect("local HTTP client");
        Self {
            client,
            origin: "http://127.0.0.1:11434".into(),
        }
    }

    pub async fn models(&self) -> Result<Vec<String>> {
        let response = self
            .client
            .get(format!("{}/api/tags", self.origin))
            .timeout(Duration::from_secs(5))
            .send()
            .await
            .map_err(|_| UNAVAILABLE)?;
        let value = read_metadata(response).await?;
        let mut names: Vec<_> = value["models"]
            .as_array()
            .ok_or(INVALID)?
            .iter()
            .filter(|m| !remote(m))
            .filter_map(|m| m["name"].as_str())
            .filter(|name| acceptable_name(name))
            .map(str::to_owned)
            .collect();
        names.sort();
        names.dedup();
        Ok(names)
    }

    pub async fn chat(
        &self,
        model: &str,
        messages: &[Message],
        mut emit: impl FnMut(String) -> Result<()>,
    ) -> Result<String> {
        validate(messages)?;
        if !acceptable_name(model) || !self.models().await?.iter().any(|m| m == model) {
            return Err("Bu yerel model bulunamadı. Model listesini yenile.");
        }
        // Check model metadata before sending even one character of conversation.
        let show = self
            .client
            .post(format!("{}/api/show", self.origin))
            .timeout(Duration::from_secs(10))
            .json(&json!({"model":model}))
            .send()
            .await
            .map_err(|_| UNAVAILABLE)?;
        let info = read_metadata(show).await?;
        if remote(&info)
            || !info["model_info"].is_object()
            || info
                .get("capabilities")
                .and_then(Value::as_array)
                .is_some_and(|c| !c.iter().any(|x| x == "completion"))
        {
            return Err("Yerel sohbet için bilgisayarına indirilmiş bir metin modeli seç.");
        }
        let mut response = self
            .client
            .post(format!("{}/api/chat", self.origin))
            .json(&json!({"model":model,"messages":messages,"stream":true}))
            .send()
            .await
            .map_err(|_| UNAVAILABLE)?;
        if !response.status().is_success() {
            return Err("Ollama bu isteği tamamlayamadı.");
        }
        let mut reply = Reply::default();
        while let Some(bytes) = response.chunk().await.map_err(|_| UNAVAILABLE)? {
            if reply.feed(&bytes, &mut emit)? {
                return Ok(reply.text);
            }
        }
        if reply.feed(b"\n", &mut emit)? {
            return Ok(reply.text);
        }
        Err("Bağlantı yanıt tamamlanmadan kesildi.")
    }
}

#[derive(Default)]
pub struct Generation(Mutex<Option<(u32, oneshot::Sender<()>)>>);

impl Generation {
    pub fn begin(&self, id: u32) -> Result<oneshot::Receiver<()>> {
        let mut active = self.0.lock().map_err(|_| INVALID)?;
        if active.is_some() {
            return Err("Bir yanıt hâlâ hazırlanıyor.");
        }
        let (tx, rx) = oneshot::channel();
        *active = Some((id, tx));
        Ok(rx)
    }

    pub fn stop(&self, id: Option<u32>) {
        if let Ok(mut active) = self.0.lock() {
            if active
                .as_ref()
                .is_some_and(|(current, _)| id.is_none() || id == Some(*current))
            {
                if let Some((_, tx)) = active.take() {
                    let _ = tx.send(());
                }
            }
        }
    }
}

#[cfg(test)]
#[path = "local_tests.rs"]
mod tests;
