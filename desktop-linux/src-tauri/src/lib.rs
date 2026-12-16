use tauri_plugin_character_kit::PluginConfig;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let config = PluginConfig::new("Gameia", "org.coloradostartups.gameia");
    let plugin = tauri_plugin_character_kit::init(config)
        .expect("valid character-kit plugin configuration");
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(plugin)
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
