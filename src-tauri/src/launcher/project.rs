//! Project and Listing: the data of a project on the list.

use super::*;

/// What VIPortLive's list says about a project beyond the play data: its id (its page is
/// viportlive.com/projects/<id>), whether it was taken down (and why), its tier and activity.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub(crate) struct Listing {
    pub id: Option<String>,
    pub nuked: Option<String>,
    /// A copy of the repository on another git host (the list's `mirror`), as a clone link.
    /// While the GitHub repo is gone, installs and updates come from it and the project is not
    /// marked down.
    #[serde(default)]
    pub mirror: Option<String>,
    pub tier: Option<String>,
    pub stars: Option<u64>,
    pub commits7d: Option<u64>,
}

/// A project the player can pick.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub(crate) struct Project {
    #[serde(default)]
    pub listing: Listing,
    pub(crate) name: String,
    /// `owner/name` on GitHub.
    pub(crate) repo: String,
    pub(crate) branch: Option<String>,
    pub(crate) gpu: Vec<String>,
    pub(crate) fps: Option<f64>,
    pub(crate) render: Option<f64>,
    pub(crate) verified: bool,
    pub(crate) summary: String,
    pub(crate) custom: bool,
    /// A build already on this PC (not downloaded or built by the launcher).
    #[serde(default)]
    pub(crate) local_exe: Option<String>,
    #[serde(default)]
    pub(crate) local_source: Option<PathBuf>,
    #[serde(default)]
    pub(crate) archive_exe: Option<PathBuf>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) home_url: Option<String>,
    /// Another git repo the player pointed this build's updates at (a fork), from Properties.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) update_url: Option<String>,
    /// Added from a download link (download.rs): the file chosen in Add a build (its manifest
    /// key or name), empty when the link's choice for this PC is taken.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) download: Option<String>,
    /// What works, from the tracker.
    #[serde(default)]
    pub(crate) highlights: Vec<String>,
    /// What still stops it, from the tracker.
    #[serde(default)]
    pub(crate) blockers: Vec<String>,
}

pub(crate) fn is_leonida_source(dir: &Path) -> bool {
    dir.join(".leonida-root").is_file() || dir.join("apps").join("leonida").is_dir()
}

pub(crate) fn is_darner_source(dir: &Path) -> bool {
    dir.join(".darner-root").is_file() || dir.join("apps").join("darner").is_dir()
}

pub(crate) fn is_darner_project(p: &Project, exe: Option<&Path>) -> bool {
    is_darner_source(&p.source_dir())
        || exe.is_some_and(|e| {
            e.file_name()
                .is_some_and(|n| n.eq_ignore_ascii_case("darner.exe"))
        })
        || p.local_exe.as_deref().is_some_and(|e| {
            Path::new(e)
                .file_name()
                .is_some_and(|n| n.eq_ignore_ascii_case("darner.exe"))
        })
}

pub(crate) fn is_larp_source(dir: &Path) -> bool {
    dir.join(".larp-root").is_file() || dir.join("apps").join("larp").is_dir()
}

/// A larp runtime's program: LarpCity's own, or a fork's renamed binary (VODKA).
fn is_larp_program(name: &std::ffi::OsStr) -> bool {
    ["larp.exe", "vodka.exe"]
        .iter()
        .any(|exe| name.eq_ignore_ascii_case(exe))
}

/// A Vodka build: LarpCity's fork, so it also matches `is_larp_project`. Its own program name,
/// its own launcher config or the repo it is cloned from say which fork it is.
pub(crate) fn is_vodka_project(p: &Project, exe: Option<&Path>) -> bool {
    fn is_vodka_program(name: &std::ffi::OsStr) -> bool {
        name.eq_ignore_ascii_case("vodka.exe")
    }
    let exe_is_vodka = exe.is_some_and(|e| e.file_name().is_some_and(is_vodka_program));
    let local_is_vodka = p
        .local_exe
        .as_deref()
        .is_some_and(|e| Path::new(e).file_name().is_some_and(is_vodka_program));
    exe_is_vodka
        || local_is_vodka
        || p.archive_exe
            .as_deref()
            .is_some_and(|e| Path::new(e).file_name().is_some_and(is_vodka_program))
        || p.repo.eq_ignore_ascii_case("skuza-oss/vodka")
        // Vodka keeps its own settings beside its program; LarpCity does not.
        || p.source_dir().join("launcher-config.json").is_file()
}

pub(crate) fn is_larp_project(p: &Project, exe: Option<&Path>) -> bool {
    is_vodka_project(p, exe)
        || is_larp_source(&p.source_dir())
        || p.repo.to_ascii_lowercase().contains("larp-amd")
        || exe.is_some_and(|e| e.file_name().is_some_and(is_larp_program))
        || p.local_exe
            .as_deref()
            .is_some_and(|e| Path::new(e).file_name().is_some_and(is_larp_program))
        || p.archive_exe
            .as_deref()
            .is_some_and(|e| Path::new(e).file_name().is_some_and(is_larp_program))
}

impl Project {
    pub(crate) fn is_git(&self) -> bool {
        self.local_exe.is_none() && self.archive_exe.is_none() && self.local_source.is_none()
    }

    pub(crate) fn source_dir(&self) -> PathBuf {
        self.local_source
            .clone()
            .unwrap_or_else(|| repo_dir(&self.repo))
    }

    /// A source tree imported from a ZIP: built in its folder, with no git remote.
    pub(crate) fn is_source_archive(&self) -> bool {
        self.repo.starts_with("archive://") && self.is_git()
    }

    pub(crate) fn archive_program(&self) -> Option<PathBuf> {
        self.archive_exe
            .as_ref()
            .map(|exe| repo_dir(&self.repo).join(exe))
    }

    pub(crate) fn runs_standalone(&self) -> bool {
        self.archive_exe
            .as_deref()
            .is_some_and(|exe| !build_zip::is_victory(exe))
            || self.local_exe.as_deref().is_some_and(|exe| {
                !build_zip::is_victory(Path::new(exe))
                    && crate::launch_profile::for_program(Path::new(exe)).is_none()
            })
            || rust_install(&self.repo).is_some_and(|install| {
                !install.victory
                    && !is_leonida_source(&self.source_dir())
                    && !is_darner_source(&self.source_dir())
                    && !is_larp_source(&self.source_dir())
            })
    }

    /// Whether GitHub no longer has the repo: taken down, or only on a mirror now. Its releases
    /// are not looked for there.
    pub(crate) fn off_github(&self) -> bool {
        self.listing.nuked.is_some() || self.listing.mirror.is_some()
    }

    pub(crate) fn web_url(&self) -> String {
        if let Some(mirror) = &self.listing.mirror {
            return mirror.clone();
        }
        if let Some(url) = &self.home_url {
            if !url.trim().is_empty() {
                return url.clone();
            }
        }
        if self.repo.contains("://") {
            repo_link_parts(&self.repo).0.to_owned()
        } else {
            format!("https://github.com/{}", self.repo)
        }
    }

    pub(crate) fn clone_url(&self) -> String {
        // The player's own source wins: it is what they asked updates to come from.
        if let Some(url) = &self.update_url {
            return if url.contains("://") {
                url.clone()
            } else {
                format!("https://github.com/{url}.git")
            };
        }
        if let Some(mirror) = &self.listing.mirror {
            return mirror.clone();
        }
        if self.repo.contains("://") {
            repo_link_parts(&self.repo).0.to_owned()
        } else {
            format!("https://github.com/{}.git", self.repo)
        }
    }

    /// `owner/name` on GitHub where releases and versions are looked for: the player's update
    /// source when they chose one, else the project's own repo.
    pub(crate) fn release_repo(&self) -> Option<String> {
        crate::release::github_repo(self.update_url.as_deref().unwrap_or(&self.repo))
    }

    /// The folder inside the repo the project lives in, for a link to one folder of a bigger repo.
    pub(crate) fn subdir(&self) -> Option<&str> {
        repo_link_parts(&self.repo).1
    }
}

/// A link id is the clone URL, then `#folder` when the project is one folder of the repo.
pub(crate) fn repo_link_parts(repo: &str) -> (&str, Option<&str>) {
    match repo.split_once('#') {
        Some((url, folder)) if repo.contains("://") && !folder.is_empty() => (url, Some(folder)),
        _ => (repo, None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_vodka_fork_is_told_apart_from_larpcity() {
        let mut p = fixtures::test_project();
        // A plain LarpCity build stays Larp.
        p.repo = "owner/larp".into();
        assert!(!is_vodka_project(&p, None));
        assert!(!is_vodka_project(&p, Some(Path::new("x/release/larp.exe"))));
        // Its own program name, repo, or launcher-config.json say Vodka.
        assert!(is_vodka_project(&p, Some(Path::new("x/release/vodka.exe"))));
        p.repo = "skuza-oss/vodka".into();
        assert!(is_vodka_project(&p, None));
        // A Vodka build is still a Larp one: it runs the same command with LARP_ variables.
        assert!(is_larp_project(&p, None));
    }

    #[test]
    fn an_update_source_replaces_the_clone_url() {
        let mut p = fixtures::test_project();
        assert_eq!(p.clone_url(), "https://github.com/owner/test.git");
        p.update_url = Some("https://github.com/fork/test".into());
        assert_eq!(p.clone_url(), "https://github.com/fork/test");
        // A GitHub name given alone is turned into its clone link.
        p.update_url = Some("fork/test".into());
        assert_eq!(p.clone_url(), "https://github.com/fork/test.git");
        // A link the player gave as a page of another host stays as it is.
        p.update_url = Some("https://gitgud.io/fork/test".into());
        assert_eq!(p.clone_url(), "https://gitgud.io/fork/test");
    }
}
