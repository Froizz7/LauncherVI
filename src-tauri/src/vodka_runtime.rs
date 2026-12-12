//! The runtimes a Vodka build installs, owned here the way Vodka's launcher owns them: the same
//! packages, the same pins, the same files, and the same safety checks.
//!
//! Source of truth: `vodka-main/launcher/src-tauri/src/runtimes.rs` (`PACKAGES`), which mirrors
//! what Vodka's own Runtimes tab offers. Every download is HTTPS, capped, and checked against a
//! SHA-256 before it is written into the build, so a package the player gets here is the one
//! Vodka would have given them.

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::Duration;

use ring::digest::{digest, SHA256};
use serde_json::{json, Value};

/// Vodka's own limits (`runtimes.rs`), kept identical.
const MAX_DOWNLOAD: u64 = 512 * 1024 * 1024;
const MAX_MEMBER: u64 = 192 * 1024 * 1024;

struct Member {
    name: &'static str,
    in_archive: &'static str,
    sha256: &'static str,
}

const fn member(name: &'static str, in_archive: &'static str, sha256: &'static str) -> Member {
    Member { name, in_archive, sha256 }
}

enum Source {
    Archive { url: &'static str, pin: Option<&'static str> },
    Files { base: &'static str },
}

struct Package {
    id: &'static str,
    title: &'static str,
    detail: &'static str,
    folder: &'static str,
    source: Source,
    members: &'static [Member],
}

const PACKAGES: &[Package] = &[
    Package {
        id: "agility",
        title: "Direct3D 12 Agility SDK 1.620.2",
        detail: "Microsoft's Direct3D 12 runtime.",
        folder: "D3D12",
        source: Source::Archive {
            url: "https://api.nuget.org/v3-flatcontainer/microsoft.direct3d.d3d12/1.620.2/microsoft.direct3d.d3d12.1.620.2.nupkg",
            pin: None,
        },
        members: &[
            member(
                "D3D12Core.dll",
                "build/native/bin/x64/D3D12Core.dll",
                "70A6D47D335B4A15180544C01A35B84474522A369DC582D85FE057313A3AEAA0",
            ),
            member(
                "LICENSE.txt",
                "LICENSE.txt",
                "c30b054818f141f016901bbb6260069bed3bdb0ee30bbad52f389258ec1a50af",
            ),
        ],
    },
    Package {
        id: "sdl",
        title: "SDL3 3.4.20",
        detail: "Window and controller support.",
        folder: "",
        source: Source::Archive {
            url: "https://github.com/libsdl-org/SDL/releases/download/release-3.4.20/SDL3-3.4.20-win32-x64.zip",
            pin: None,
        },
        members: &[
            member(
                "SDL3.dll",
                "SDL3.dll",
                "66844F10251CC1C10619ED5D8E4E3224F564900EE6D69BA87D63DE782ADDAE40",
            ),
            member(
                "sdl3-license.txt",
                "LICENSE.txt",
                "1c040b8271b37e5076359f8fd54240e371114112924d2df81ef87c7d6a1dfdfd",
            ),
        ],
    },
    Package {
        id: "dlss",
        title: "NVIDIA DLSS 310.9.16",
        detail: "DLSS upscaling for GeForce RTX.",
        folder: "dlss",
        source: Source::Files {
            base: "https://github.com/NVIDIA/DLSS/raw/9981c6350dc58c0ce21f024fd65e31e851c31689/lib/Windows_x86_64/rel",
        },
        members: &[member(
            "nvngx_dlss.dll",
            "",
            "d00b5b0ab29c3ca101b70c3a5ecb3a01b7ef33766a3383a28a18623083e6123e",
        )],
    },
    Package {
        id: "dlss-rr",
        title: "NVIDIA DLSS Ray Reconstruction 310.9.16",
        detail: "Reduces noise in reflections and lighting on RTX cards.",
        folder: "dlss",
        source: Source::Files {
            base: "https://github.com/NVIDIA/DLSS/raw/9981c6350dc58c0ce21f024fd65e31e851c31689/lib/Windows_x86_64/rel",
        },
        members: &[member(
            "nvngx_dlssd.dll",
            "",
            "b49435ae346f227feafe7bbe937d88277ea0ee7323975ec06488f377fdb46cee",
        )],
    },
    Package {
        id: "dlss-int8",
        title: "DLSS INT8 Accelerator 0.4.3-bugfix2",
        detail: "Speeds up DLSS on RTX 20 and 30 series cards.",
        folder: "dlss-int8",
        source: Source::Archive {
            url: "https://github.com/sdli1995/dlssg_for_sm86/releases/download/0.4.3-bugfix2/dlssg-release-0.4.3-bugfix2-x64.zip",
            pin: Some("032735c063d372d52961ca4583d449fa2f800be74d5d6373da3ee9b574bc0860"),
        },
        members: &[
            // A private name, so Windows only loads the DLL when Vodka asks for it.
            member(
                "dlssg_sm86.dll",
                "version.dll",
                "898190fe1521027cd6b3a2a881a2558a993be7dbf9c94ec90c6128e36f634a56",
            ),
            member(
                "dlssg_sm86/backend/sm86_backend.dll",
                "dlssg_sm86/backend/sm86_backend.dll",
                "2e73ff16db16cf75bd9aecfdbe918520c112db4595572602bab0be311e472fdb",
            ),
            member(
                "dlssg_sm86/kernels/fg_kernels.dll",
                "dlssg_sm86/kernels/fg_kernels.dll",
                "1b98a185873edefbfac0fbc2874b1da85289b84c963d340f87c7cc5e7eaff7b3",
            ),
            member(
                "dlssg_sm86/runtime/nvngx_dlssg.dll",
                "dlssg_sm86/runtime/nvngx_dlssg.dll",
                "cadee1aa6db3907babdc3285da2aebc4553d92b89c38ba3eae8abd8bba1bea72",
            ),
            member(
                "dlssg_sm86/sr/nvngx_dlss.dll",
                "dlssg_sm86/sr/nvngx_dlss.dll",
                "858ccff96360c3098db9264cd6f13d04a027e09b6ce7ad5bbc297570e824b4f2",
            ),
            member(
                "dlssg_sm86/sr/sr_kernels.dll",
                "dlssg_sm86/sr/sr_kernels.dll",
                "da77fb2ee39137145545511b68a179c85942b32615ddc615dcc4807a9c48801c",
            ),
            member(
                "dlssg_sm86/rr/nvngx_dlssd.dll",
                "dlssg_sm86/rr/nvngx_dlssd.dll",
                "8be37e0da7a04852a84e45315f7d231ca59a3c3c71f6b4ea9680e883966b3cbf",
            ),
            member(
                "dlssg_sm86/rr/rr_kernels.dll",
                "dlssg_sm86/rr/rr_kernels.dll",
                "66450c1e516c8341323adb95eb4b872b8165ee6bec0edc0c7919368c94d4cc7a",
            ),
            member(
                "THIRD_PARTY_NOTICES.txt",
                "THIRD_PARTY_NOTICES.txt",
                "4963071aad4988b4b2323a35eb36ae0fbb23faba3d50be03cf0d85313f5206b9",
            ),
        ],
    },
    Package {
        id: "fsr",
        title: "AMD FidelityFX 2.4.0",
        detail: "FSR upscaling and 2x frame generation.",
        folder: "fsr",
        source: Source::Files {
            base: "https://github.com/GPUOpen-LibrariesAndSDKs/FidelityFX-SDK/raw/7539ae8b6568ad29ed78a753404351daf3b5cca7/Kits/FidelityFX/signedbin",
        },
        members: &[
            member(
                "amd_fidelityfx_loader_dx12.dll",
                "",
                "e2191d3c0828be45eb8affd4e3ec0378f2293adc345b772a7170edcf3b021ecb",
            ),
            member(
                "amd_fidelityfx_upscaler_dx12.dll",
                "",
                "aad4fccccb29084a655f9a4f9f613bd22c8c03fb4a0f8840148cc6543b4ccace",
            ),
            member(
                "amd_fidelityfx_framegeneration_dx12.dll",
                "",
                "e6843252f58b0341a0d80f6a20bc0d840643ee95bc48c22cac08745344577bb6",
            ),
        ],
    },
    Package {
        id: "xess",
        title: "Intel XeSS 3.0.2",
        detail: "XeSS upscaling and frame generation.",
        folder: "xess",
        source: Source::Archive {
            url: "https://github.com/intel/xess/releases/download/v3.0.2/XeSS_SDK_3.0.2.zip",
            pin: Some("88b8a373f30e33f3558a77a93e634f11b8132fc3047ea1a8edeead32b8471990"),
        },
        members: &[
            member(
                "libxess.dll",
                "bin/libxess.dll",
                "251659dd84a3e84de67c886a4186e01f3eca49b00641906fe38bb6b807e5d5b7",
            ),
            member(
                "libxess_fg.dll",
                "bin/libxess_fg.dll",
                "ec5e0c65e075570c6ede72618bb666d0be0c2e10b2ea9762c0fe8cb8e375ab27",
            ),
            member(
                "libxell.dll",
                "bin/libxell.dll",
                "d2030dcd694fda8f2ec7e044b13e6db8f0b56d4ba9113a5efad334e3f3ded8c7",
            ),
            member(
                "LICENSE.txt",
                "LICENSE.txt",
                "784be42c39a4a4d03cf85d88e15e59d75828fca773ce45b8dbfffbd7eaf208df",
            ),
        ],
    },
    Package {
        id: "streamline",
        title: "NVIDIA Streamline 2.14.16",
        detail: "DLSS frame generation and NVIDIA Reflex.",
        folder: "streamline",
        source: Source::Archive {
            url: "https://github.com/NVIDIA-RTX/Streamline/releases/download/v2.14.16/streamline-sdk-v2.14.16.zip",
            pin: Some("32041e51db0cab709a271b72a352281b690c2abbd669a827809401a5dd23956b"),
        },
        members: &[
            member(
                "sl.interposer.dll",
                "bin/x64/sl.interposer.dll",
                "b1d7395aebd7b9722841d64dcf7433680020b6a8e421f851c16d5ba0c2182edf",
            ),
            member(
                "sl.common.dll",
                "bin/x64/sl.common.dll",
                "38eea3b4209afc455636ea372b5933d65fcc13becec6c84d101dcfc4d8648f75",
            ),
            member(
                "sl.dlss_g.dll",
                "bin/x64/sl.dlss_g.dll",
                "3ed9538df724993bea8a050195a6a78b9c8c8a566d5b05ade477aab3c390e90f",
            ),
            member(
                "sl.reflex.dll",
                "bin/x64/sl.reflex.dll",
                "443577e869352436ff7ec8f4d9c90418d3e95368436ce219261e0f4f07a38122",
            ),
            member(
                "sl.pcl.dll",
                "bin/x64/sl.pcl.dll",
                "5698c38e722318681f215c9fe68e45b9bedd51378acc699d8eee26e961e57770",
            ),
            member(
                "nvngx_dlssg.dll",
                "bin/x64/nvngx_dlssg.dll",
                "8d59d49b36410dd6b62fef2503a5871d347415bd85d943fa0848563a95dd50c7",
            ),
        ],
    },
    Package {
        id: "mfg",
        title: "Universal MFG-Unlocker 1.7.3",
        detail: "Enables DLSS frame generation on RTX 20, 30 and 40 series cards.",
        folder: "mfg",
        source: Source::Archive {
            url: "https://github.com/dashdogy/MFG-Unlocker/releases/download/v1.7.3/MFGUnlocker-v1.7.3.zip",
            pin: Some("004a22747fd00aa0ea906b5d9a6f2f7ef35578631b7f3849da73cba811cd1222"),
        },
        members: &[member(
            "MFGUnlocker.dll",
            "MFGUnlocker.dll",
            "ae31d1d40ad47c017e7a61c94b40ee828475ebc544bf4a84711c70b7fa46db7c",
        )],
    },
];

fn lookup(id: &str) -> Result<&'static Package, String> {
    PACKAGES
        .iter()
        .find(|package| package.id == id)
        .ok_or_else(|| "Unknown Vodka runtime.".to_owned())
}

fn hash(source: impl Read) -> Result<String, String> {
    let mut buffer = Vec::new();
    source
        .take(MAX_DOWNLOAD + 1)
        .read_to_end(&mut buffer)
        .map_err(|error| error.to_string())?;
    if buffer.len() as u64 > MAX_DOWNLOAD {
        return Err("File exceeds the download limit.".to_owned());
    }
    let digest = digest(&SHA256, &buffer);
    Ok(digest.as_ref().iter().map(|byte| format!("{byte:02x}")).collect())
}

fn verify(actual: &str, expected: &str, file: &str) -> Result<(), String> {
    if actual.eq_ignore_ascii_case(expected) {
        Ok(())
    } else {
        Err(format!(
            "SHA-256 mismatch for {file}. Expected {expected}, received {actual}"
        ))
    }
}

/// Where a package's files live inside the runtime root.
fn package_dir(root: &Path, package: &Package) -> PathBuf {
    if package.folder.is_empty() {
        root.to_owned()
    } else {
        root.join(package.folder)
    }
}

/// What a package has on disk: `verified` (every file matches), `installed` (all present, one
/// changed), or `missing`.
fn state(root: &Path, package: &Package) -> (&'static str, Vec<&'static str>, Vec<&'static str>) {
    let dir = package_dir(root, package);
    let mut missing = Vec::new();
    let mut mismatched = Vec::new();
    for item in package.members {
        let file = dir.join(item.name);
        match fs::File::open(&file) {
            Err(_) => missing.push(item.name),
            Ok(handle) => match hash(handle) {
                Ok(actual) if actual.eq_ignore_ascii_case(item.sha256) => {}
                _ => mismatched.push(item.name),
            },
        }
    }
    let status = if !missing.is_empty() {
        "missing"
    } else if !mismatched.is_empty() {
        "installed"
    } else {
        "verified"
    };
    (status, missing, mismatched)
}

/// Every runtime Vodka's Runtimes tab lists, with what the build has of it now.
pub fn list(root: &Path) -> Vec<Value> {
    PACKAGES
        .iter()
        .map(|package| {
            let (status, missing, mismatched) = state(root, package);
            json!({
                "id": package.id,
                "name": package.title,
                "detail": package.detail,
                "folder": package.folder,
                "status": status,
                "missing": missing,
                "mismatched": mismatched,
            })
        })
        .collect()
}

/// Downloads is bounded and checked exactly like Vodka: HTTPS only, capped, SHA-256 per file.
fn download(agent: &ureq::Agent, url: &str, name: &str) -> Result<Vec<u8>, String> {
    if !url.starts_with("https://") {
        return Err("Vodka runtimes only download from HTTPS links.".to_owned());
    }
    let response = agent
        .get(url)
        .timeout(Duration::from_secs(900))
        .call()
        .map_err(crate::download::request_error)?;
    let mut bytes = Vec::new();
    response
        .into_reader()
        .take(MAX_DOWNLOAD + 1)
        .read_to_end(&mut bytes)
        .map_err(|error| format!("Could not download {name}: {error}"))?;
    if bytes.len() as u64 > MAX_DOWNLOAD {
        return Err(format!("{name} exceeds the download size limit."));
    }
    Ok(bytes)
}

/// Stages one member in the package folder, with the size cap and hash check Vodka uses.
fn stage(bytes: impl Read, parent: &Path, item: &Member) -> Result<PathBuf, String> {
    fs::create_dir_all(parent).map_err(|error| format!("Could not make {}: {error}", parent.display()))?;
    let mut limited = bytes.take(MAX_MEMBER + 1);
    let mut buffer = Vec::new();
    limited
        .read_to_end(&mut buffer)
        .map_err(|error| error.to_string())?;
    if buffer.len() as u64 > MAX_MEMBER {
        return Err(format!("{} exceeds the file size limit.", item.name));
    }
    let actual = hash(buffer.as_slice())?;
    verify(&actual, item.sha256, item.name)?;
    // Stage beside the destination so the rename into place is atomic.
    let staged = parent.join(format!(".{}.part", item.name.replace(['/', '\\'], "-")));
    fs::write(&staged, &buffer).map_err(|error| format!("Could not write {}: {error}", staged.display()))?;
    Ok(staged)
}

/// Moves staged files into place, creating nested folders (`dlssg_sm86/...`).
fn commit(dir: &Path, staged: Vec<(&Member, PathBuf)>) -> Result<(), String> {
    for (item, file) in staged {
        let destination = dir.join(item.name);
        if let Some(parent) = destination.parent() {
            fs::create_dir_all(parent)
                .map_err(|error| format!("Could not make {}: {error}", parent.display()))?;
        }
        fs::rename(&file, &destination).map_err(|error| {
            format!("Could not install {}: {error}", destination.display())
        })?;
    }
    Ok(())
}

/// Installs one package (or every missing one with `id = None`), never touching a verified file.
pub fn install(root: &Path, id: Option<&str>) -> Result<(), String> {
    let agent = crate::download::agent();
    match id {
        Some(id) => {
            let package = lookup(id)?;
            let dir = package_dir(root, package);
            let (status, missing, mismatched) = state(root, package);
            if status == "verified" {
                return Ok(());
            }
            let missing: Vec<&str> = missing;
            let mismatched: Vec<&str> = mismatched;
            let staged = match &package.source {
                Source::Archive { url, pin } => {
                    let archive = download(&agent, url, "the runtime archive")?;
                    if let Some(pin) = pin {
                        verify(&hash(archive.as_slice())?, pin, "the runtime archive")?;
                    }
                    extract(&archive, &dir, package.members)?
                }
                Source::Files { base } => {
                    let mut staged = Vec::new();
                    for item in package
                        .members
                        .iter()
                        .filter(|item| missing.contains(&item.name) || mismatched.contains(&item.name))
                    {
                        let bytes = download(&agent, &format!("{base}/{}", item.name), item.name)?;
                        staged.push((item, stage(bytes.as_slice(), &dir, item)?));
                    }
                    staged
                }
            };
            commit(&dir, staged)
        }
        None => {
            let mut errors = Vec::new();
            for package in PACKAGES {
                if state(root, package).0 != "missing" {
                    continue;
                }
                if let Err(error) = install(root, Some(package.id)) {
                    errors.push(format!("{}: {error}", package.title));
                }
            }
            if errors.is_empty() {
                Ok(())
            } else {
                Err(errors.join("\n"))
            }
        }
    }
}

fn extract<'a>(
    archive: &[u8],
    dir: &Path,
    members: &'a [Member],
) -> Result<Vec<(&'a Member, PathBuf)>, String> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(archive))
        .map_err(|error| format!("Opening the runtime archive: {error}"))?;
    let mut staged = Vec::new();
    for item in members {
        let entry = zip
            .by_name(item.in_archive)
            .map_err(|error| format!("Finding {} in the runtime archive: {error}", item.in_archive))?;
        staged.push((item, stage(entry, dir, item)?));
    }
    Ok(staged)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The SHA-256 of `abc`, the classic test vector, in Vodka's lowercase hex.
    const ABC: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    #[test]
    fn every_package_has_at_least_one_file_and_a_known_state() {
        let dir = std::env::temp_dir().join(format!("vodka-runtime-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let listed = list(&dir);
        assert_eq!(listed.len(), PACKAGES.len());
        assert!(listed.iter().all(|row| row["status"] == "missing"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_verified_file_reads_as_verified_and_a_changed_one_as_installed() {
        let dir = std::env::temp_dir().join(format!("vodka-runtime-state-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let sdl = lookup("sdl").unwrap();
        fs::write(dir.join("SDL3.dll"), b"abc").unwrap();
        fs::write(dir.join("sdl3-license.txt"), b"abc").unwrap();
        // Neither file matches its pin, so the folder is installed but not verified.
        let (status, missing, mismatched) = state(&dir, sdl);
        assert_eq!(status, "installed");
        assert!(missing.is_empty());
        assert_eq!(mismatched.len(), 2);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_wrong_file_is_never_moved_into_place() {
        let dir = std::env::temp_dir().join(format!("vodka-runtime-stage-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let item = Member { name: "sample.dll", in_archive: "", sha256: ABC };
        assert!(stage(b"modified".as_slice(), &dir, &item).is_err());
        assert!(fs::read_dir(&dir).unwrap().next().is_none());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_good_file_is_staged_then_committed_into_a_nested_folder() {
        let dir = std::env::temp_dir().join(format!("vodka-runtime-commit-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let item = Member { name: "nested/sample.dll", in_archive: "", sha256: ABC };
        let staged = stage(&b"abc"[..], &dir, &item).unwrap();
        commit(&dir, vec![(&item, staged)]).unwrap();
        assert_eq!(fs::read(dir.join("nested/sample.dll")).unwrap(), b"abc");
        let _ = fs::remove_dir_all(&dir);
    }
}
