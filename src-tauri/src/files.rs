use std::io::Write;
use std::path::{Path, PathBuf};

/// Le nom vient de l'interface : on retire tout ce qui permettrait de sortir du dossier prévu.
pub fn safe(name: &str) -> String {
    let s: String = name.chars().map(|c| if c.is_alphanumeric() || matches!(c, '-' | '_' | '.' | ' ') { c } else { '-' }).collect();
    let s = s.trim_matches(|c| c == '.' || c == ' ').to_string();
    if s.is_empty() { "fichier".into() } else { s }
}

pub fn decode(s: &str) -> String {
    let (b, mut o, mut i) = (s.as_bytes(), Vec::new(), 0);
    while i < b.len() {
        let hex = (b[i] == b'%').then(|| s.get(i + 1..i + 3).and_then(|h| u8::from_str_radix(h, 16).ok())).flatten();
        o.push(hex.unwrap_or(b[i]));
        i += if hex.is_some() { 3 } else { 1 };
    }
    String::from_utf8_lossy(&o).into_owned()
}

/// Écrit à côté puis renomme : une coupure ne laisse jamais une sauvegarde à moitié écrite.
pub fn write_atomic(dir: &Path, name: &str, data: &[u8]) -> std::io::Result<PathBuf> {
    std::fs::create_dir_all(dir)?;
    let (to, tmp) = (dir.join(safe(name)), dir.join(format!("{}.tmp", safe(name))));
    let mut f = std::fs::File::create(&tmp)?;
    f.write_all(data)?;
    f.sync_all()?;
    drop(f);
    std::fs::rename(&tmp, &to)?;
    Ok(to)
}

/// N'écrase jamais un fichier existant : ajoute (2), (3)…
pub fn write_unique(dir: &Path, name: &str, data: &[u8]) -> std::io::Result<PathBuf> {
    let name = safe(name);
    let (stem, ext) = name.rsplit_once('.').map(|(a, b)| (a.to_string(), format!(".{b}"))).unwrap_or((name.clone(), String::new()));
    let mut n = 1;
    let mut to = name.clone();
    while dir.join(&to).exists() {
        n += 1;
        to = format!("{stem} {n}{ext}");
    }
    write_atomic(dir, &to, data)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn noms_surs() {
        assert_eq!(safe("../../a\\b:c.pdf"), "-..-a-b-c.pdf");
        assert_eq!(safe(".."), "fichier");
        assert_eq!(decode("Bilan%20%C3%A9t%C3%A9.pdf"), "Bilan été.pdf");
    }
    #[test]
    fn n_ecrase_pas() {
        let d = std::env::temp_dir().join(format!("rena-f-{}", std::process::id()));
        let a = write_unique(&d, "x.txt", b"1").unwrap();
        let b = write_unique(&d, "x.txt", b"2").unwrap();
        assert_ne!(a, b);
        assert_eq!(std::fs::read(a).unwrap(), b"1");
        std::fs::remove_dir_all(d).unwrap();
    }
}
