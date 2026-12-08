//! Scanning the drives for local projects.

use super::*;

pub(crate) fn copy_if_newer(src: &Path, dst: &Path) -> std::io::Result<bool> {
    if let (Ok(sm), Ok(dm)) = (std::fs::metadata(src), std::fs::metadata(dst)) {
        if sm.len() == dm.len() {
            if let (Ok(st), Ok(dt)) = (sm.modified(), dm.modified()) {
                if st <= dt {
                    return Ok(false);
                }
            }
        }
    }
    if let Some(parent) = dst.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::copy(src, dst)?;
    Ok(true)
}

pub(crate) fn copy_dir_newer(src: &Path, dst: &Path) {
    let Ok(rd) = std::fs::read_dir(src) else {
        return;
    };
    for entry in rd.flatten() {
        let path = entry.path();
        let Some(name) = path.file_name() else {
            continue;
        };
        let target = dst.join(name);
        if path.is_dir() {
            copy_dir_newer(&path, &target);
        } else if path.is_file() {
            let _ = copy_if_newer(&path, &target);
        }
    }
}

pub(crate) fn stage_compiled_build(p: &Project) -> Result<Option<PathBuf>, String> {
    if p.local_exe.is_some() || p.archive_exe.is_some() {
        return Ok(None);
    }
    let exe = installed_exe_for(p);
    if !exe.is_file() {
        return Ok(None);
    }
    let dest = builds_dir(p);
    std::fs::create_dir_all(&dest)
        .map_err(|e| format!("Could not create {}: {e}", dest.display()))?;
    let exe_name = exe
        .file_name()
        .ok_or("Compiled executable has no filename.")?;
    copy_if_newer(&exe, &dest.join(exe_name))
        .map_err(|e| format!("Could not stage {}: {e}", exe.display()))?;
    if let Some(parent) = exe.parent() {
        if let Ok(rd) = std::fs::read_dir(parent) {
            for entry in rd.flatten() {
                let path = entry.path();
                if path.is_file()
                    && path
                        .extension()
                        .and_then(|e| e.to_str())
                        .is_some_and(|ext| ext.eq_ignore_ascii_case("dll"))
                {
                    if let Some(name) = path.file_name() {
                        let _ = copy_if_newer(&path, &dest.join(name));
                    }
                }
            }
        }
        let d3d12 = parent.join("D3D12");
        if d3d12.is_dir() {
            copy_dir_newer(&d3d12, &dest.join("D3D12"));
        }
        if is_larp_project(p, Some(&exe)) {
            let shader_src = [
                parent.join("shader-replace"),
                p.source_dir().join("target").join("shader-replace"),
                p.source_dir().join("shader-replace"),
            ]
            .into_iter()
            .find(|d| d.is_dir());
            if let Some(src) = shader_src {
                copy_dir_newer(&src, &dest.join("shader-replace"));
            }
        }
    }
    Ok(Some(dest))
}

#[cfg(test)]
#[test]
pub(crate) fn auto_update_defaults_off_and_copy_dir_newer_mirrors_shaders() {
    assert!(!Saved::default().auto_update);
    let base = std::env::temp_dir().join(format!("launchervi-copy-dir-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&base);
    let src = base.join("src/shader-replace/sub");
    let dst = base.join("dst/shader-replace");
    std::fs::create_dir_all(&src).unwrap();
    std::fs::write(base.join("src/shader-replace/abc.dxil"), b"dxil").unwrap();
    std::fs::write(src.join("nested.views"), b"views").unwrap();
    copy_dir_newer(&base.join("src/shader-replace"), &dst);
    assert_eq!(std::fs::read(dst.join("abc.dxil")).unwrap(), b"dxil");
    assert_eq!(
        std::fs::read(dst.join("sub/nested.views")).unwrap(),
        b"views"
    );
    let _ = std::fs::remove_dir_all(&base);
}

pub(crate) fn deploy_exe_to_game_dir(p: &Project, game_dir: &Path) -> Result<String, String> {
    if p.runs_standalone() {
        return Err(
            "Only builds that launch game_scarlett_master.exe can be copied to the game folder."
                .into(),
        );
    }
    if !game_dir.join(EXE_NAME).is_file() {
        return Err("Choose your game files folder in Settings first.".into());
    }
    let exe = project_exe(p)?;
    let name = exe.file_name().ok_or("Executable has no filename.")?;
    let dest = game_dir.join(name);
    copy_if_newer(&exe, &dest).map_err(|e| {
        format!(
            "Could not copy {} to {}: {e}",
            exe.display(),
            dest.display()
        )
    })?;
    if let Some(d3d12) = exe
        .parent()
        .map(|dir| dir.join("D3D12"))
        .filter(|d| d.is_dir())
    {
        if let Ok(rd) = std::fs::read_dir(&d3d12) {
            let dest_d3d12 = game_dir.join("D3D12");
            for entry in rd.flatten() {
                let path = entry.path();
                if path.is_file() {
                    if let Some(dll) = path.file_name() {
                        let _ = copy_if_newer(&path, &dest_d3d12.join(dll));
                    }
                }
            }
        }
    }
    Ok(dest.display().to_string())
}

pub(crate) fn effective_project_root(p: &Project) -> PathBuf {
    if let Some(exe) = p.local_exe.as_deref() {
        let exe_dir = Path::new(exe).parent().unwrap_or_else(|| Path::new(exe));
        if let Some(parent) = exe_dir.parent() {
            if parent.join("github.txt").is_file() || parent.join("SHA256SUMS.txt").is_file() {
                return parent.to_path_buf();
            }
        }
        return exe_dir.to_path_buf();
    }
    p.source_dir()
}

pub(crate) fn git_tag_or_short(dir: &Path) -> Option<String> {
    if !dir.join(".git").exists() {
        return None;
    }
    let mut tag = tools::git();
    tag.args(["describe", "--tags", "--exact-match", "HEAD"])
        .current_dir(dir);
    hide_window(&mut tag);
    if let Ok(out) = tag.output() {
        if out.status.success() {
            let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !s.is_empty() {
                return Some(s);
            }
        }
    }
    let mut desc = tools::git();
    desc.args(["describe", "--tags", "--abbrev=7", "HEAD"])
        .current_dir(dir);
    hide_window(&mut desc);
    if let Ok(out) = desc.output() {
        if out.status.success() {
            let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !s.is_empty() {
                return Some(s);
            }
        }
    }
    let mut rev = tools::git();
    rev.args(["rev-parse", "--short=7", "HEAD"])
        .current_dir(dir);
    hide_window(&mut rev);
    let out = rev.output().ok()?;
    out.status
        .success()
        .then(|| String::from_utf8_lossy(&out.stdout).trim().to_string())
        .filter(|s| !s.is_empty())
}

pub(crate) fn name_version_token(name: &str) -> Option<String> {
    let bytes = name.as_bytes();
    for (idx, window) in bytes.windows(10).enumerate() {
        if window[4] == b'-'
            && window[7] == b'-'
            && window[0..4].iter().all(u8::is_ascii_digit)
            && window[5..7].iter().all(u8::is_ascii_digit)
            && window[8..10].iter().all(u8::is_ascii_digit)
        {
            let rest = &name[idx + 10..];
            if let Some(after) = rest.strip_prefix(" (") {
                if let Some(end) = after.find(')') {
                    if end <= 4 && after[..end].chars().all(|c| c.is_ascii_digit()) {
                        return Some(name[idx..idx + 10 + 2 + end + 1].to_string());
                    }
                }
            }
            return Some(name[idx..idx + 10].to_string());
        }
    }
    for tok in name.split_whitespace() {
        let clean = tok.trim_matches(|c: char| matches!(c, '(' | ')' | '[' | ']' | ','));
        let lower = clean.to_ascii_lowercase();
        if lower.starts_with('v')
            && lower.as_bytes().get(1).is_some_and(u8::is_ascii_digit)
            && lower.contains('.')
        {
            return Some(clean.to_string());
        }
        if clean.as_bytes().first().is_some_and(u8::is_ascii_digit) && clean.contains('.') {
            return Some(clean.to_string());
        }
    }
    None
}

pub(crate) fn github_txt_commit(root: &Path) -> Option<String> {
    let text = std::fs::read_to_string(root.join("github.txt")).ok()?;
    for line in text.lines().take(50) {
        let t = line.trim();
        if t.len() == 7
            && t.bytes()
                .all(|b| b.is_ascii_digit() || matches!(b, b'a'..=b'f'))
            && t.bytes().any(|b| matches!(b, b'a'..=b'f'))
        {
            return Some(t.to_string());
        }
    }
    None
}

pub(crate) fn cargo_toml_version(root: &Path) -> Option<String> {
    let text = std::fs::read_to_string(root.join("Cargo.toml")).ok()?;
    for line in text.lines().take(40) {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("version") {
            let val = rest.trim().strip_prefix('=')?.trim().trim_matches('"');
            if !val.is_empty() && val != "0.1.0" && val != "0.0.0" {
                return Some(format!("v{val}"));
            }
        }
    }
    None
}

pub(crate) fn detect_project_version(
    p: &Project,
    built: Option<&str>,
    git_version: Option<&str>,
    version_override: Option<&str>,
) -> Option<String> {
    if let Some(ov) = version_override.map(str::trim).filter(|s| !s.is_empty()) {
        return Some(ov.to_owned());
    }
    if p.is_git() {
        if let Some(v) = git_version.map(str::trim).filter(|s| !s.is_empty()) {
            return Some(v.to_owned());
        }
        return built
            .map(str::trim)
            .filter(|b| !b.is_empty() && *b != "local" && *b != "zip")
            .map(|b| b.chars().take(7).collect());
    }
    let from_name = name_version_token(&p.name);
    if from_name.is_some() {
        return from_name;
    }
    let root = effective_project_root(p);
    if root.is_dir() {
        if let Some(ver) = cargo_toml_version(&root) {
            return Some(ver);
        }
        if let Some(commit) = github_txt_commit(&root) {
            return Some(commit);
        }
    }
    None
}

#[derive(Serialize)]
pub(crate) struct DetectedLocalProject {
    pub(crate) name: String,
    pub(crate) kind: &'static str,
    pub(crate) path: String,
    pub(crate) gpu: Vec<String>,
    pub(crate) standalone: bool,
    pub(crate) already_added: bool,
    pub(crate) home_url: Option<String>,
    pub(crate) summary: String,
}

#[derive(Deserialize)]
pub(crate) struct LocalImportItem {
    pub(crate) name: String,
    pub(crate) kind: String,
    pub(crate) path: String,
    pub(crate) gpu: Vec<String>,
    #[serde(default)]
    pub(crate) home_url: Option<String>,
    #[serde(default)]
    pub(crate) summary: String,
}

#[derive(Serialize)]
pub(crate) struct ProjectFileEntry {
    pub(crate) name: String,
    pub(crate) rel_path: String,
    pub(crate) is_dir: bool,
    pub(crate) size: u64,
    pub(crate) kind: &'static str,
    pub(crate) readable: bool,
}

#[derive(Serialize)]
pub(crate) struct ProjectFilesView {
    pub(crate) root: String,
    pub(crate) exists: bool,
    pub(crate) github_url: Option<String>,
    pub(crate) readme_path: Option<String>,
    pub(crate) readme_text: Option<String>,
    pub(crate) entries: Vec<ProjectFileEntry>,
}

#[derive(Serialize)]
pub(crate) struct ProjectFileContent {
    pub(crate) rel_path: String,
    pub(crate) text: String,
    pub(crate) truncated: bool,
}

pub(crate) fn clean_github_url(raw: &str) -> Option<String> {
    let trimmed = raw
        .trim()
        .trim_matches(|c: char| matches!(c, '<' | '>' | '"' | '\'' | ')' | ',' | ';'));
    let lower = trimmed.to_ascii_lowercase();
    let idx = lower.find("github.com/")?;
    let rest = &trimmed[idx + "github.com/".len()..];
    let mut parts = rest.split('/').filter(|s| !s.is_empty());
    let owner = parts.next()?.trim();
    let repo = parts
        .next()?
        .split(['#', '?', '"', '\'', ')', ' ', '\t', '\r', '\n'])
        .next()?
        .trim_end_matches(".git")
        .trim();
    if owner.is_empty()
        || repo.is_empty()
        || matches!(
            owner.to_ascii_lowercase().as_str(),
            "user-attachments"
                | "nvidia-rtx"
                | "gpuopen-librariesandsdks"
                | "microsoft"
                | "unicorn-engine"
        )
    {
        return None;
    }
    Some(format!("https://github.com/{owner}/{repo}"))
}

pub(crate) fn parse_github_txt(path: &Path) -> Option<String> {
    let text = std::fs::read_to_string(path).ok()?;
    let lines: Vec<&str> = text
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .take(5)
        .collect();
    if let Some(first) = lines.first() {
        if let Some(url) = clean_github_url(first) {
            return Some(url);
        }
    }
    if lines.len() >= 2 {
        let owner = lines[0];
        let repo = lines[1];
        let is_slug = |s: &str| {
            !s.is_empty()
                && s.len() <= 64
                && s.chars()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        };
        if is_slug(owner) && is_slug(repo) && !owner.eq_ignore_ascii_case("repository") {
            return Some(format!("https://github.com/{owner}/{repo}"));
        }
    }
    None
}

pub(crate) fn find_primary_readme(root: &Path) -> Option<PathBuf> {
    for name in ["README.md", "README.txt", "readme.md", "readme.txt"] {
        let direct = root.join(name);
        if direct.is_file() {
            return Some(direct);
        }
    }
    let Ok(entries) = std::fs::read_dir(root) else {
        return None;
    };
    let mut subdirs: Vec<PathBuf> = entries
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .map(|e| e.path())
        .collect();
    subdirs.sort();
    for sub in subdirs {
        for name in ["README.md", "README.txt"] {
            let candidate = sub.join(name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

pub(crate) fn clean_markdown_line(line: &str) -> String {
    let mut s = line.trim().to_string();
    while let Some(start) = s.find('[') {
        let Some(mid) = s[start..].find("](") else {
            break;
        };
        let rest_idx = start + mid + 2;
        let Some(end) = s[rest_idx..].find(')') else {
            break;
        };
        let label = &s[start + 1..start + mid];
        s = format!("{}{}{}", &s[..start], label, &s[rest_idx + end + 1..]);
    }
    s.replace("**", "").replace('`', "").trim().to_string()
}

pub(crate) fn extract_readme_summary(dir: &Path) -> String {
    let Some(readme) = find_primary_readme(dir) else {
        return String::new();
    };
    let Ok(bytes) = std::fs::read(&readme) else {
        return String::new();
    };
    let slice = &bytes[..bytes.len().min(16 * 1024)];
    let text = String::from_utf8_lossy(slice);
    let mut parts = Vec::new();
    for raw in text.lines() {
        let line = raw.trim();
        if line.is_empty() {
            if !parts.is_empty() {
                break;
            }
            continue;
        }
        if line.starts_with('#')
            || line.starts_with('<')
            || line.starts_with("![")
            || line.starts_with("[![")
            || line.starts_with("---")
            || line.starts_with('|')
            || line.starts_with("```")
        {
            continue;
        }
        let cleaned = clean_markdown_line(line.trim_start_matches(['>', '-', '*']));
        if cleaned.len() < 12 || cleaned.eq_ignore_ascii_case("important") {
            continue;
        }
        parts.push(cleaned);
        if parts.join(" ").len() >= 180 {
            break;
        }
    }
    let joined = parts.join(" ");
    if joined.chars().count() <= 260 {
        joined
    } else {
        let mut cut: String = joined.chars().take(257).collect();
        cut.push('…');
        cut
    }
}

pub(crate) fn extract_github_url(dir: &Path) -> Option<String> {
    let mut check_dirs = vec![dir.to_path_buf()];
    if let Some(parent) = dir.parent() {
        if parent.join("github.txt").is_file() || parent.join("SHA256SUMS.txt").is_file() {
            check_dirs.push(parent.to_path_buf());
        }
    }
    for d in &check_dirs {
        let gh = d.join("github.txt");
        if gh.is_file() {
            if let Some(url) = parse_github_txt(&gh) {
                return Some(url);
            }
        }
        let git_cfg = d.join(".git").join("config");
        if let Ok(cfg) = std::fs::read_to_string(&git_cfg) {
            for line in cfg.lines() {
                if let Some(url) = clean_github_url(line) {
                    return Some(url);
                }
            }
        }
    }
    for d in &check_dirs {
        if let Some(readme) = find_primary_readme(d) {
            if let Ok(bytes) = std::fs::read(&readme) {
                let text = String::from_utf8_lossy(&bytes[..bytes.len().min(16 * 1024)]);
                let hint = d
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("")
                    .to_ascii_lowercase();
                let mut first = None;
                for token in text.split_whitespace() {
                    if let Some(url) = clean_github_url(token) {
                        let slug_part = url
                            .trim_start_matches("https://github.com/")
                            .to_ascii_lowercase();
                        if !hint.is_empty()
                            && slug_part
                                .split('/')
                                .any(|seg| hint.contains(seg) || seg.contains(&hint))
                        {
                            return Some(url);
                        }
                        if first.is_none() {
                            first = Some(url);
                        }
                    }
                }
                if first.is_some() {
                    return first;
                }
            }
        }
    }
    None
}

pub(crate) fn is_readable_text_name(path: &Path) -> bool {
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if matches!(name.as_str(), "readme" | "license" | "changelog") {
        return true;
    }
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .as_deref(),
        Some(
            "md" | "txt"
                | "toml"
                | "json"
                | "cmd"
                | "bat"
                | "ps1"
                | "yml"
                | "yaml"
                | "ron"
                | "config"
        )
    )
}

pub(crate) fn entry_kind_label(path: &Path, is_dir: bool) -> &'static str {
    if is_dir {
        return "dir";
    }
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if name.starts_with("readme") {
        return "readme";
    }
    if name == "github.txt" {
        return "github";
    }
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .as_deref()
    {
        Some("exe" | "dll") => "bin",
        Some("md" | "txt") => "doc",
        Some("toml" | "json" | "config" | "ron") => "config",
        Some("cmd" | "bat" | "ps1") => "script",
        _ => "file",
    }
}

pub(crate) fn collect_project_entries(
    root: &Path,
    dir: &Path,
    depth: usize,
    out: &mut Vec<ProjectFileEntry>,
) {
    if depth > 2 || out.len() >= 140 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else {
        return;
    };
    let mut items: Vec<PathBuf> = rd.flatten().map(|e| e.path()).collect();
    items.sort();
    for path in items {
        if out.len() >= 140 {
            break;
        }
        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        let lower = name.to_ascii_lowercase();
        let is_dir = path.is_dir();
        if is_dir
            && matches!(
                lower.as_str(),
                ".git" | ".cargo" | "target" | "node_modules"
            )
        {
            continue;
        }
        let rel_path = path
            .strip_prefix(root)
            .unwrap_or(&path)
            .to_string_lossy()
            .replace('\\', "/");
        if is_dir {
            if depth <= 1 {
                out.push(ProjectFileEntry {
                    name,
                    rel_path,
                    is_dir: true,
                    size: 0,
                    kind: "dir",
                    readable: false,
                });
            }
            if depth < 2
                && (depth == 0
                    || matches!(lower.as_str(), "docs" | "scripts" | "notices")
                    || !lower.starts_with('.'))
            {
                collect_project_entries(root, &path, depth + 1, out);
            }
        } else {
            let readable = is_readable_text_name(&path);
            let kind = entry_kind_label(&path, false);
            if depth == 0 || readable || kind == "bin" {
                let size = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
                out.push(ProjectFileEntry {
                    name,
                    rel_path,
                    is_dir: false,
                    size,
                    kind,
                    readable,
                });
            }
        }
    }
}

pub(crate) fn resolve_project_script(
    p: &Project,
    rel_path: &str,
) -> Result<(PathBuf, PathBuf, String), String> {
    let root = effective_project_root(p);
    let rel = Path::new(rel_path);
    if rel.is_absolute()
        || rel.components().any(|c| {
            matches!(
                c,
                Component::ParentDir | Component::Prefix(_) | Component::RootDir
            )
        })
    {
        return Err("Invalid script path.".into());
    }
    let canon_root =
        std::fs::canonicalize(&root).map_err(|e| format!("Project folder not accessible: {e}"))?;
    let target = std::fs::canonicalize(canon_root.join(rel))
        .map_err(|e| format!("Script not found: {e}"))?;
    if !target.starts_with(&canon_root) || !target.is_file() {
        return Err("Script is outside the project folder.".into());
    }
    let ext = target
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    if !matches!(ext.as_str(), "cmd" | "bat" | "ps1") {
        return Err("Only .cmd, .bat and .ps1 scripts can be executed.".into());
    }
    let parent = target.parent().map(Path::to_path_buf).unwrap_or(canon_root);
    Ok((target, parent, ext))
}

pub(crate) fn inspect_project_files(p: &Project) -> ProjectFilesView {
    let root = effective_project_root(p);
    let github_url = {
        let w = p.web_url();
        if w.starts_with("https://") || w.starts_with("http://") {
            Some(w)
        } else {
            extract_github_url(&root)
        }
    };
    if !root.is_dir() {
        return ProjectFilesView {
            root: root.display().to_string(),
            exists: false,
            github_url,
            readme_path: None,
            readme_text: None,
            entries: Vec::new(),
        };
    }
    let mut entries = Vec::new();
    collect_project_entries(&root, &root, 0, &mut entries);
    entries.sort_by_key(|e| {
        let priority = match e.kind {
            "github" => 0,
            "readme" => 1,
            "doc" => 2,
            "config" => 3,
            "bin" => 4,
            "script" => 5,
            "file" => 6,
            _ => 7,
        };
        (e.is_dir, priority, e.rel_path.to_ascii_lowercase())
    });
    let readme = find_primary_readme(&root);
    let readme_path = readme.as_ref().map(|r| {
        r.strip_prefix(&root)
            .unwrap_or(r)
            .to_string_lossy()
            .replace('\\', "/")
    });
    let readme_text = readme.and_then(|r| {
        let bytes = std::fs::read(r).ok()?;
        let limit = bytes.len().min(32 * 1024);
        Some(String::from_utf8_lossy(&bytes[..limit]).into_owned())
    });
    ProjectFilesView {
        root: root.display().to_string(),
        exists: true,
        github_url,
        readme_path,
        readme_text,
        entries,
    }
}

pub(crate) fn read_project_text_file(
    p: &Project,
    rel_path: &str,
) -> Result<ProjectFileContent, String> {
    let root = effective_project_root(p);
    let rel = Path::new(rel_path);
    if rel.is_absolute()
        || rel.components().any(|c| {
            matches!(
                c,
                Component::ParentDir | Component::Prefix(_) | Component::RootDir
            )
        })
    {
        return Err("Invalid file path.".into());
    }
    let canon_root =
        std::fs::canonicalize(&root).map_err(|e| format!("Project folder not accessible: {e}"))?;
    let target =
        std::fs::canonicalize(canon_root.join(rel)).map_err(|e| format!("File not found: {e}"))?;
    if !target.starts_with(&canon_root) || !target.is_file() {
        return Err("File is outside the project folder.".into());
    }
    let bytes = std::fs::read(&target).map_err(|e| format!("Could not read file: {e}"))?;
    let max_bytes = 64 * 1024;
    let truncated = bytes.len() > max_bytes;
    let slice = &bytes[..bytes.len().min(max_bytes)];
    if slice.contains(&0) {
        return Err("Binary file cannot be previewed as text.".into());
    }
    Ok(ProjectFileContent {
        rel_path: rel_path.replace('\\', "/"),
        text: String::from_utf8_lossy(slice).into_owned(),
        truncated,
    })
}

pub(crate) fn infer_gpu_from_path(path: &Path) -> Vec<String> {
    let lower = path.to_string_lossy().to_ascii_lowercase();
    let mut out = Vec::new();
    if lower.contains("\\nvidia\\")
        || lower.contains("/nvidia/")
        || lower.contains("-nvidia")
        || lower.contains("nvidia ")
    {
        out.push("NVIDIA".into());
    }
    if lower.contains("\\amd\\")
        || lower.contains("/amd/")
        || lower.contains("-amd")
        || lower.contains("amd ")
    {
        out.push("AMD".into());
    }
    if lower.contains("\\intel\\")
        || lower.contains("/intel/")
        || lower.contains("-intel")
        || lower.contains("intel ")
    {
        out.push("Intel".into());
    }
    out
}

pub(crate) fn is_ignored_scan_dir(name: &str) -> bool {
    let l = name.to_ascii_lowercase();
    matches!(
        l.as_str(),
        ".git"
            | ".cargo"
            | ".github"
            | ".githooks"
            | "target"
            | "node_modules"
            | "runtime"
            | "sources"
            | "notices"
            | "assets"
            | "docs"
            | "scripts"
            | "tests"
            | "xtask"
            | "crates"
            | "apps"
            | "third_party"
            | "native"
            | "research"
    )
}

pub(crate) fn pick_dir_exe(dir: &Path) -> Option<PathBuf> {
    let victory = dir.join("victory.exe");
    if victory.is_file() {
        return Some(victory);
    }
    let dir_name = dir
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let mut exes: Vec<PathBuf> = std::fs::read_dir(dir)
        .ok()?
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            p.is_file()
                && p.extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| e.eq_ignore_ascii_case("exe"))
        })
        .filter(|p| {
            let stem = p
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            !stem.starts_with("python")
                && !stem.starts_with("unins")
                && !stem.starts_with("vc_redist")
                && !stem.contains("crashpad")
                && !stem.ends_with("-cli")
                && !stem.ends_with("-desktop")
                && !stem.ends_with("-runtime")
        })
        .collect();
    exes.sort_by_key(|p| {
        let stem = p
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        let matches_dir = !dir_name.is_empty() && dir_name.starts_with(&stem);
        (!matches_dir, stem)
    });
    exes.into_iter().next()
}

pub(crate) fn infer_gpu_from_path_and_readme(
    path: &Path,
    readme_text: Option<&str>,
) -> Vec<String> {
    let mut out = infer_gpu_from_path(path);
    if !out.is_empty() {
        return out;
    }
    if let Some(text) = readme_text {
        let low = text.to_ascii_lowercase();
        if low.contains("nvidia") || low.contains("geforce") || low.contains("dlss") {
            out.push("NVIDIA".into());
        }
        if low.contains("amd") || low.contains("radeon") || low.contains("rdna") {
            out.push("AMD".into());
        }
        if low.contains("intel arc") || low.contains("intel uhd") {
            out.push("Intel".into());
        }
    }
    out
}

pub(crate) fn clean_local_slug(s: &str) -> String {
    let stripped = s
        .trim()
        .trim_end_matches("-main")
        .trim_end_matches("-a-publier")
        .trim_end_matches("-win64")
        .trim_end_matches("-windows-x64");
    stripped
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .map(|c| c.to_ascii_lowercase())
        .collect()
}

pub(crate) fn match_feed_project<'a>(
    dir: &Path,
    name: &str,
    home_url: Option<&str>,
    feed: &'a [Project],
) -> Option<&'a Project> {
    if let Some(url) = home_url {
        let slug = url
            .trim_start_matches("https://github.com/")
            .trim_start_matches("http://github.com/")
            .trim_end_matches('/');
        if let Some(found) = feed.iter().find(|p| p.repo.eq_ignore_ascii_case(slug)) {
            return Some(found);
        }
    }
    let dir_name = dir.file_name().and_then(|n| n.to_str()).unwrap_or(name);
    let candidates = [clean_local_slug(name), clean_local_slug(dir_name)];
    for key in candidates {
        if key.len() < 3 {
            continue;
        }
        if let Some(found) = feed.iter().find(|p| {
            let repo_tail = p.repo.split('/').next_back().unwrap_or(&p.repo);
            clean_local_slug(&p.name) == key
                || clean_local_slug(repo_tail) == key
                || (key == "dexnomruntime" && p.repo.eq_ignore_ascii_case("DexNom/VIctory"))
        }) {
            return Some(found);
        }
    }
    None
}

pub(crate) fn format_exe_display_name(
    dir: &Path,
    meta_dir: &Path,
    exe: &Path,
    _standalone: bool,
) -> String {
    let dir_name = dir.file_name().and_then(|n| n.to_str()).unwrap_or("");
    let meta_name = meta_dir.file_name().and_then(|n| n.to_str()).unwrap_or("");
    if meta_dir != dir && !meta_name.is_empty() {
        return meta_name.to_string();
    }
    if !dir_name.is_empty() {
        return dir_name.to_string();
    }
    exe.file_stem()
        .and_then(|n| n.to_str())
        .unwrap_or("Local build")
        .to_string()
}

pub(crate) fn walk_local_projects(
    dir: &Path,
    depth: usize,
    existing: &[Project],
    feed: &[Project],
    out: &mut Vec<DetectedLocalProject>,
) {
    if depth > 4 || !dir.is_dir() {
        return;
    }
    let norm = |p: &Path| p.to_string_lossy().to_ascii_lowercase();
    let has_added = |target: &Path, kind: &str| {
        let key = norm(target);
        existing.iter().any(|p| {
            if kind == "exe" {
                p.local_exe
                    .as_deref()
                    .is_some_and(|e| e.to_ascii_lowercase() == key)
            } else {
                p.local_source.as_deref().is_some_and(|s| norm(s) == key)
            }
        })
    };

    if let Some(exe) = pick_dir_exe(dir) {
        let standalone = !build_zip::is_victory(&exe);
        let meta_dir = dir
            .parent()
            .filter(|p| p.join("github.txt").is_file() || p.join("SHA256SUMS.txt").is_file())
            .unwrap_or(dir);
        let name = format_exe_display_name(dir, meta_dir, &exe, standalone);
        let raw_url = extract_github_url(meta_dir);
        let linked = match_feed_project(meta_dir, &name, raw_url.as_deref(), feed);
        let home_url = raw_url.or_else(|| linked.map(|f| f.web_url()));
        let readme_raw = find_primary_readme(meta_dir)
            .and_then(|r| std::fs::read(r).ok())
            .map(|b| String::from_utf8_lossy(&b[..b.len().min(8 * 1024)]).into_owned());
        let mut summary = extract_readme_summary(meta_dir);
        if summary.is_empty() {
            if let Some(f) = linked {
                summary = f.summary.clone();
            }
        }
        let mut gpu = infer_gpu_from_path_and_readme(dir, readme_raw.as_deref());
        if gpu.is_empty() {
            if let Some(f) = linked {
                gpu = f.gpu.clone();
            }
        }
        out.push(DetectedLocalProject {
            name,
            kind: "exe",
            path: exe.display().to_string(),
            gpu,
            standalone,
            already_added: has_added(&exe, "exe"),
            home_url,
            summary,
        });
        if dir.join("github.txt").is_file() {
            return;
        }
    }

    if dir.join("Cargo.toml").is_file() {
        let name = dir
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Local Rust project")
            .to_string();
        let raw_url = extract_github_url(dir);
        let linked = match_feed_project(dir, &name, raw_url.as_deref(), feed);
        let home_url = raw_url.or_else(|| linked.map(|f| f.web_url()));
        let readme_raw = find_primary_readme(dir)
            .and_then(|r| std::fs::read(r).ok())
            .map(|b| String::from_utf8_lossy(&b[..b.len().min(8 * 1024)]).into_owned());
        let mut summary = extract_readme_summary(dir);
        if summary.is_empty() {
            if let Some(f) = linked {
                summary = f.summary.clone();
            }
        }
        let mut gpu = infer_gpu_from_path_and_readme(dir, readme_raw.as_deref());
        if gpu.is_empty() {
            if let Some(f) = linked {
                gpu = f.gpu.clone();
            }
        }
        out.push(DetectedLocalProject {
            name,
            kind: "cargo",
            path: dir.display().to_string(),
            gpu,
            standalone: !dir
                .join("apps")
                .join("victory")
                .join("Cargo.toml")
                .is_file()
                && !dir.join(".victory-root").is_file()
                && !is_darner_source(dir)
                && !is_leonida_source(dir),
            already_added: has_added(dir, "cargo"),
            home_url,
            summary,
        });
        return;
    }

    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    let mut subdirs: Vec<PathBuf> = entries
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .filter(|e| {
            e.file_name()
                .to_str()
                .is_some_and(|n| !is_ignored_scan_dir(n))
        })
        .map(|e| e.path())
        .collect();
    subdirs.sort();
    let is_packaged_wrapper =
        dir.join("github.txt").is_file() || dir.join("SHA256SUMS.txt").is_file();
    let start_idx = out.len();
    for sub in subdirs {
        walk_local_projects(&sub, depth + 1, existing, feed, out);
    }
    if is_packaged_wrapper && out[start_idx..].iter().any(|d| d.kind == "exe") {
        let mut idx = start_idx;
        while idx < out.len() {
            if out[idx].kind == "cargo" {
                out.remove(idx);
            } else {
                idx += 1;
            }
        }
    }
}

pub(crate) fn scan_local_folder(
    root: &Path,
    existing: &[Project],
    feed: &[Project],
) -> Result<Vec<DetectedLocalProject>, String> {
    if !root.is_dir() {
        return Err(format!("Folder does not exist: {}", root.display()));
    }
    let mut out = Vec::new();
    walk_local_projects(root, 0, existing, feed, &mut out);
    Ok(out)
}
