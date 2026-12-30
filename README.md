# Codex CLI Editor

**Turn Codex CLI terminals into chat-style editors with smart clipboard paste and familiar shortcuts.**

Click to place the cursor, select with the mouse or keyboard, copy and cut, paste text or images, undo and redo, and navigate long drafts like a desktop chat composer.

Scroll history with the mouse wheel or touchpad, or use the clickable terminal toolbar arrow buttons. On first use with a legacy bridge, choose full-screen or inline mode; use **Change Scroll Mode** to change it later. With an older bridge, use `Page Up` / `Page Down` in full-screen mode or `Shift+Page Up` / `Shift+Page Down` in inline mode.

One repository ships the complete Codex-only product: an enhanced Codex build, the `codex-cli-editor` launcher, and the `asadsaleemq.codex-cli-editor` VS Code extension. Codex CLI Editor supports Codex CLI exclusively and does not manage any other command-line assistant.

**Codex CLI Editor** is the product and technical identity everywhere. Machine-readable locations use the equivalent slug or identifier forms: `codex-cli-editor`, `asadsaleemq.codex-cli-editor`, `codexCliEditor.*`, and `%LOCALAPPDATA%\CodexCLIEditor`.

## Chat-style controls

### Keyboard shortcuts

| Shortcut | Behavior | Scope |
|---|---|---|
| `Ctrl+A` | Select the complete editable prompt. | Enhanced Codex |
| `Home` / `End` | Move to the start / end of the current prompt line. | Enhanced Codex |
| `Ctrl+Home` / `Ctrl+End` | Move to the start / end of the complete prompt. | Enhanced Codex via the extension |
| `Shift+Left` / `Shift+Right` | Extend or shrink the selection by one character. | Enhanced Codex |
| `Shift+Up` / `Shift+Down` | Extend the selection across lines. | Enhanced Codex |
| `Shift+Home` / `Shift+End` | Select to the start / end of the current line. | Enhanced Codex |
| `Ctrl+Shift+Left` / `Ctrl+Shift+Right` | Extend the selection by word. | Enhanced Codex |
| `Ctrl+Shift+Home` / `Ctrl+Shift+End` | Select to the start / end of the complete prompt. | Enhanced Codex |
| `Ctrl+C` | Copy selected prompt text; without a selection, preserve interrupt/cancel. | Enhanced Codex |
| `Ctrl+X` | Cut the selected prompt text. | Enhanced Codex |
| `Ctrl+V` | Use VS Code text paste when clipboard text is present; otherwise forward `Ctrl+V` so Codex can handle image paste. | Enhanced Codex via the extension |
| `Ctrl+Alt+V` | Force clipboard-image paste. | Enhanced Codex |
| `Ctrl+Z` | Undo the last prompt edit. | Enhanced Codex |
| `Ctrl+Shift+Z` | Redo the last undone prompt edit. | Enhanced Codex |
| `Backspace` / `Delete` | Delete the complete selected range. | Enhanced Codex |

### Mouse and scrolling

| Input | Behavior |
|---|---|
| Click | Place the prompt cursor. |
| Click and drag | Select prompt text across lines. |
| Double-click / triple-click | Select a word / line. |
| Mouse wheel / touchpad | Native Codex scrolling in full-screen mode; handoff to VS Code terminal history in inline mode, with the next edit restoring prompt interaction. |
| Completed response selection | Select and copy terminal output normally when the prompt is empty. |

Native Codex 0.180.0 already supports mouse selection, undo/redo, and full-screen scrolling. Its [keymap](https://github.com/openai/codex/blob/cc8ab2ea5654c15673ca3095fee461c88429a0c3/codex-rs/tui/src/keymap.rs) maps `Ctrl+A` to line start; the editor adds complete-draft selection and smart text/image paste.

## Capabilities

### Launcher and CLI integration

- Run enhanced Codex explicitly with `codex codex-cli-editor` or make it the default.
- Forward arguments, console-control events, exit codes, and process cleanup without shell-wrapper ambiguity.
- Inspect installation health with human-readable or JSON diagnostics.
- Adopt legitimate in-place native CLI updates while rejecting relocation or identity drift.

### Safe lifecycle management

- Verify enhanced artifacts and compatibility metadata with an embedded Ed25519 public key.
- Fail visibly for unsupported explicit enhanced requests and fall back to verified native Codex for default routes.
- Stage updates transactionally, retain signed prior releases, and support verified rollback.
- Restore native defaults at any time.
- Uninstall only owned files and PATH entries while preserving unrelated edits and pre-existing extensions.

See the [desktop composer guide](docs/DESKTOP_COMPOSER_BEHAVIOR.md) for the complete input contract.

## Install

Download the latest Windows x64 ZIP and adjacent `.sha256` file from [GitHub Releases](https://github.com/AsadSaleemQ/codex-cli-editor/releases), verify the checksum, extract the archive, and run:

```powershell
.\codex-cli-editor.exe install
```

Codex CLI Editor installs its per-user launcher and, when VS Code is available, the bundled **Codex CLI Editor** extension. Reload VS Code after installation. Named VS Code profiles must enable the extension in the profile used by the terminal.

Open a new terminal so it inherits the updated user PATH, then try:

```powershell
codex codex-cli-editor
codex-cli-editor status
codex-cli-editor doctor
```

The source repository intentionally excludes compiled release executables. Cloning the repository is for development, not installation.

### Development VSIX

Open a successful main-branch run of [Verify VS Code extension](https://github.com/AsadSaleemQ/codex-cli-editor/actions/workflows/extension.yml) and download **codex-cli-editor-development-vsix** from **Artifacts**. The download is available for 30 days and contains the VSIX and its SHA-256 checksum. Unzip it, compare `Get-FileHash -Algorithm SHA256 .\codex-cli-editor-0.4.2.vsix` with the hash in the adjacent `.sha256` file, then use **Extensions: Install from VSIX…** in VS Code. This installs the development extension separately from the signed Windows bundle.

## Choose how Codex launches

| Goal | Command |
|---|---|
| One enhanced Codex session | `codex codex-cli-editor` |
| Enhanced Codex by default | `codex-cli-editor default codex` |
| Restore native Codex | `codex-cli-editor restore codex` |
| Pass `codex-cli-editor` literally to native Codex | `codex -- codex-cli-editor` |

## Manage the installation

```text
codex-cli-editor status
codex-cli-editor doctor [--json]
codex-cli-editor update --bundle DIRECTORY
codex-cli-editor rollback [--release RELEASE]
codex-cli-editor repair --adopt-native codex
codex-cli-editor uninstall
```

Updates are explicit and bundle-based; startup never blocks on a network download. See the [update and rollback contract](docs/UPDATE_AND_ROLLBACK.md) for recovery and ownership behavior.

## Compatibility and trust

| Layer | Supported or validated baseline |
|---|---|
| Operating system | Windows 11 x64. macOS and Linux are not currently supported. |
| Editor | Microsoft VS Code 1.134, 1.135, and 1.137 validated; the extension manifest accepts VS Code `^1.90.0`. VS Code forks are untested. |
| Enhanced Codex | Codex CLI 0.172.0 (`rust-v0.172.0`) with an exact signed compatibility match. |
| Terminal | VS Code integrated terminal on the validated Windows baseline. |
| Release toolchain | Rust 1.95.0 with Windows MSVC. |

For an existing installation, extract the signed 0.2.3 Windows ZIP. From the extracted folder run `.\codex-cli-editor.exe update --bundle .`, then start a fresh Codex session.

Validated release combinations:

| Codex CLI Editor | Native Codex | Microsoft VS Code | Validation |
|---|---|---|---|
| 0.2.3 | 0.172.0 | 1.134.0, 1.135.0, 1.137.0 | Signed compatibility manifest. Automated Ctrl+A replacement tests passed. |
| 0.2.2 / 0.2.1 | 0.154.0 | 1.137.0 | Automated gates and live Windows terminal acceptance. |
| 0.2.2 / 0.2.1 | 0.154.0 | 1.134.0, 1.135.0 | Automated compatibility baselines. |
| 0.2.0 | 0.148.0 | 1.134.0, 1.135.0 | Published automated compatibility baseline. |

Compatibility is release-specific: the signed manifest enables enhanced mode only for its exact native Codex version. Versions outside this table are not claimed as tested.

Host-version drift may warn without changing the pinned enhanced binary; suspicious native-target or artifact changes fail closed.

Release assets are reproducibly built, hash-checked, provenance-attested, and finalized with a signing key that is never uploaded to GitHub. Windows may still show SmartScreen on an unsigned executable without established reputation.

## Documentation

- [Desktop composer behavior](docs/DESKTOP_COMPOSER_BEHAVIOR.md) — complete mouse, keyboard, clipboard, selection, and scrolling contract.
- [Technical guide](TECHNICAL_GUIDE.md) — architecture, process fidelity, compatibility, building, and release design.
- [Update and rollback](docs/UPDATE_AND_ROLLBACK.md) — update verification, retention, rollback, uninstall, and failure recovery.
- [Verification](docs/VERIFICATION.md) — supported baseline, automated gates, and acceptance checklist.
- [Security policy](SECURITY.md) — trust boundaries and vulnerability reporting.
- [Release notes](RELEASE_NOTES.md) — version-specific changes only.

## Project boundary

Codex CLI Editor is an independent modified build and is not affiliated with or endorsed by OpenAI or Microsoft. Codex source is used under Apache-2.0.

## Status

The latest signed Windows release is 0.2.3 for Codex 0.172.0. The clickable terminal history arrows are available in the separate 0.4.2 development VSIX. The 0.2.4 candidate targets Codex 0.180.0 and failed the clean upstream Windows baseline. Live terminal verification for that candidate remains pending.
