use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, UserAttentionType};
use windows::{
    core::HSTRING,
    Data::Xml::Dom::XmlDocument,
    UI::Notifications::{NotificationSetting, ToastNotification, ToastNotificationManager},
};

// No title, question, file name, answer or URL comes from the renderer.
const TOAST: &str = r#"<toast><visual><binding template="ToastGeneric"><text>Nexus Desktop</text><text>Araştırma tamamlandı. Sonucu Nexus’ta görebilirsin.</text></binding></visual></toast>"#;

#[derive(Default)]
pub struct Alerts {
    pub enabled: bool,
    last: Option<Instant>,
}

impl Alerts {
    pub fn load(app: &AppHandle) -> Mutex<Self> {
        let muted = app
            .path()
            .app_config_dir()
            .is_ok_and(|dir| dir.join("mute-research").exists());
        Mutex::new(Self {
            enabled: !muted,
            last: None,
        })
    }
    pub fn toggle(&mut self, app: &AppHandle) -> tauri::Result<()> {
        let dir = app.path().app_config_dir()?;
        if self.enabled {
            std::fs::create_dir_all(&dir)?;
            std::fs::write(dir.join("mute-research"), b"")?;
        } else if let Err(error) = std::fs::remove_file(dir.join("mute-research")) {
            if error.kind() != std::io::ErrorKind::NotFound {
                return Err(error.into());
            }
        }
        self.enabled = !self.enabled;
        Ok(())
    }

    fn accept(&mut self, now: Instant) -> bool {
        if !self.enabled
            || self
                .last
                .is_some_and(|last| now.duration_since(last) < Duration::from_secs(10))
        {
            return false;
        }
        self.last = Some(now);
        true
    }
}

fn toast(app: &AppHandle) -> windows::core::Result<()> {
    let notifier = ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(
        app.config().identifier.as_str(),
    ))?;
    // Respect notification preferences in Windows.
    if notifier.Setting()? != NotificationSetting::Enabled {
        return Ok(());
    }
    let xml = XmlDocument::new()?;
    xml.LoadXml(&HSTRING::from(TOAST))?;
    let notification = ToastNotification::CreateToastNotification(&xml)?;
    notifier.Show(&notification)
}

pub fn completed(app: &AppHandle) {
    let alerts = app.state::<Mutex<Alerts>>();
    if !alerts.lock().unwrap().accept(Instant::now()) {
        return;
    }
    if toast(app).is_err() {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.request_user_attention(Some(UserAttentionType::Informational));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn muted_and_duplicate_events_do_not_alert() {
        let mut alerts = Alerts::default();
        let now = Instant::now();
        assert!(!alerts.accept(now));
        alerts.enabled = true;
        assert!(alerts.accept(now));
        assert!(!alerts.accept(now + Duration::from_secs(9)));
        assert!(alerts.accept(now + Duration::from_secs(11)));
    }
}
