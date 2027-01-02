use url::Url;

pub fn nexus(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str() == Some("nexus-ifn5.onrender.com")
        && url.port().is_none()
        && url.username().is_empty()
        && url.password().is_none()
}

// The packaged connection indicator is the only local document. No local APIs.
pub fn navigation(url: &Url) -> bool {
    nexus(url)
        || matches!(
            url.as_str(),
            "http://tauri.localhost/" | "https://tauri.localhost/"
        )
        || (cfg!(debug_assertions) && url.as_str() == "http://127.0.0.1:1420/")
}

// Only a real click from a Nexus frame may open a reference in the user's browser.
pub fn browser_link(source: &Url, target: &Url, clicked: bool) -> bool {
    clicked
        && nexus(source)
        && target.scheme() == "https"
        && target.has_host()
        && target.username().is_empty()
        && target.password().is_none()
}

pub fn research_completion(source: &Url, message: &str) -> bool {
    nexus(source)
        && matches!(source.path(), "/" | "/workspace")
        && message.trim() == r#"["nexus-research-done"]"#
}

// Only these window controls can be requested via a user-activated
// WebView2 popup from the authenticated workspace. No command parameters.
pub fn window_action<'a>(source: &Url, target: &'a Url, clicked: bool) -> Option<&'a str> {
    if !clicked
        || !nexus(source)
        || !matches!(source.path(), "/" | "/workspace")
        || !nexus(target)
        || target.path() != "/"
        || target.query().is_some()
    {
        return None;
    }
    let action = target.fragment()?.strip_prefix("nx-desktop-")?;
    matches!(
        action,
        "pin" | "quick" | "restore" | "left" | "right" | "hide" | "alerts"
    )
    .then_some(action)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn url(value: &str) -> Url {
        Url::parse(value).unwrap()
    }

    #[test]
    fn single_window_keeps_the_full_nexus_origin() {
        for path in [
            "/login",
            "/",
            "/workspace",
            "/plans",
            "/admin",
            "/auth/callback?next=/reset-password",
        ] {
            assert!(navigation(&url(&format!(
                "https://nexus-ifn5.onrender.com{path}"
            ))));
        }
        assert!(navigation(&url("http://tauri.localhost/")));
        assert_eq!(
            navigation(&url("http://127.0.0.1:1420/")),
            cfg!(debug_assertions)
        );
        for blocked in [
            "http://nexus-ifn5.onrender.com",
            "https://nexus-ifn5.onrender.com.other.example/",
            "https://nexus-ifn5.onrender.com@other.example",
            "https://other.example@nexus-ifn5.onrender.com/",
            "https://nexus-ifn5.onrender.com:4000",
            "http://tauri.localhost/other",
            "http://127.0.0.1:1420/settings",
            "file:///a",
            "javascript:alert(1)",
        ] {
            assert!(!navigation(&url(blocked)), "{blocked}");
        }
    }

    #[test]
    fn only_clicked_https_references_from_nexus_reach_the_browser() {
        let source = url("https://nexus-ifn5.onrender.com/");
        let target = url("https://example.org/research?q=hello#one");
        assert!(browser_link(&source, &target, true));
        assert!(!browser_link(&source, &target, false));
        assert!(!browser_link(&target, &source, true));
        for blocked in [
            "https://user@example.com",
            "file:///test",
            "javascript:alert(1)",
            "data:text/html,hello",
            "ms-settings:about",
            "http://example.com",
        ] {
            assert!(!browser_link(&source, &url(blocked), true), "{blocked}");
        }
    }

    #[test]
    fn research_event_accepts_only_the_fixed_signal_from_nexus() {
        let done = r#"["nexus-research-done"]"#;
        let main = url("https://nexus-ifn5.onrender.com/workspace");
        assert!(research_completion(&main, done));
        assert!(!research_completion(&url("https://example.org/"), done));
        assert!(!research_completion(
            &url("https://nexus-ifn5.onrender.com/login"),
            done
        ));
        assert!(!research_completion(
            &main,
            r#"["nexus-research-done","msg"]"#
        ));
        assert!(!research_completion(&main, "nexus-research-done"));
    }

    #[test]
    fn desktop_actions_require_a_workspace_click_and_exact_name() {
        let chat = url("https://nexus-ifn5.onrender.com/");
        let pin = url("https://nexus-ifn5.onrender.com/#nx-desktop-pin");
        assert_eq!(window_action(&chat, &pin, true), Some("pin"));
        assert!(window_action(&chat, &pin, false).is_none());
        assert!(window_action(&url("https://nexus-ifn5.onrender.com/login"), &pin, true).is_none());
        assert!(window_action(&url("https://example.com/"), &pin, true).is_none());
        for other in [
            "https://example.com/#nx-desktop-pin",
            "https://nexus-ifn5.onrender.com/#nx-desktop-quit",
            "https://nexus-ifn5.onrender.com/#nx-desktop-quick?cmd=1",
            "https://nexus-ifn5.onrender.com/?x=1#nx-desktop-hide",
        ] {
            assert!(window_action(&chat, &url(other), true).is_none());
        }
    }
}
