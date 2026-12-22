#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Enveloppe Windows : stockage SQLite, fichiers de sauvegarde et exports.
//! Aucune clé ni donnée déchiffrée n'est écrite ici : le chiffrement a lieu dans l'interface partagée.
mod db;
mod files;

use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{ipc::Request, Manager, State};

struct App {
    db: Mutex<rusqlite::Connection>,
    dir: PathBuf,
}

fn text(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[tauri::command(async)]
fn db_query(app: State<App>, sql: String, params: Vec<serde_json::Value>) -> Result<Vec<serde_json::Value>, String> {
    let c = app.db.lock().map_err(text)?;
    db::query(&c, &sql, &params).map_err(text)
}

#[tauri::command(async)]
fn db_batch(app: State<App>, statements: Vec<(String, Vec<serde_json::Value>)>) -> Result<(), String> {
    let mut c = app.db.lock().map_err(text)?;
    db::batch(&mut c, &statements).map_err(text)
}

fn body<'a>(r: &'a Request) -> Result<(String, &'a [u8]), String> {
    let name = r.headers().get("x-name").and_then(|v| v.to_str().ok()).ok_or("Nom de fichier manquant.")?;
    match r.body() {
        tauri::ipc::InvokeBody::Raw(b) => Ok((files::decode(name), b)),
        _ => Err("Contenu invalide.".into()),
    }
}

#[tauri::command(async)]
fn backup_write(app: State<App>, request: Request) -> Result<(), String> {
    let (name, data) = body(&request)?;
    files::write_atomic(&app.dir.join("sauvegardes"), &name, data).map(|_| ()).map_err(text)
}

#[tauri::command(async)]
fn backup_read(app: State<App>, name: String) -> Result<String, String> {
    std::fs::read_to_string(app.dir.join("sauvegardes").join(files::safe(&name))).map_err(|_| "Cette sauvegarde n’existe plus.".into())
}

#[tauri::command(async)]
fn backup_delete(app: State<App>, name: String) -> Result<(), String> {
    std::fs::remove_file(app.dir.join("sauvegardes").join(files::safe(&name))).map_err(text)
}

#[tauri::command(async)]
fn save_export(handle: tauri::AppHandle, request: Request) -> Result<String, String> {
    let (name, data) = body(&request)?;
    let dir = handle.path().download_dir().map_err(text)?.join("Renaissance 2027");
    files::write_unique(&dir, &name, data).map(|p| p.display().to_string()).map_err(text)
}

fn main() {
    tauri::Builder::default()
        // Une seule fenêtre à la fois : deux copies ne doivent pas écrire dans la même base.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let db = db::open(&dir.join("renaissance.db"))?;
            app.manage(App { db: Mutex::new(db), dir });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![db_query, db_batch, backup_write, backup_read, backup_delete, save_export])
        .run(tauri::generate_context!())
        .expect("L’application n’a pas pu démarrer");
}
