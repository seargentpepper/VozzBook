pub mod cache;
pub mod cover;
pub mod engines;
pub mod error;
pub mod ingest;
pub mod ipc;
pub mod muxer;
pub mod timeline;

pub use error::AppError;

/// Entry point for the Tauri desktop application runtime.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = ipc::specta_builder();

    #[cfg(debug_assertions)]
    {
        let bindings_path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .map(|root| root.join("src").join("ipc").join("bindings.ts"));
        if let Some(path) = bindings_path {
            let _ = builder.export(specta_typescript::Typescript::default(), path);
        }
    }

    let state = match ipc::AppState::initialize() {
        Ok(s) => s,
        Err(err) => {
            eprintln!("Error inicializando AppState: {err}");
            return;
        }
    };

    if let Err(err) = tauri::Builder::default()
        .manage(state)
        .invoke_handler(builder.invoke_handler())
        .setup(move |app| {
            builder.mount_events(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
    {
        eprintln!("Error ejecutando VozzBook Studio: {err}");
    }
}
