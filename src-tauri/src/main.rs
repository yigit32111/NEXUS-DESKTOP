#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(any(windows, test))]
mod local;
#[cfg(any(windows, test))]
mod policy;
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
