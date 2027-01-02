use crate::layout::{Layout, Rect};
use crate::research::Alerts;
use std::sync::Mutex;
use tauri::{
    menu::{CheckMenuItem, MenuBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, Wry,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[derive(Default)]
struct Placement {
    mode: Layout,
    original: Option<(Rect, bool)>,
}

struct Controls {
    placement: Mutex<Placement>,
    pin: CheckMenuItem<Wry>,
    tray: bool,
    shortcut: bool,
}

pub fn show(window: &WebviewWindow) -> tauri::Result<()> {
    window.show()?;
    if window.is_minimized()? {
        window.unminimize()?;
    }
    window.set_focus()
}

fn position(window: &WebviewWindow, next: Layout, controls: &Controls) -> tauri::Result<()> {
    show(window)?;
    if window.is_fullscreen()? {
        window.set_fullscreen(false)?;
    }
    let Some(monitor) = window.current_monitor()?.or(window.primary_monitor()?) else {
        return Ok(());
    };
    let work = monitor.work_area();
    let available = Rect {
        x: work.position.x,
        y: work.position.y,
        width: work.size.width,
        height: work.size.height,
    };
    let maximized = window.is_maximized()?;
    if maximized {
        window.unmaximize()?;
    }
    let outer = window.outer_size()?;
    let inner = window.inner_size()?;
    let pos = window.outer_position()?;
    let current = Rect {
        x: pos.x,
        y: pos.y,
        width: outer.width,
        height: outer.height,
    };
    let previous = controls.placement.lock().unwrap().original;
    let (original, was_maximized) = previous.unwrap_or((current, maximized));
    let dest = next.place(available, monitor.scale_factor(), original);
    // WebView2 accepts client size and outer position, not two outer values.
    let width = dest
        .width
        .saturating_sub(outer.width.saturating_sub(inner.width));
    let height = dest
        .height
        .saturating_sub(outer.height.saturating_sub(inner.height));
    window.set_size(PhysicalSize::new(width, height))?;
    window.set_position(PhysicalPosition::new(dest.x, dest.y))?;
    if next == Layout::Normal && was_maximized {
        window.maximize()?;
    }
    *controls.placement.lock().unwrap() = Placement {
        mode: next,
        original: (next != Layout::Normal).then_some((original, was_maximized)),
    };
    Ok(())
}

pub fn refresh(window: &WebviewWindow, focus: bool) -> tauri::Result<()> {
    let Some(controls) = window.try_state::<Controls>() else {
        return Ok(());
    };
    let alerts = window.state::<Mutex<Alerts>>().lock().unwrap().enabled;
    let pinned = window.is_always_on_top()?;
    controls.pin.set_checked(pinned)?;
    let layout = controls.placement.lock().unwrap().mode.name();
    let (shortcut, tray) = (controls.shortcut, controls.tray);
    // Only fixed layout names and boolean flags cross into the renderer.
    window.eval(format!(
        "window.dispatchEvent(new CustomEvent('nexus:desktop-state',{{detail:{{layout:'{layout}',pinned:{pinned},shortcut:{shortcut},tray:{tray},alerts:{alerts},focus:{focus}}}}}));"
    ))
}

pub fn suspend_voice(window: &WebviewWindow) {
    let _ = window.eval("window.dispatchEvent(new Event('nexus:voice-suspend'))");
}

fn apply(window: &WebviewWindow, action: &str) -> tauri::Result<()> {
    let Some(controls) = window.try_state::<Controls>() else {
        return Ok(());
    };
    match action {
        "show" => show(window)?,
        "hide" => {
            suspend_voice(window);
            return if controls.tray {
                window.hide()
            } else {
                window.minimize()
            };
        }
        "alerts" => window
            .state::<Mutex<Alerts>>()
            .lock()
            .unwrap()
            .toggle(window.app_handle())?,
        "pin" => window.set_always_on_top(!window.is_always_on_top()?)?,
        "left" => position(window, Layout::Left, &controls)?,
        "right" => position(window, Layout::Right, &controls)?,
        "quick" => position(window, Layout::Quick, &controls)?,
        "restore" => position(window, Layout::Normal, &controls)?,
        _ => return Ok(()),
    }
    refresh(window, matches!(action, "show" | "quick"))
}

pub fn dispatch(app: &AppHandle, action: &str) {
    if let Some(window) = app.get_webview_window("main") {
        if apply(&window, action).is_err() {
            let _ = refresh(&window, false);
            eprintln!("Nexus Desktop window operation failed.");
        }
    }
}

fn quick_key(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let Some(controls) = app.try_state::<Controls>() else {
        return;
    };
    let quick = controls.placement.lock().unwrap().mode == Layout::Quick;
    if quick && window.is_visible().unwrap_or(false) && window.is_focused().unwrap_or(false) {
        dispatch(app, "hide");
    } else {
        dispatch(app, "quick");
    }
}

fn tray(app: &AppHandle, pin: &CheckMenuItem<Wry>, shortcut: bool) -> tauri::Result<()> {
    let menu = MenuBuilder::new(app)
        .text("show", "Nexus’u göster")
        .text(
            "quick",
            if shortcut {
                "Hızlı sohbet    Ctrl+Alt+Space"
            } else {
                "Hızlı sohbet"
            },
        )
        .separator()
        .item(pin)
        .text("left", "Sola yerleştir")
        .text("right", "Sağa yerleştir")
        .text("restore", "Önceki boyuta dön")
        .separator()
        .text("hide", "Tepsiye gizle")
        .text("quit", "Nexus’tan çık")
        .build()?;
    let mut builder = TrayIconBuilder::with_id("nexus-desktop")
        .tooltip("Nexus Desktop")
        .menu(&menu)
        .show_menu_on_left_click(false);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder
        .on_menu_event(|app, event| match event.id.as_ref() {
            "quit" => app.exit(0),
            action => dispatch(app, action),
        })
        .on_tray_icon_event(|tray, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                dispatch(tray.app_handle(), "show");
            }
        })
        .build(app)?;
    Ok(())
}

pub fn install(app: &AppHandle) -> tauri::Result<()> {
    let pin = CheckMenuItem::with_id(app, "pin", "Her zaman üstte", true, false, None::<&str>)?;
    let shortcut = app
        .global_shortcut()
        .on_shortcut("Ctrl+Alt+Space", |app, _, event| {
            if event.state == ShortcutState::Pressed {
                quick_key(app);
            }
        })
        .is_ok();
    let tray = tray(app, &pin, shortcut).is_ok();
    app.manage(Alerts::load(app));
    app.manage(Controls {
        placement: Mutex::default(),
        pin,
        tray,
        shortcut,
    });
    Ok(())
}
