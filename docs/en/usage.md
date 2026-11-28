# Usage

**English** | [日本語](../ja/usage.md) ・ [Back to README](../../README.en.md)

> The designer's UI and the extension's messages follow the VS Code / Cursor display language (Japanese when it is Japanese, English otherwise). Japanese labels are given in parentheses.

## Opening files

Opening a `.pdfjs` file starts the designer by default (custom editor `pdfjsTemplate.designer`).

- The document stays JSON text. Changes in the designer are applied to the document; save with ⌘S / Ctrl+S, and undo / redo are tied to the VS Code document
- Editing the JSON directly in a text editor is reflected in the designer
- An empty `.pdfjs` file is initialized as a new template named after the file
- Colors follow the VS Code / Cursor theme (the selection outline on the canvas stays blue regardless of the theme, for visibility)

## Commands and menus

| Command | Where | Action |
| --- | --- | --- |
| PDF Template: Create a New PDF Template | Right-click a folder in the Explorer | Enter a template name, create `<name>.pdfjs` and open it in the designer |
| PDF Template: Open in Designer | Right-click a `.pdfjs` file; top right of the text editor | Reopen in the designer |
| PDF Template: Open as JSON (Text) | Top right of the designer | Reopen in the text editor |
| PDF Template: Export PDF | Right-click a `.pdfjs` file; top right of the designer; Command Palette | Create and save a PDF (below) |

Command names, messages and the designer UI follow the VS Code / Cursor display language (Japanese when it is Japanese, English otherwise). To change it, run "Configure Display Language" and restart.

## Exporting PDFs

### The "Export PDF" command

The PDF is created on the extension side (Node).

1. Choose the values to put in the PDF
   - **Values (設定値)**: values set in the template (missing ones are filled with dummy data)
   - **Dummy data (ダミーデータ)**: values for previews
   - **Values from a JSON file (JSON ファイルの値…)**: pick a JSON file with variable values
2. Choose where to save
3. Open the PDF from the completion notification

The PDF version and font embedding follow the template's settings (`output`).

### From the preview

In the designer, "Preview (プレビュー)" → "⤓ Download PDF (PDF をダウンロード)" lets you choose the PDF version and per-font embedding before saving (with a save dialog). The settings are stored in the template.

## Fonts

- Bundled fonts: BIZ UDPGothic / BIZ UDPMincho (SIL OFL 1.1). Japanese text works without any setup
- System fonts: the extension scans the font folders to build the list (on first startup; under a second for hundreds of families)
  - macOS: `/System/Library/Fonts`, `/Library/Fonts`, `~/Library/Fonts`, `/System/Library/AssetsV2`
  - Windows: `%WINDIR%\Fonts`, `%LOCALAPPDATA%\Microsoft\Windows\Fonts`
  - Linux: `/usr/share/fonts`, `/usr/local/share/fonts`, `~/.fonts`, `~/.local/share/fonts`
  - `.ttf` / `.otf` / `.ttc` are supported. For a TTC, only the needed face is extracted and embedded
- Fonts that are not embedded are shown with another font where they are not installed
- Before distributing PDFs with embedded system fonts, check the font's license

## Limitations

- A document cannot be opened in more than one designer at the same time
- In remote environments (SSH / WSL / containers), system fonts are looked up in the remote side's font folders
