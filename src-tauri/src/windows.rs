use crate::local::{Generation, Message, Ollama, Result};
use crate::policy::{cloud_origin, CLOUD};
use tauri::{
    ipc::Channel, webview::NewWindowResponse, AppHandle, Manager, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

fn trusted(window: &WebviewWindow) -> Result<()> {
    if window.label() == "main" {
        Ok(())
    } else {
        Err("Bu pencere yetkili değil.")
    }
}

#[tauri::command]
async fn available_models(
    window: WebviewWindow,
    service: State<'_, Ollama>,
) -> Result<Vec<String>> {
    trusted(&window)?;
    service.models().await
}

#[tauri::command]
async fn send_message(
    window: WebviewWindow,
    service: State<'_, Ollama>,
    active: State<'_, Generation>,
    id: u32,
    model: String,
    messages: Vec<Message>,
    delta: Channel<String>,
) -> Result<String> {
    trusted(&window)?;
    let cancelled = active.begin(id)?;
    let result = tokio::select! {
        biased;
        _ = cancelled => Err("Yanıt durduruldu."),
        reply = service.chat(&model, &messages, |text| delta.send(text).map_err(|_| "Pencere kapandı.")) => reply,
    };
    active.stop(Some(id));
    result
}

#[tauri::command]
fn stop_generation(window: WebviewWindow, active: State<'_, Generation>, id: u32) -> Result<()> {
    trusted(&window)?;
    active.stop(Some(id));
    Ok(())
}

fn focus(window: &WebviewWindow) -> Result<()> {
    window
        .unminimize()
        .and_then(|_| window.show())
        .and_then(|_| window.set_focus())
        .map_err(|_| "Pencere açılamadı.")
}

#[tauri::command]
async fn open_cloud(window: WebviewWindow, app: AppHandle) -> Result<()> {
    trusted(&window)?;
    if let Some(cloud) = app.get_webview_window("cloud") {
        return focus(&cloud);
    }
    // Separate unprivileged WebView2 surface. Never forward local chat or credentials.
    WebviewWindowBuilder::new(
        &app,
        "cloud",
        WebviewUrl::External(CLOUD.parse().expect("Nexus URL")),
    )
    .title("Nexus Bulut")
    .inner_size(1200.0, 800.0)
    .min_inner_size(760.0, 560.0)
    .center()
    .disable_drag_drop_handler()
    .on_navigation(cloud_origin)
    .on_new_window(|_, _| NewWindowResponse::Deny)
    .build()
    .map(|_| ())
    .map_err(|_| "Nexus Bulut penceresi açılamadı.")
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app
                .get_webview_window("main")
                .or_else(|| app.get_webview_window("cloud"))
            {
                let _ = focus(&window);
            }
        }))
        .manage(Ollama::new())
        .manage(Generation::default())
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
                window.state::<Generation>().stop(None);
            }
        })
        .invoke_handler(tauri::generate_handler![
            available_models,
            send_message,
            stop_generation,
            open_cloud
        ])
        .run(tauri::generate_context!())
        .expect("Nexus Desktop could not start");
}
