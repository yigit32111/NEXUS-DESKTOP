use crate::policy::{browser_link, navigation};
use ::windows::{
    core::{Interface, BOOL, HSTRING, PWSTR},
    Foundation::Uri,
    System::Launcher,
};
use tauri::{Manager, WebviewWindowBuilder};
use url::Url;
use webview2_com::{
    take_pwstr, Microsoft::Web::WebView2::Win32::ICoreWebView2NewWindowRequestedEventArgs3,
    NewWindowRequestedEventHandler,
};

// Tauri's cross-platform popup event doesn't expose the user gesture or source
// frame. Check both in WebView2 before handing a clicked reference to Windows.
fn install_links(view: tauri::webview::PlatformWebview) -> ::windows::core::Result<()> {
    // SAFETY: with_webview invokes us on the owning UI thread. The event
    // registration belongs to this WebView's lifetime. take_pwstr frees each
    // COM-allocated string exactly once, after the corresponding call succeeds.
    unsafe {
        let webview = view.controller().CoreWebView2()?;
        let mut token = 0;
        webview.add_NewWindowRequested(
            &NewWindowRequestedEventHandler::create(Box::new(|_, args| {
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
                if browser_link(&from, &target, clicked.as_bool()) {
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
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .setup(|app| {
            let window = WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?
                .on_navigation(navigation)
                .initialization_script(include_str!("../../src/login.js"))
                .build()?;
            window.with_webview(|view| {
                if install_links(view).is_err() {
                    eprintln!("Nexus Desktop could not enable external links.");
                }
            })?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Nexus Desktop could not start");
}
