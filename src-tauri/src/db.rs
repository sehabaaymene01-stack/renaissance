use rusqlite::{types::ValueRef, Connection, Result, ToSql};
use serde_json::{json, Map, Value};
use std::path::Path;

/// Chaque fichier est appliqué une seule fois, dans l'ordre. Ne jamais modifier un fichier déjà publié.
pub const MIGRATIONS: &[&str] = &[include_str!("../migrations/0001_initial.sql"), include_str!("../migrations/0002_activite.sql")];

pub fn open(path: &Path) -> Result<Connection> {
    let mut c = Connection::open(path)?;
    c.execute_batch("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA secure_delete = ON; PRAGMA foreign_keys = OFF; PRAGMA busy_timeout = 5000;")?;
    migrate(&mut c, MIGRATIONS, Some(path))?;
    Ok(c)
}

pub fn migrate(c: &mut Connection, list: &[&str], path: Option<&Path>) -> Result<()> {
    let at: usize = c.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? as usize;
    if at > list.len() {
        return Err(rusqlite::Error::InvalidParameterName("Base créée par une version plus récente de l’application.".into()));
    }
    if at > 0 && at < list.len() {
        // Copie complète avant toute évolution d'une base existante.
        if let Some(p) = path {
            let copy = p.with_extension(format!("avant-v{}.db", list.len()));
            let _ = std::fs::remove_file(&copy);
            c.execute("VACUUM INTO ?1", [copy.to_string_lossy()])?;
        }
    }
    for (i, sql) in list.iter().enumerate().skip(at) {
        let tx = c.transaction()?;
        tx.execute_batch(sql)?;
        tx.pragma_update(None, "user_version", (i + 1) as i64)?;
        tx.commit()?;
    }
    Ok(())
}

fn bind(v: &Value) -> Box<dyn ToSql> {
    match v {
        Value::Null => Box::new(Option::<String>::None),
        Value::Bool(b) => Box::new(*b as i64),
        Value::Number(n) => match n.as_i64() {
            Some(i) => Box::new(i),
            None => Box::new(n.as_f64()),
        },
        Value::String(s) => Box::new(s.clone()),
        other => Box::new(other.to_string()),
    }
}

pub fn query(c: &Connection, sql: &str, params: &[Value]) -> Result<Vec<Value>> {
    let mut st = c.prepare_cached(sql)?;
    let names: Vec<String> = st.column_names().iter().map(|s| s.to_string()).collect();
    let p: Vec<Box<dyn ToSql>> = params.iter().map(bind).collect();
    let rows = st.query_map(rusqlite::params_from_iter(p.iter()), |r| {
        let mut m = Map::new();
        for (i, n) in names.iter().enumerate() {
            let v = match r.get_ref(i)? {
                ValueRef::Null => Value::Null,
                ValueRef::Integer(x) => json!(x),
                ValueRef::Real(x) => json!(x),
                ValueRef::Text(t) => json!(String::from_utf8_lossy(t)),
                ValueRef::Blob(_) => Value::Null,
            };
            m.insert(n.clone(), v);
        }
        Ok(Value::Object(m))
    })?;
    rows.collect()
}

/// Tout passe, ou rien : une coupure pendant l'écriture ne laisse jamais un état incomplet.
pub fn batch(c: &mut Connection, list: &[(String, Vec<Value>)]) -> Result<()> {
    let tx = c.transaction()?;
    for (sql, params) in list {
        let p: Vec<Box<dyn ToSql>> = params.iter().map(bind).collect();
        tx.prepare_cached(sql)?.execute(rusqlite::params_from_iter(p.iter()))?;
    }
    tx.commit()
}

#[cfg(test)]
mod tests {
    use super::*;
    fn mem() -> Connection {
        let mut c = Connection::open_in_memory().unwrap();
        migrate(&mut c, MIGRATIONS, None).unwrap();
        c
    }
    const INS: &str = "INSERT INTO meta (key, value) VALUES (?, ?)";

    #[test]
    fn migration_unique_et_complete() {
        let mut c = mem();
        migrate(&mut c, MIGRATIONS, None).unwrap();
        let n = query(&c, "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'", &[]).unwrap();
        assert!(n[0]["n"].as_i64().unwrap() > 80);
    }
    #[test]
    fn migration_suivante_garde_les_donnees() {
        let dir = std::env::temp_dir().join(format!("rena-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("t.db");
        let mut c = open(&p).unwrap();
        batch(&mut c, &[(INS.into(), vec![json!("k"), json!("v")])]).unwrap();
        let next = [MIGRATIONS[0], MIGRATIONS[1], "ALTER TABLE meta ADD COLUMN extra TEXT;"];
        migrate(&mut c, &next, Some(&p)).unwrap();
        assert_eq!(query(&c, "SELECT * FROM meta", &[]).unwrap()[0], json!({"key": "k", "value": "v", "extra": null}));
        assert!(dir.join("t.avant-v3.db").exists());
        assert!(migrate(&mut c, MIGRATIONS, None).is_err());
        drop(c);
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn version_1_reprise_sans_perte() {
        let dir = std::env::temp_dir().join(format!("rena-v1-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("t.db");
        // Base telle que la version 1 l'a créée, avec un ancien nom de type.
        let v1 = MIGRATIONS[0].replace("'principal'", "'ancien'");
        assert_ne!(v1, MIGRATIONS[0]);
        let mut c = Connection::open(&p).unwrap();
        migrate(&mut c, &[&v1], None).unwrap();
        for (id, kind) in [("a", "ancien"), ("b", "second")] {
            c.execute("INSERT INTO businesses (id, created_at, updated_at, rev, device, sealed, kind) VALUES (?1, 'c', 'u', 7, 'd', 'bloc', ?2)", [id, kind]).unwrap();
        }
        drop(c);
        let c = open(&p).unwrap();
        let r = query(&c, "SELECT * FROM businesses ORDER BY id", &[]).unwrap();
        assert_eq!(r[0], json!({"id": "a", "created_at": "c", "updated_at": "u", "deleted": 0, "rev": 7, "device": "d", "sealed": "bloc", "kind": "principal"}));
        assert_eq!(r[1]["kind"], "second");
        let refs = query(&c, "SELECT sql FROM sqlite_master WHERE name = 'products'", &[]).unwrap();
        assert!(refs[0]["sql"].as_str().unwrap().contains("REFERENCES \"businesses\""));
        assert!(dir.join("t.avant-v2.db").exists());
        drop(c);
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn lot_annule_en_cas_d_erreur() {
        let mut c = mem();
        let r = batch(&mut c, &[(INS.into(), vec![json!("a"), json!("1")]), (INS.into(), vec![json!("a"), json!("2")])]);
        assert!(r.is_err());
        assert!(query(&c, "SELECT * FROM meta", &[]).unwrap().is_empty());
    }
    #[test]
    fn valeurs_conservees() {
        let c = mem();
        let v = query(&c, "SELECT ? AS a, ? AS b, ? AS c, ? AS d", &[json!(5), json!(0.5), json!("é"), Value::Null]).unwrap();
        assert_eq!(v[0], json!({"a": 5, "b": 0.5, "c": "é", "d": null}));
    }
}
