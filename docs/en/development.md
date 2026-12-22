# Development guide

**English** | [日本語](../ja/development.md) ・ [Back to README](../../README.en.md)

## Requirements

- Node.js 18 or later
- Dependencies: `@pdfjs-template/core`, `@pdfjs-template/designer`, `pdf-lib`, `@pdf-lib/fontkit`, `pdfjs-dist`, `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `@types/vscode`
- The bundled fonts (BIZ UDPGothic / BIZ UDPMincho `.ttf` files and `OFL.txt`) in `public/fonts/`

> This repository assumes a monorepo (dependencies are managed by the root `package.json`, and the packages under `packages/` are referenced as source). When splitting into separate repositories, adjust `root` in `build.mjs` and the targets of the aliases (`@pdfjs-template/core` / `@pdfjs-template/designer`).

## Build

```bash
node packages/pdfjs-template-vscode/build.mjs
```

Outputs to `dist/`:

| File | Contents |
| --- | --- |
| `extension.cjs` | The extension (Node / CommonJS; everything except `vscode` is bundled) |
| `webview/webview.js` / `webview.css` | The designer (React) |
| `pdf.worker.min.mjs` | pdf.js worker for the preview |
| `cmaps/` | pdf.js CMaps (to preview fonts that are not embedded) |
| `fonts/` | Bundled fonts |

## Packaging

```bash
cd packages/pdfjs-template-vscode && npx @vscode/vsce package --no-dependencies --allow-missing-repository --skip-license --no-rewrite-relative-links -o dist-vsix/
```

This creates `dist-vsix/pdfjs-template-designer-<version>.vsix` (about 12 MB, mostly fonts).
To publish to the Marketplace, set `publisher`, `repository` and `icon` in `package.json`, add a `LICENSE`, then use `vsce publish`.

## Before a release (self-update test)

After building the `.vsix`, run this before publishing it on GitHub.
If the update code of a published version is broken, its users can no longer update by themselves.

```bash
npm run update-test -- packages/pdfjs-template-vscode
```

- Starts the installed Cursor and VS Code with throwaway folders (your own settings and extensions are not touched)
- Checks that the newest `.vsix` in `dist-vsix/` installs with the update code (`installVsix` in `src/selfUpdate.ts`)
- Publish only when it ends with "✔". It cannot start the editors inside a sandbox (such as Claude Code's)

When publishing, keep the tag `v<version>` and the file name `pdfjs-template-designer-<version>.vsix`, uploaded as a release asset (the update checks it against the SHA-256 GitHub gives it).

## Structure

| File | Role |
| --- | --- |
| `src/extension.ts` | Entry point: custom editor (`CustomTextEditorProvider`), commands, PDF export (`@pdfjs-template/core` running in Node) |
| `src/systemFonts.ts` | Lists and loads system fonts (scans the font folders, reading only the name tables) |
| `src/protocol.ts` | Message types between the extension and the webview |
| `webview/main.tsx` | Webview entry point: starts the designer with a postMessage-based `DesignerHost` |
| `webview/vscode.css` | Maps `--pjd-*` to the VS Code theme colors |
| `package.nls.json` / `package.nls.ja.json` | English / Japanese command names, etc. |
| `l10n/bundle.l10n.ja.json` | Japanese translations of the extension's messages (`vscode.l10n.t()`, English source). The display language is also passed to the designer as `InitData.locale` |
| `build.mjs` | Build script |
| `dev/harness.html` | Harness for trying the webview in a browser |

## Extension ⇔ webview messages

Webview → extension (`ToExtension`):

| type | Contents |
| --- | --- |
| `ready` | The webview is ready → the extension replies with `init` |
| `edit` | Content edited in the designer (JSON string) → applied to the document with a `WorkspaceEdit` |
| `saveFile` | Save a file (save dialog). Binary data is base64 |
| `openFile` | Open a file (open dialog) |
| `openAsText` | Reopen in the text editor |
| `listFonts` | System font list |
| `loadFont` | System font file (base64) |
| `error` | Show an error message |

Extension → webview (`ToWebview`):

| type | Contents |
| --- | --- |
| `init` | Document content, file name, and the font / worker / CMap URLs |
| `update` | The document changed on the VS Code side (text edit, undo, …) → the designer is remounted |
| `result` | Response to a request with an `id` (`ok` / `value` / `error`) |

The webview's CSP allows scripts by nonce, and fonts (`blob:` / `data:`), workers (`blob:`) and fetches (`connect-src`) only from the extension's resources.

## Debugging

- **The whole extension**: build, open this folder in VS Code, add a launch configuration with `"type": "extensionHost"` to `.vscode/launch.json`, and press F5 (Extension Development Host)
- **The webview only**: build, then run `npm run dev` at the repository root → `http://localhost:5173/packages/pdfjs-template-vscode/dev/harness.html` (mocks the VS Code API; add `?lang=en` for the English UI)
