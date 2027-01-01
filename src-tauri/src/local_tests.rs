use super::*;
use std::{
    io::{Read, Write},
    net::TcpListener,
    thread,
};

#[test]
fn frames_can_split_inside_utf8_and_never_emit_thinking() {
    let bytes = concat!(
        "{\"message\":{\"thinking\":\"private\"},\"done\":false}\n",
        "{\"message\":{\"content\":\"İyi \"},\"done\":false}\r\n",
        "{\"message\":{\"content\":\"günler 👋\"},\"done\":true}\n",
    )
    .as_bytes();
    for width in 1..=bytes.len() {
        let mut reply = Reply::default();
        let mut rendered = String::new();
        let mut done = false;
        for part in bytes.chunks(width) {
            done = reply
                .feed(part, &mut |piece| {
                    rendered.push_str(&piece);
                    Ok(())
                })
                .unwrap();
        }
        assert!(done);
        assert_eq!(rendered, "İyi günler 👋");
        assert_eq!(reply.text, rendered);
    }
}

#[test]
fn errors_and_missing_final_frame_are_not_success() {
    let mut reply = Reply::default();
    assert!(!reply.feed(b"{\"done\":false}\n", &mut |_| Ok(())).unwrap());
    for bytes in [
        b"not json\n".as_slice(),
        b"{\"error\":\"internal\"}\n",
        b"{\"done\":true}\n",
        &vec![b' '; MAX_LINE + 1],
    ] {
        assert!(Reply::default().feed(bytes, &mut |_| Ok(())).is_err());
    }
}

#[test]
fn only_text_conversations_and_local_model_names() {
    for name in [
        "",
        "gpt:cloud",
        "atlas-cloud:latest",
        "../x",
        "https://host",
        "a?host",
        "x\n",
    ] {
        assert!(!acceptable_name(name));
    }
    assert!(acceptable_name("org/qwen3:1.7b"));
    assert!(remote(&json!({"remote_model":"a"})));
    assert!(validate(&[]).is_err());
    assert!(validate(&[Message {
        role: "system".into(),
        content: "s".into()
    }])
    .is_err());
    assert!(validate(&[Message {
        role: "user".into(),
        content: "X".repeat(MAX_TEXT + 1)
    }])
    .is_err());
}

#[test]
fn stale_stop_cannot_cancel_a_new_turn() {
    let state = Generation::default();
    let mut rx = state.begin(1).unwrap();
    assert!(state.begin(2).is_err());
    state.stop(Some(1));
    assert_eq!(rx.try_recv(), Ok(()));
    let mut next = state.begin(2).unwrap();
    state.stop(Some(1));
    assert_eq!(next.try_recv(), Err(oneshot::error::TryRecvError::Empty));
    state.stop(None);
    assert_eq!(next.try_recv(), Ok(()));
}

#[tokio::test]
async fn only_send_messages_after_local_metadata_validation() {
    for cloud in [true, false] {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let mut client = Ollama::new();
        client.origin = format!("http://{}", listener.local_addr().unwrap());
        let server = thread::spawn(move || {
            let mut replies = vec![
                (
                    "GET /api/tags",
                    r#"{"models":[{"name":"sample"},{"name":"cloud:latest"}]}"#,
                ),
                (
                    "POST /api/show",
                    if cloud {
                        r#"{"model_info":{},"remote_host":"https://example.test"}"#
                    } else {
                        r#"{"model_info":{},"capabilities":["completion"]}"#
                    },
                ),
            ];
            if !cloud {
                replies.push((
                    "POST /api/chat",
                    r#"{"message":{"content":"Merhaba"},"done":true}"#,
                ));
            }
            for (path, reply) in replies {
                let (mut conn, _) = listener.accept().unwrap();
                conn.set_read_timeout(Some(Duration::from_secs(4))).unwrap();
                let mut buf = Vec::new();
                let mut block = [0; 2048];
                loop {
                    let n = conn.read(&mut block).unwrap();
                    assert!(n > 0);
                    buf.extend_from_slice(&block[..n]);
                    if let Some((headers, body)) =
                        String::from_utf8_lossy(&buf).split_once("\r\n\r\n")
                    {
                        let size = headers
                            .to_ascii_lowercase()
                            .lines()
                            .find_map(|h| h.strip_prefix("content-length: ")?.parse::<usize>().ok())
                            .unwrap_or(0);
                        if body.len() < size {
                            continue;
                        }
                        assert!(headers.starts_with(path));
                        assert_eq!(body.contains("PRIVATE"), path.ends_with("chat"));
                        break;
                    }
                }
                write!(
                    conn,
                    "HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}",
                    reply.len(),
                    reply
                )
                .unwrap();
            }
        });
        let user = Message {
            role: "user".into(),
            content: "PRIVATE".into(),
        };
        let result = client.chat("sample", &[user], |_| Ok(())).await;
        server.join().unwrap();
        if cloud {
            assert!(result.unwrap_err().starts_with("Yerel sohbet"));
        } else {
            assert_eq!(result.unwrap(), "Merhaba");
        }
    }
}
