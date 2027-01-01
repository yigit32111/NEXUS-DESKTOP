use url::Url;

pub const CLOUD: &str = "https://nexus-ifn5.onrender.com/login";

pub fn cloud_origin(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str() == Some("nexus-ifn5.onrender.com")
        && url.port().is_none()
        && url.username().is_empty()
        && url.password().is_none()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn navigation_only_to_our_https_origin() {
        for accepted in [CLOUD, "https://nexus-ifn5.onrender.com/?mode=work"] {
            assert!(cloud_origin(&Url::parse(accepted).unwrap()));
        }
        for blocked in [
            "http://nexus-ifn5.onrender.com",
            "https://nexus-ifn5.onrender.com.other.example/",
            "https://nexus-ifn5.onrender.com@other.example",
            "https://other.example@nexus-ifn5.onrender.com/",
            "https://nexus-ifn5.onrender.com:4000",
            "http://tauri.localhost/",
            "file:///a",
            "javascript:alert(1)",
        ] {
            assert!(!cloud_origin(&Url::parse(blocked).unwrap()));
        }
    }
}
