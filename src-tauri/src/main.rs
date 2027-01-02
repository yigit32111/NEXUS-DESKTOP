#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
mod desktop;
#[cfg(any(windows, test))]
mod layout;
#[cfg(any(windows, test))]
mod policy;
#[cfg(windows)]
mod research;
#[cfg(windows)]
mod windows;

#[cfg(windows)]
fn main() {
    windows::run();
}

#[cfg(not(windows))]
fn main() {
    eprintln!("Nexus Desktop preview requires Windows 11.");
    std::process::exit(1);
}
