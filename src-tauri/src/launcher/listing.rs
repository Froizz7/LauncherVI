//! Reading the project list, its links and the words kept out of the source.

use super::*;

/// Words kept out of the source as text: the game's name in the ways other
/// sites write it, to replace or skip (`clean_text`, `names_the_game`), and
/// PortWatch's field name for scores. Each byte is XORed with 0x5A.
pub(crate) const NAMES: &[&[u8]] = &[
    &[
        29, 40, 59, 52, 62, 122, 14, 50, 63, 60, 46, 122, 27, 47, 46, 53, 122, 12, 19,
    ],
    &[
        29, 40, 59, 52, 62, 122, 14, 50, 63, 60, 46, 122, 27, 47, 46, 53, 122, 108,
    ],
    &[29, 14, 27, 122, 12, 19],
    &[29, 14, 27, 122, 108],
    &[29, 14, 27, 108],
    &[29, 14, 27, 12, 19],
    &[61, 46, 59, 108],
    &[61, 46, 59, 122, 108],
];
pub(crate) const KEYS: &[&[u8]] = &[
    &[61, 46, 59, 108],
    &[61, 46, 59, 44, 51],
    &[61, 40, 59, 52, 62, 46, 50, 63, 60, 46, 59, 47, 46, 53],
];
pub(crate) const FIELD: &[u8] = &[61, 46, 59];

pub(crate) fn hidden(words: &[&[u8]]) -> Vec<String> {
    words
        .iter()
        .map(|w| w.iter().map(|b| (b ^ 0x5A) as char).collect())
        .collect()
}

/// Text from other sites without the game's name: "the game" in its place.
pub(crate) fn clean_text(s: &str) -> String {
    let mut out = s.to_string();
    for pat in hidden(NAMES) {
        let pat = pat.as_str();
        for (from, to) in [
            (format!("{pat}'s"), "the game's".to_string()),
            (pat.to_string(), "the game".to_string()),
        ] {
            out = out.replace(&from, &to);
        }
    }
    out.replace(" PC port of the game", " PC port")
        .replace("the game PC", "the game on PC")
}

/// Whether a repo's own name carries the game's name (not shown).
pub(crate) fn names_the_game(s: &str) -> bool {
    let l = s.to_lowercase().replace(['-', '_', ' ', '.'], "");
    hidden(KEYS).iter().any(|k| l.contains(k.as_str()))
}

/// A repo link the player pasted: the project id, and the branch the link pointed at.
#[derive(Debug, PartialEq)]
pub(crate) struct GitLink {
    pub repo: String,
    pub branch: Option<String>,
}

/// A clone link from a link the player pasted, which may be a page of the repo's website
/// (GitHub `/tree/<branch>/<folder>`, GitLab `/-/tree/...`, Codeberg, Gitea and Forgejo
/// `/src/branch/...`, Bitbucket `/src/...`): the branch and folder are taken from it.
/// A link to one folder keeps it as `#folder`, so only that folder is checked out.
pub(crate) fn parse_git_link(link: &str) -> Option<GitLink> {
    let repo = parse_git_repo(link)?;
    let plain = GitLink { repo, branch: None };
    let link = link.trim();
    let full = if link.contains("://") {
        link.to_owned()
    } else {
        format!("https://{link}")
    };
    let Ok(mut url) = url::Url::parse(&full) else {
        return Some(plain);
    };
    if !matches!(url.scheme(), "https" | "http") {
        return Some(plain);
    }
    let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
    let Some(segments) = url.path_segments() else {
        return Some(plain);
    };
    let segments: Vec<String> = segments
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
        .collect();
    let Some((base, branch, folder)) = split_browse_path(&host, &segments) else {
        return Some(plain);
    };
    if branch.as_deref().is_some_and(|b| !valid_branch(b)) {
        return None;
    }
    let folder_ok = |folder: &str| {
        folder.split('/').all(|part| {
            !part.is_empty()
                && part != "."
                && part != ".."
                && part
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
        })
    };
    if folder.as_deref().is_some_and(|f| !folder_ok(f)) {
        return None;
    }
    url.set_path(&segments[..base].join("/"));
    let repo = match folder {
        // GitHub stays `owner/name`; other sites keep the clone link.
        None => parse_git_repo(url.as_str())?,
        Some(folder) => format!("{}#{folder}", url.as_str().trim_end_matches('/')),
    };
    Some(GitLink { repo, branch })
}

/// Where a repo website's page path splits: (segments of the repo itself, branch, folder).
pub(crate) fn split_browse_path(
    host: &str,
    segments: &[String],
) -> Option<(usize, Option<String>, Option<String>)> {
    let rest = |from: usize| (segments.len() > from).then(|| segments[from..].join("/"));
    // GitLab: <group/.../project>/-/tree|blob/<branch>/<folder>
    if let Some(dash) = segments.iter().position(|s| s == "-") {
        if dash >= 2
            && matches!(
                segments.get(dash + 1).map(String::as_str),
                Some("tree" | "blob")
            )
        {
            return Some((dash, segments.get(dash + 2).cloned(), rest(dash + 3)));
        }
        return None;
    }
    if segments.len() < 3 {
        return None;
    }
    match segments[2].as_str() {
        // SourceHut: ~<owner>/<name>/tree/<branch>/item/<folder>
        "tree" if host == "git.sr.ht" => {
            let folder = (segments.get(4).map(String::as_str) == Some("item"))
                .then(|| rest(5))
                .flatten();
            Some((2, segments.get(3).cloned(), folder))
        }
        // GitHub, GitHub Enterprise, Gitee: <owner>/<name>/tree|blob/<branch>/<folder>
        "tree" | "blob" => Some((2, segments.get(3).cloned(), rest(4))),
        // Gitea, Forgejo, Codeberg: <owner>/<name>/src/branch|tag|commit/<ref>/<folder>
        "src" if matches!(segments.get(3).map(String::as_str), Some("branch" | "tag")) => {
            Some((2, segments.get(4).cloned(), rest(5)))
        }
        "src" if segments.get(3).map(String::as_str) == Some("commit") => Some((2, None, rest(5))),
        // Bitbucket: <owner>/<name>/src/<branch>/<folder>
        "src" if host == "bitbucket.org" => Some((2, segments.get(3).cloned(), rest(4))),
        _ => None,
    }
}

#[cfg(test)]
#[test]
pub(crate) fn repo_website_links_become_clone_links_with_branch_and_folder() {
    let link = |s: &str| parse_git_link(s).map(|l| (l.repo, l.branch));
    assert_eq!(
        link("https://codeberg.org/fheiofhoehio/whipcream/src/branch/main/Whiplash-NVIDIA/"),
        Some((
            "https://codeberg.org/fheiofhoehio/whipcream#Whiplash-NVIDIA".into(),
            Some("main".into())
        ))
    );
    assert_eq!(
        link("https://codeberg.org/owner/project"),
        Some(("https://codeberg.org/owner/project".into(), None))
    );
    assert_eq!(
        link("https://codeberg.org/owner/project/src/branch/dev"),
        Some((
            "https://codeberg.org/owner/project".into(),
            Some("dev".into())
        ))
    );
    assert_eq!(
        link("https://github.com/Owner/Project/tree/dev"),
        Some(("Owner/Project".into(), Some("dev".into())))
    );
    assert_eq!(
        link("https://github.com/Owner/Project/tree/main/sub/dir"),
        Some((
            "https://github.com/Owner/Project#sub/dir".into(),
            Some("main".into())
        ))
    );
    assert_eq!(
        link("https://gitlab.com/group/sub/project/-/tree/main/game"),
        Some((
            "https://gitlab.com/group/sub/project#game".into(),
            Some("main".into())
        ))
    );
    assert_eq!(
        link("https://bitbucket.org/owner/project/src/main/"),
        Some((
            "https://bitbucket.org/owner/project".into(),
            Some("main".into())
        ))
    );
    assert_eq!(
        link("https://github.com/Owner/Project.git"),
        Some(("Owner/Project".into(), None))
    );
    assert!(link("https://codeberg.org/o/p/src/branch/main/a%20b").is_none());
    assert_eq!(
        link("https://git.sr.ht/~someone/project/tree/main/item/game"),
        Some((
            "https://git.sr.ht/~someone/project#game".into(),
            Some("main".into())
        ))
    );
    assert_eq!(
        link("https://gitee.com/owner/project/tree/master"),
        Some((
            "https://gitee.com/owner/project".into(),
            Some("master".into())
        ))
    );
    assert_eq!(
        link("https://git.example.org/owner/project.git"),
        Some(("https://git.example.org/owner/project.git".into(), None))
    );
    let p = |repo: &str| Project {
        repo: repo.into(),
        ..test_project()
    };
    let nested = p("https://codeberg.org/o/p#Whiplash-NVIDIA");
    assert_eq!(nested.clone_url(), "https://codeberg.org/o/p");
    assert_eq!(nested.subdir(), Some("Whiplash-NVIDIA"));
    assert_eq!(p("Owner/Project").subdir(), None);
}

/// `owner/name` from a GitHub link or `owner/name` itself.
pub(crate) fn parse_git_repo(link: &str) -> Option<String> {
    let link = link.trim();
    let normalized;
    let link = if !link.contains("://")
        && link.split('/').next()?.contains('.')
        && !link.starts_with("github.com/")
    {
        normalized = format!("https://{link}");
        &normalized
    } else {
        link
    };
    if !link.contains("://") {
        return parse_repo(link);
    }
    let mut url = url::Url::parse(link).ok()?;
    if !matches!(url.scheme(), "https" | "http" | "ssh" | "git")
        || url.host_str().is_none()
        || (url.scheme() != "ssh" && !url.username().is_empty())
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
    {
        return None;
    }
    let path = url.path().trim_end_matches('/').to_owned();
    if path.is_empty() {
        return None;
    }
    if url.host_str() == Some("github.com")
        && matches!(url.scheme(), "https" | "http")
        && url.port().is_none()
    {
        return parse_repo(url.as_str());
    }
    url.set_path(&path);
    Some(url.into())
}

#[cfg(test)]
#[test]
pub(crate) fn custom_git_links_preserve_non_github_paths_and_old_github_ids() {
    assert_eq!(
        parse_git_repo("https://github.com/Owner/Project.git").as_deref(),
        Some("Owner/Project")
    );
    assert_eq!(
        parse_git_repo("Owner/Project").as_deref(),
        Some("Owner/Project")
    );
    assert_eq!(
        parse_git_repo("gitlab.example.org/group/SubGroup/Project.git").as_deref(),
        Some("https://gitlab.example.org/group/SubGroup/Project.git")
    );
    assert_eq!(
        parse_git_repo("ssh://git@192.0.2.1:2222/group/project.git").as_deref(),
        Some("ssh://git@192.0.2.1:2222/group/project.git")
    );
    for invalid in [
        "file:///C:/",
        "ext::cmd/path",
        "https://user:password@git.example/repo",
        "https://git.example/",
    ] {
        assert!(parse_git_repo(invalid).is_none(), "{invalid}");
    }
}

pub(crate) fn parse_repo(link: &str) -> Option<String> {
    let s = link.trim().trim_end_matches('/').trim_end_matches(".git");
    let s = s
        .strip_prefix("https://github.com/")
        .or_else(|| s.strip_prefix("http://github.com/"))
        .or_else(|| s.strip_prefix("github.com/"))
        .unwrap_or(s);
    let mut parts = s.split('/');
    let (owner, name) = (parts.next()?, parts.next()?);
    let ok = |p: &str| {
        p.chars().any(|c| c.is_ascii_alphanumeric())
            && p.chars()
                .all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
    };
    (ok(owner) && ok(name)).then(|| format!("{owner}/{name}"))
}

/// A project id from the list: GitHub's `owner/name` as it is, or a clone link for a
/// project on another site, which the list writes as `codeberg.org/owner/name`.
pub(crate) fn feed_repo(raw: &str) -> Option<String> {
    let raw = raw.trim();
    if raw.contains("://") || raw.split('/').next()?.contains('.') {
        return parse_git_link(raw).map(|link| link.repo);
    }
    parse_repo(raw)?;
    Some(raw.to_owned())
}

#[cfg(test)]
#[test]
pub(crate) fn list_projects_on_other_sites_get_a_clone_link() {
    assert_eq!(
        feed_repo("codeberg.org/fheiofhoehio/whipcream").as_deref(),
        Some("https://codeberg.org/fheiofhoehio/whipcream")
    );
    assert_eq!(
        feed_repo("https://gitlab.com/group/project").as_deref(),
        Some("https://gitlab.com/group/project")
    );
    assert_eq!(
        feed_repo("github.com/Owner/Project").as_deref(),
        Some("Owner/Project")
    );
    assert_eq!(feed_repo("Owner/Project").as_deref(), Some("Owner/Project"));
    let p = Project {
        repo: feed_repo("codeberg.org/o/p").unwrap(),
        ..test_project()
    };
    assert_eq!(p.clone_url(), "https://codeberg.org/o/p");
    assert!(feed_repo("not a repo").is_none());
}

/// The public projects, best first: from VIPortLive, else from PortWatch.
pub(crate) fn fetch_projects() -> Result<Vec<Project>, String> {
    let mut errors = Vec::new();
    for (name, url) in brand::PROJECT_SOURCES {
        match fetch_list(name, url) {
            Ok(list) => return Ok(list),
            Err(e) => errors.push(e),
        }
    }
    // One per line, so the window can show each in the player's language.
    Err(errors.join("\n"))
}

/// A list of strings from the tracker, without the game's name and blanks.
pub(crate) fn texts(v: &serde_json::Value) -> Vec<String> {
    v.as_array()
        .map(|items| {
            items
                .iter()
                .filter_map(|x| x.as_str())
                .map(|s| clean_text(s.trim()))
                .filter(|s| !s.is_empty())
                .collect()
        })
        .unwrap_or_default()
}

/// One source's list. VIPortLive's feed has the same shape as PortWatch's tracker.
pub(crate) fn fetch_list(name: &str, url: &str) -> Result<Vec<Project>, String> {
    let body: serde_json::Value = ureq::get(url)
        .set("User-Agent", brand::USER_AGENT)
        .timeout(std::time::Duration::from_secs(20))
        .call()
        .map_err(|error| msg!("{name} could not be reached: {error}."))?
        .into_json()
        .map_err(|error| msg!("{name} sent something unreadable: {error}."))?;
    parse_list(name, &body)
}

/// The note on a project the list says is gone from GitHub (`stats.missing`) without saying why.
/// Settings only; the window shows its own wording.
pub(crate) const MISSING_NOTE: &str = "Its repository is no longer on GitHub.";

/// The projects in one source's list. A project whose repository is gone (taken down, or
/// `stats.missing`) stays in it, marked down: its installed copy still plays, and "Show
/// taken-down projects" lists it. Every taken-down entry is also `missing`, so leaving those
/// out hid installed builds and left the switch nothing to show.
pub(crate) fn parse_list(name: &str, body: &serde_json::Value) -> Result<Vec<Project>, String> {
    let efforts = body["efforts"]
        .as_array()
        .ok_or_else(|| msg!("{name}'s list has no projects."))?;
    // PortWatch keeps each project's scores under a field named after the game.
    let field = hidden(&[FIELD]).remove(0);
    let mut out: Vec<Project> = efforts
        .iter()
        .filter_map(|e| {
            let repo = feed_repo(e["repo"].as_str()?)?;
            if names_the_game(&repo) || names_the_game(e["name"].as_str().unwrap_or("")) {
                return None;
            }
            let missing = e["stats"]["missing"].as_bool() == Some(true);
            // A copy on another git host, while the GitHub repo is gone: installed and updated
            // from there, so the project is not marked down.
            let mirror = e["mirror"]
                .as_str()
                .and_then(feed_repo)
                .filter(|link| link.contains("://"));
            let nuked = e["nuked"]
                .as_object()
                .map(|_| clean_text(e["nuked"]["note"].as_str().unwrap_or("Taken down")))
                .or_else(|| missing.then(|| MISSING_NOTE.to_owned()))
                .filter(|_| mirror.is_none());
            if nuked.is_none() && e["stats"]["archived"].as_bool() == Some(true) {
                return None;
            }
            Some(Project {
                name: clean_text(e["name"].as_str().unwrap_or(&repo)),
                branch: e["branch"].as_str().map(str::to_string),
                gpu: e["gpu"]
                    .as_array()
                    .map(|g| {
                        g.iter()
                            .filter_map(|x| x.as_str().map(str::to_string))
                            .collect()
                    })
                    .unwrap_or_default(),
                fps: e[field.as_str()]["fps"].as_f64(),
                render: e[field.as_str()]["render"].as_f64(),
                verified: e["verification"].as_str() == Some("portwatch"),
                summary: clean_text(e["summary"].as_str().unwrap_or("")),
                highlights: texts(&e["highlights"]),
                blockers: texts(&e["blockers"]),
                listing: Listing {
                    id: e["id"].as_str().map(str::to_string),
                    // `nuked` is an object (a note on the takedown) when the project was taken down.
                    nuked,
                    mirror,
                    tier: e["tier"].as_str().map(str::to_string),
                    stars: e["stats"]["stars"].as_u64(),
                    commits7d: e["stats"]["commits7d"].as_u64(),
                },
                custom: false,
                local_exe: None,
                local_source: None,
                archive_exe: None,
                home_url: None,
                update_url: None,
                download: None,
                repo,
            })
        })
        .collect();
    let score = |p: &Project| {
        p.render.unwrap_or(0.0) * 10.0 + p.fps.unwrap_or(0.0) + if p.verified { 5.0 } else { 0.0 }
    };
    out.sort_by(|a, b| score(b).total_cmp(&score(a)));
    Ok(out)
}

/// Runs a spawned program without a console window opening (Windows).
pub(crate) fn hide_window(c: &mut Command) {
    crate::platform::configure_background_command(c);
}

/// What a repository's own page says about it: its description, its picture and its site.
#[derive(Clone, Debug, Default, PartialEq)]
pub(crate) struct RepoInfo {
    pub description: Option<String>,
    pub avatar: Option<String>,
    pub website: Option<String>,
}

/// The API URL that describes a repository, and whether it is GitHub's (which needs its own
/// error and rate-limit handling): `(url, github)`. None for a link that is not an http(s)
/// repository link with an owner and a name.
fn info_api(link: &str) -> Option<(String, bool)> {
    let url = url::Url::parse(link).ok()?;
    if !matches!(url.scheme(), "https" | "http") {
        return None;
    }
    let host = url.host_str()?.to_ascii_lowercase();
    let segments: Vec<&str> = url.path_segments()?.filter(|s| !s.is_empty()).collect();
    let owner = *segments.first()?;
    let name = segments.get(1)?.trim_end_matches(".git");
    if name.is_empty() {
        return None;
    }
    if host == "github.com" {
        return Some((format!("https://api.github.com/repos/{owner}/{name}"), true));
    }
    // Gitea and Forgejo answer the same shape (git.larpcity.xyz is one).
    Some((format!("https://{host}/api/v1/repos/{owner}/{name}"), false))
}

/// Reads a repository's description, picture and site from its host's API (GitHub, or a
/// Gitea/Forgejo instance). Best effort: None when the host does not answer or is neither.
pub(crate) fn repo_info(link: &str) -> Option<RepoInfo> {
    use std::io::Read as _;

    let (api, github) = info_api(link)?;
    let json: serde_json::Value = if github {
        serde_json::from_slice(&crate::github::get(&api, 1024 * 1024).ok()?).ok()?
    } else {
        let mut raw = Vec::new();
        crate::download::agent()
            .get(&api)
            .timeout(std::time::Duration::from_secs(8))
            .call()
            .ok()?
            .into_reader()
            .take(1024 * 1024)
            .read_to_end(&mut raw)
            .ok()?;
        serde_json::from_slice(&raw).ok()?
    };
    let text = |v: &serde_json::Value| {
        v.as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
    };
    Some(RepoInfo {
        description: text(&json["description"]),
        // GitHub puts the owner's picture under owner; Gitea at the top.
        avatar: text(&json["avatar_url"]).or_else(|| text(&json["owner"]["avatar_url"])),
        website: text(&json["website"]).or_else(|| text(&json["homepage"])),
    })
}

#[test]
fn each_repository_host_gets_its_own_api_link() {
    assert_eq!(
        info_api("https://github.com/Froizz7/Palmetto-Launcher"),
        Some((
            "https://api.github.com/repos/Froizz7/Palmetto-Launcher".into(),
            true
        ))
    );
    assert_eq!(
        info_api("https://git.larpcity.xyz/larpcity/larp"),
        Some((
            "https://git.larpcity.xyz/api/v1/repos/larpcity/larp".into(),
            false
        ))
    );
    assert_eq!(
        info_api("https://git.larpcity.xyz/larpcity/larp.git"),
        Some((
            "https://git.larpcity.xyz/api/v1/repos/larpcity/larp".into(),
            false
        ))
    );
    assert!(info_api("ssh://git@git.larpcity.xyz/larpcity/larp").is_none());
    assert!(info_api("https://git.larpcity.xyz/larpcity").is_none());
}
