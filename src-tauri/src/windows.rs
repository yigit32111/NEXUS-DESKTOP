use crate::{
    desktop,
    policy::{browser_link, navigation, research_completion, window_action},
    research,
};
use ::windows::{
    core::{Interface, BOOL, HSTRING, PWSTR},
    Foundation::Uri,
    System::Launcher,
};
use tauri::WebviewWindowBuilder;
use url::Url;
use webview2_com::{
    take_pwstr, Microsoft::Web::WebView2::Win32::ICoreWebView2NewWindowRequestedEventArgs3,
    NewWindowRequestedEventHandler, WebMessageReceivedEventHandler,
};

// Tauri's cross-platform popup event doesn't expose the user gesture or source
// frame. Check both in WebView2 before handing a clicked reference to Windows.
fn install_links(
    view: tauri::webview::PlatformWebview,
    app: tauri::AppHandle,
) -> ::windows::core::Result<()> {
    // SAFETY: with_webview invokes us on the owning UI thread. The event
    // registration belongs to this WebView's lifetime. take_pwstr frees each
    // COM-allocated string exactly once, after the corresponding call succeeds.
    unsafe {
        let webview = view.controller().CoreWebView2()?;
        let mut token = 0;
        let notifier = app.clone();
        webview.add_WebMessageReceived(
            &WebMessageReceivedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let mut uri = PWSTR::null();
                args.Source(&mut uri)?;
                let Ok(source) = Url::parse(&take_pwstr(uri)) else {
                    return Ok(());
                };
                let mut json = PWSTR::null();
                args.WebMessageAsJson(&mut json)?;
                if research_completion(&source, &take_pwstr(json)) {
                    research::completed(&notifier);
                }
                Ok(())
            })),
            &mut token,
        )?;
        webview.add_NewWindowRequested(
            &NewWindowRequestedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                args.SetHandled(true)?;
                let mut clicked = BOOL::default();
                args.IsUserInitiated(&mut clicked)?;
                let Ok(event) = args.cast::<ICoreWebView2NewWindowRequestedEventArgs3>() else {
                    return Ok(());
                };
                let mut source = PWSTR::null();
                event.OriginalSourceFrameInfo()?.Source(&mut source)?;
                let Ok(from) = Url::parse(&take_pwstr(source)) else {
                    return Ok(());
                };
                let mut uri = PWSTR::null();
                args.Uri(&mut uri)?;
                let Ok(target) = Url::parse(&take_pwstr(uri)) else {
                    return Ok(());
                };
                if let Some(action) = window_action(&from, &target, clicked.as_bool()) {
                    // Leave the WebView2 popup callback before changing the
                    // owner window or sending its new state to JavaScript.
                    let app = app.clone();
                    let action = action.to_owned();
                    tauri::async_runtime::spawn_blocking(move || desktop::dispatch(&app, &action));
                } else if browser_link(&from, &target, clicked.as_bool()) {
                    let uri = Uri::CreateUri(&HSTRING::from(target.as_str()))?;
                    Launcher::LaunchUriAsync(&uri)?;
                }
                Ok(())
            })),
            &mut token,
        )
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            desktop::dispatch(app, "show");
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            desktop::install(app.handle())?;
            let handle = app.handle().clone();
            let window = WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?
                .on_navigation(navigation)
                .initialization_script(include_str!("../../src/login.js"))
                .initialization_script(include_str!("../../src/desktop.js"))
                .initialization_script(include_str!("../../src/research.js"))
                .initialization_script(include_str!("../../src/live.js"))
                .on_page_load(|window, payload| {
                    if payload.event() == tauri::webview::PageLoadEvent::Finished {
                        let _ = desktop::refresh(&window, false);
                    }
                })
                .build()?;
            let lifecycle = app.handle().clone();
            window.on_window_event(move |event| {
                if matches!(event, tauri::WindowEvent::Resized(_)) {
                    use tauri::Manager;
                    if let Some(main) = lifecycle.get_webview_window("main") {
                        if main.is_minimized().unwrap_or(false) {
                            desktop::suspend_voice(&main);
                        }
                    }
                }
            });
            window.with_webview(move |view| {
                if install_links(view, handle).is_err() {
                    eprintln!("Nexus Desktop could not enable external links.");
                }
            })?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Nexus Desktop could not start");
}
