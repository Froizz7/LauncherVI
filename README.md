<p align="center">
  <img src="assets/banner.png" alt="LauncherVI" width="100%">
</p>

<p align="center">
  <img src="public/logo.svg" alt="Logo LauncherVI" width="84">
</p>

<h1 align="center">🚀 LauncherVI</h1>

<p align="center">
  <strong>Launcher Windows complet &amp; Command Hub pour les projets communautaires Xbox Series / VIctory / Darner / CNF (Larp) / Leonida.</strong><br/>
  Propulsé par <strong>Tauri 2</strong>, <strong>React 19</strong>, <strong>TypeScript</strong> &amp; <strong>Rust</strong> · Basé sur <a href="https://github.com/dazacode/vilauncher">VILauncher 2.2.1</a> &amp; Mandyhub.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Version-2.2.2-06b6d4?style=for-the-badge" alt="Version 2.2.2"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licence-GPL--3.0--or--later-6366f1?style=for-the-badge" alt="Licence GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Plateforme-Windows%2010%2F11%20x64-0284c7?style=for-the-badge" alt="Windows x64">
  <img src="https://img.shields.io/badge/Langues-12%20(%2B%20RTL)-22d3ee?style=for-the-badge" alt="12 Langues">
</p>

<p align="center">
  <a href="#-aper%C3%A7u">🖼️ Aperçu</a> ·
  <a href="#-nouveaut%C3%A9s--exclusivit%C3%A9s">✨ Nouveautés</a> ·
  <a href="#-t%C3%A9l%C3%A9chargement">⬇️ Téléchargement</a> ·
  <a href="#%EF%B8%8F-fonctionnalit%C3%A9s-d%C3%A9taill%C3%A9es">🛠️ Fonctionnalités</a> ·
  <a href="#-compiler-depuis-les-sources">🧱 Compiler</a> ·
  <a href="#%EF%B8%8F-mention-l%C3%A9gale">⚖️ Légal</a>
</p>

> ⚠️ **Aucun jeu n'est inclus.** LauncherVI ne contient, ne télécharge et ne distribue aucun fichier de jeu, et n'est affilié ni à Rockstar Games, ni à Take-Two Interactive, ni à aucun autre éditeur. Voir [LEGAL.md](LEGAL.md).

---

## 🧭 D'où vient LauncherVI ?

**LauncherVI** est un fork enrichi de [VILauncher](https://github.com/dazacode/vilauncher) (lui-même issu de [Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger) par Zettrox). Il réunit toute la base **VILauncher 2.2.1** (benchmark communautaire, rapports de session, 12 langues, protection des sauvegardes, actions groupées, mode développeur & agents) **et** des exclusivités propres à LauncherVI :

- 🎛️ **Double interface Simple & Avancé** : basculez instantanément entre une vue épurée sur fond d'écran dynamique et le tableau de bord complet.
- ⚡ **Support natif Darner & Leonida** : détection des binaires `darner.exe`, profils `DARNER_*` / `LEONIDA_*`, et gestion de `darner-settings.txt`.
- 🧰 **Command Hub & SDK (`Build`)** : édition directe de `victory-settings.txt` / `darner-settings.txt`, raccourcis `bindings.ini`, inspecteur de fichiers locaux, logs/crashs, sauvegardes, cache shaders et catalogue de mods.
- 📂 **Détection locale intelligente** : scan de dossiers locaux pour importer vos propres dépôts Git, workspaces Cargo ou exécutables précompilés.
- 🔄 **Migration automatique** : les réglages et builds existants de `VILauncher`, `Mandyhub` ou `VI Launcher` sont conservés au premier lancement.

---

## ⚖️ Ce que vous pouvez et ne pouvez pas faire

- ✅ **Vous pouvez le forker et le modifier** sous licence **GPL-3.0-or-later** : toute version redistribuée doit rester open-source sous la même licence, conserver les mentions de droits d'auteur et créditer Mandyhub, VILauncher et LauncherVI.
- ❌ **Pas de version propriétaire / closed-source** : toute version modifiée distribuée doit inclure son code source complet.
- 🔍 **Les projets listés appartiennent à leurs auteurs** : LauncherVI ne certifie ni ne garantit le code des projets tiers. Vérifiez toujours ce que vous exécutez.
- 🎮 **Vous devez posséder vos propres fichiers de jeu** : aucune donnée protégée par droit d'auteur n'est fournie.

---

## 🖼️ Aperçu

<p align="center">
  <img src="assets/screenshots/simple-mode.jpg" alt="Mode Simple LauncherVI" width="100%">
</p>
<p align="center"><em>🎨 <strong>Mode Simple</strong> — vue épurée avec fonds d'écran dynamiques et lancement en un clic</em></p>

<p align="center">
  <img src="assets/screenshots/launch-hub.jpg" alt="Hub de lancement" width="49%">
  <img src="assets/screenshots/library-view.jpg" alt="Bibliothèque unifiée" width="49%">
</p>
<p align="center"><em>🚀 <strong>Mode Avancé</strong> — Hub de lancement (gauche) &amp; 📚 Bibliothèque unifiée avec filtres GPU (droite)</em></p>

<p align="center">
  <img src="assets/screenshots/mods-hub.jpg" alt="Command Hub et Catalogue de mods" width="49%">
  <img src="assets/screenshots/storage-saves.jpg" alt="Gestionnaire de stockage et sauvegardes" width="49%">
</p>
<p align="center"><em>🧩 <strong>Command Hub &amp; Catalogue de mods</strong> (gauche) · 💾 <strong>Stockage &amp; Sauvegardes</strong> (droite)</em></p>

> ℹ️ *Les captures ci-dessus utilisent le mode Capture d'écran intégré (données d'exemple). Les visuels GTA VI présents dans `public/gta6/` appartiennent à Rockstar Games et servent uniquement à identifier le jeu.*

---

## ✨ Nouveautés & Exclusivités

- 🎨 **Refonte UI Simple / Avancé & Apparence** : thèmes multiples, sélecteur de fond d'écran, galerie GTA VI intégrée ou images locales (`.jpg`, `.png`, `.webp`).
- 📊 **Benchmark communautaire & Rapports de session** : FPS moyens, médiane, lows `5 %` et `1 %`, répartition par tranches, pic mémoire et comparaison *Ce build vs le précédent* après chaque session.
- 🛡️ **Avis de confiance (Trust Notice) & Confidentialité** : avertissement avant la première installation d'un projet ; anonymisation automatique des noms, chemins Windows, adresses MAC et Steam ID dans les rapports.
- 💾 **Protection des sauvegardes (Save Protection)** : point de contrôle vérifié en SHA-256 avant toute mise à jour ou rollback (optionnel dans les paramètres).
- 📋 **File d'attente & Actions groupées (Bulk)** : sélectionnez plusieurs builds (`Ctrl+clic` ou clic droit) pour installer, mettre à jour, préchauffer les shaders ou désinstaller en lot.
- 🕹️ **Manettes PS4 / PS5 en Xbox (`pad-bridge`)** : prise en charge native sous Windows (opt-in, sans Steam Input ni DS4Windows).
- 🌐 **12 langues (+ RTL)** : `English`, `Deutsch`, `繁體中文`, `简体中文`, `Français`, `Magyar`, `Español`, `Русский`, `Português (Brasil)`, `Polski`, `Türkçe` et `فارسی` (RTL).
- 🌍 **Proxy HTTP & Mode hors-ligne** : prise en charge d'un proxy HTTP pour GitHub et bandeau hors-ligne automatique.

---

## ⬇️ Téléchargement

Récupérez la dernière version dans les [Releases](../../releases/latest) :

- **Windows (portable)** : `LauncherVI.exe`
- **Windows (installateur)** : `LauncherVI_<version>_x64-setup.exe` *(si généré par la CI)*

### 🛡️ Faux positifs antivirus

Les exécutables non signés ou fraîchement compilés peuvent parfois déclencher un avertissement heuristique (ex. Trapmine). Comparez toujours le condensat **SHA-256** affiché sur la page de release. Plus de détails dans [docs/FALSE-POSITIVES.md](docs/FALSE-POSITIVES.md).

---

## 🛠️ Fonctionnalités détaillées

<details>
<summary><strong>📚 Bibliothèque, Filtres &amp; Compatibilité PC</strong></summary>

- **Catalogue unifié** : projets VIPortLive / PortWatch, dépôts Git personnels, archives ZIP précompilées et dossiers locaux détectés automatiquement.
- **Avertissements de compatibilité (Fit)** : lecture de votre GPU, RAM et CPU pour signaler les builds adaptés à votre machine.
- **Tri & Filtres** : recherche instantanée, filtrage par GPU (**NVIDIA / AMD / Intel**), compatibilité, favoris, suivis et builds personnalisés.
- **Notes de version & Changements** : affichage des commits entre votre version installée et la mise à jour disponible, avec restauration du build précédent en un clic (`Rollback`).

</details>

<details>
<summary><strong>🎛️ Command Hub, SDK, Mods &amp; Addons</strong></summary>

- **Éditeurs intégrés** : `victory-settings.txt` / `darner-settings.txt` et raccourcis `bindings.ini`.
- **Inspecteur de fichiers & Scripts** : lecture directe des `README.md`, `Cargo.toml`, scripts et exécutables d'un projet.
- **Mods & Addons** : activation/ajout de `.dll` de mods, catalogue communautaire `ViL-mods` et addons à la demande dans l'onglet Lancement.
- **Chaîne d'outils & Runtime** : détection/installation de `Git`, `Rust`, `MSVC` (`winget` / fallback `rustup-init.exe`), synchronisation récursive des sous-modules Git, `NVIDIA Streamline` et DLL `FSR`.

</details>

<details>
<summary><strong>🔧 Correctifs automatiques, Shaders &amp; Sauvegardes</strong></summary>

- **Préchauffage des shaders (Shader Warm-up)** : compilation du cache shaders et des pipelines avant le lancement sur les builds compatibles.
- **Correctifs connus (`known-problems/` & `start_fixes`)** : téléchargement vérifié en SHA-256 de l'Agility SDK, recherche de fichiers manquants, nettoyage de caches et ajustement graphique après crash mémoire/GPU.
- **Préréglages graphiques** : profils `Rapide`, `Équilibré` et `Qualité max` (console, échelle de rendu, mémoire).
- **Stockage & Sauvegardes** : détail de l'espace disque par projet (sources, build, rollback, cache shaders, saves), import/export ZIP de sauvegardes et points de contrôle.

</details>

<details>
<summary><strong>🤖 Mode Développeur, CLI &amp; Outils d'agents</strong></summary>

- **Mode Développeur (`Paramètres › Développeur`)** : conservation complète des logs, builds verbeux/diagnostics, *Exécuter dans la console*, vérifications runtime et kit développeur.
- **CLI intégrée** : `LauncherVI cli <commande>`.
- **Outil d'agent (`scripts/vilauncher-agent.mjs`)** : lecture des projets/logs, lancement de *Fix & Verify* et génération de correctifs (accès en écriture opt-in + `--yes`).
- Guide complet dans [docs/DEVELOPER.md](docs/DEVELOPER.md).

</details>

---

## 📋 Prérequis

- **Windows 10 ou 11 (64 bits)** avec **WebView2** (inclus dans Windows 11, installé automatiquement sinon).
- **Votre propre copie** des fichiers du jeu requis par les projets (`game_scarlett_master.exe`, etc.).
- **Pour compiler les projets Rust** : `Git`, `Rust` et les outils de compilation C++ Visual Studio (installables depuis le launcher).

---

## 📁 Dossiers de données

| Emplacement | Contenu |
| --- | --- |
| `%LOCALAPPDATA%\LauncherVI` | Dépôts, builds compilés, caches shaders, sauvegardes & profils (`data/`), rollbacks, patchs, logs et `backgrounds/` |
| `%APPDATA%\LauncherVI\settings.json` | Paramètres utilisateur, projets personnalisés et profils de lancement |

*(Les sauvegardes dans `data/` ne sont jamais supprimées lors des mises à jour, rollbacks ou nettoyages de cache.)*

---

## 🧱 Compiler depuis les sources

Prérequis : **Node.js 22+**, **pnpm 10+** et **Rust stable** (+ Visual Studio C++ Build Tools).

```powershell
pnpm install --frozen-lockfile
pnpm tauri dev          # Lancement en développement (hot reload)
pnpm tauri build        # Build release (.exe portable + installateur NSIS)
```

Sorties générées :
- Portable : `src-tauri\target\release\LauncherVI.exe`
- Installateur : `src-tauri\target\release\bundle\nsis\LauncherVI_<version>_x64-setup.exe`

### ✅ Vérifier le build comme la CI

```powershell
pnpm ci:check                              # install, typecheck, traductions, vite build, cargo test
node scripts/ci.mjs --only typecheck,test  # sous-ensemble rapide
node scripts/ci.mjs --tauri --keep-going   # inclut le build Tauri complet
```

---

## 🗂️ Structure du projet

| Dossier / Fichier | Rôle |
| --- | --- |
| [`src/`](src/) | Interface React (TypeScript, Tailwind CSS) |
| [`src/dev/mock.ts`](src/dev/mock.ts) | Backend simulé pour le développement navigateur |
| [`src-tauri/`](src-tauri/) | Cœur Rust (Tauri 2) : catalogue, jobs Git/Cargo, saves, presets, diagnostics |
| [`src-tauri/src/sdk.rs`](src-tauri/src/sdk.rs) | Command Hub & gestion avancée des fichiers de build / mods / saves |
| [`src-tauri/src/brand.rs`](src-tauri/src/brand.rs) | Identité, liens, dossiers et sources du catalogue |
| [`src-tauri/src/platform/`](src-tauri/src/platform/) | Couches spécifiques Windows / macOS / Linux |
| [`scripts/`](scripts/) | Vérifications CI (`ci.mjs`) et outil d'agent (`vilauncher-agent.mjs`) |

---

## 🙌 Crédits

- **LauncherVI** (Mode Simple & Avancé, Command Hub / SDK, support Darner & Leonida, bannière & documentation FR) par **Froizz7**
- Forké de **[VILauncher](https://github.com/dazacode/vilauncher)** (équipe VIPortLive) et **[Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger)** par **Zettrox** et les contributeurs de Mandyhub
- Refonte graphique de VILauncher par **ellion369**
- Portage macOS par **Dolo22**
- Support Linux par **karrot0**
- Sélecteur de sauvegardes, points de contrôle, préréglages et suivi des builds par **TheGameOnAddict**
- Traduction portugais brésilien & renommage des programmes VIctory par **ySKELLETONX**
- Traduction hongroise par **akosd127**
- Notes *What's new* pour les mises à jour de projets par **neocromicon**
- Onglet *Changes* & protection des sauvegardes par **Matartos**
- Support des manettes PS4 et PS5 par **donpolloasd**
- Retours de sécurité & avis de confiance avant première installation par **[GTA SIX Whispers](https://x.com/GTA6Whisper)**
- **VIctory** par **Marvisak** et ses contributeurs
- Liste des projets & tracker par **PortWatch**, via **VIPortLive**
- Polices : **Inter** & **Schibsted Grotesk** (SIL Open Font License), **Yellowtail** (Apache License 2.0), via Fontsource

---

## 📜 Licence

**GPL-3.0-or-later** — voir [LICENSE](LICENSE), ainsi que [SECURITY.md](SECURITY.md), [CONTRIBUTING.md](CONTRIBUTING.md) et [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Les composants tiers conservent leurs licences respectives.
