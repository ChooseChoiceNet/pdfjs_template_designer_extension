# 開発ガイド

[English](../en/development.md) | **日本語** ・ [README に戻る](../../README.md)

## 必要なもの

- Node.js 18 以降
- 依存パッケージ: `@pdfjs-template/core`、`@pdfjs-template/designer`、`pdf-lib`、`@pdf-lib/fontkit`、`pdfjs-dist`、`react`、`react-dom`、`vite`、`@vitejs/plugin-react`、`@types/vscode`
- 同梱フォント（BIZ UDP ゴシック / 明朝の `.ttf` と `OFL.txt`）を `public/fonts/` に置く

> このリポジトリはモノレポ（ルートの `package.json` で依存を管理し、`packages/` の各パッケージをソースのまま参照）を前提にしています。別リポジトリに分けるときは、`build.mjs` の `root` と、エイリアス（`@pdfjs-template/core` / `@pdfjs-template/designer`）の参照先を調整してください。

## ビルド

```bash
node packages/pdfjs-template-vscode/build.mjs
```

`dist/` に次を出力します。

| ファイル | 内容 |
| --- | --- |
| `extension.cjs` | 拡張本体（Node / CommonJS。`vscode` 以外を同梱） |
| `webview/webview.js` / `webview.css` | デザイナー（React） |
| `pdf.worker.min.mjs` | プレビュー用の pdf.js ワーカー |
| `cmaps/` | pdf.js の CMap（埋め込まないフォントのプレビュー用） |
| `fonts/` | 同梱フォント |

## パッケージ化

```bash
cd packages/pdfjs-template-vscode && npx @vscode/vsce package --no-dependencies --allow-missing-repository --skip-license --no-rewrite-relative-links -o dist-vsix/
```

`dist-vsix/pdfjs-template-designer-<version>.vsix` ができます（約 12 MB。大半はフォント）。
Marketplace に公開するときは、`package.json` の `publisher`・`repository`・`icon` を設定し、`LICENSE` を置いてから `vsce publish` を使ってください。

## リリース前の確認（自動更新のテスト）

`.vsix` を作ったら、GitHub に公開する前に必ず次を実行します。
公開した版の更新処理が壊れていると、その版の利用者は自動では上がれなくなるためです。

```bash
npm run update-test -- packages/pdfjs-template-vscode
```

- インストールされている Cursor と VS Code を、専用の一時フォルダで起動します（普段の設定や拡張には触れません）
- `dist-vsix/` のいちばん新しい `.vsix` を、更新処理（`src/selfUpdate.ts` の `installVsix`）で入れられるかを確かめます
- 最後に「✔ どのエディタでも更新できます」と出れば公開して構いません。「✖」なら公開しないでください
- Claude Code などのサンドボックスの中ではエディタを起動できません。サンドボックスの外で実行してください

公開するときは、次の 2 つも守ります（今まで出した版の更新処理が、これを前提にしています）。

- タグは `v<version>`、ファイル名は `pdfjs-template-designer-<version>.vsix`
- `.vsix` は GitHub の Releases にファイルとして上げる（GitHub が SHA-256 を付け、更新処理がそれと照らし合わせます）

## 構成

| ファイル | 役割 |
| --- | --- |
| `src/extension.ts` | 拡張の入口。カスタムエディター（`CustomTextEditorProvider`）、コマンド、PDF 出力（`@pdfjs-template/core` を Node で実行） |
| `src/systemFonts.ts` | システムフォントの一覧と読み込み（フォントフォルダーを走査し、name テーブルだけを読む） |
| `src/protocol.ts` | 拡張 ⇔ Webview のメッセージの型 |
| `webview/main.tsx` | Webview の入口。postMessage 版の `DesignerHost` でデザイナーを起動 |
| `webview/vscode.css` | `--pjd-*` を VS Code のテーマ色に割り当てる |
| `package.nls.json` / `package.nls.ja.json` | コマンド名などの英語 / 日本語 |
| `l10n/bundle.l10n.ja.json` | 拡張のメッセージ（`vscode.l10n.t()`、原文は英語）の日本語訳。表示言語は `InitData.locale` でデザイナーにも渡す |
| `build.mjs` | ビルド |
| `dev/harness.html` | Webview をブラウザで試すためのハーネス |

## 拡張と Webview のメッセージ

Webview → 拡張（`ToExtension`）:

| type | 内容 |
| --- | --- |
| `ready` | Webview の準備ができた → 拡張は `init` を返す |
| `edit` | デザイナーで編集した内容（JSON 文字列）→ `WorkspaceEdit` で文書に反映 |
| `saveFile` | ファイルを保存（保存ダイアログ）。バイナリは base64 |
| `openFile` | ファイルを開く（開くダイアログ） |
| `openAsText` | テキストエディターで開き直す |
| `listFonts` | システムのフォント一覧 |
| `loadFont` | システムのフォントのファイル（base64） |
| `error` | エラーメッセージを表示 |

拡張 → Webview（`ToWebview`）:

| type | 内容 |
| --- | --- |
| `init` | 文書の内容・ファイル名・フォント / ワーカー / CMap の URL |
| `update` | VS Code 側（テキスト編集・元に戻す等）で文書が変わった → デザイナーを再マウント |
| `result` | `id` 付きの要求への応答（`ok` / `value` / `error`） |

Webview の CSP は、スクリプトを nonce で、フォント（`blob:` / `data:`）・ワーカー（`blob:`）・取得（`connect-src`）を拡張のリソースに限って許可しています。

## デバッグ

- **拡張全体**: ビルドしてから、このフォルダーを VS Code で開き、`.vscode/launch.json` に `"type": "extensionHost"` の起動構成を用意して F5（Extension Development Host）
- **Webview だけ**: ビルドしてから、リポジトリのルートで `npm run dev` → `http://localhost:5173/packages/pdfjs-template-vscode/dev/harness.html`（VS Code API を模擬。`?lang=en` で英語の画面）
