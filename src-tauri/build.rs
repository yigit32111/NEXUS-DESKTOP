fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
            tauri_build::AppManifest::new().commands(&[
                "available_models",
                "send_message",
                "stop_generation",
                "open_cloud",
            ]),
        ))
        .expect("could not build the Windows resources");
    }
}
