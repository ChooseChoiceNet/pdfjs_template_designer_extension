# PDF Template Designer（VS Code / Cursor 拡張）

[English](./README.en.md) | **日本語**

PDF テンプレートファイル（`.pdfjs`）を、エディターで開くだけで GUI デザイナーで編集できる VS Code / Cursor 拡張です。
デザイナーは [`@pdfjs-template/designer`](https://github.com/ChooseChoiceNet/pdfjs_template_designer)、PDF の生成は [`@pdfjs-template/core`](https://github.com/ChooseChoiceNet/pdfjs_template_core) を使っています。

> デザイナーの画面・拡張のメッセージ・コマンド名は VS Code の表示言語に合わせます（日本語なら日本語、それ以外は英語）。

## 機能

- `.pdfjs` を開くとデザイナーが起動（内容は JSON のまま。保存・元に戻すは VS Code の文書と連動）
- セクション・パーツ（ラベル・日時・タイトル・住所・電話番号・宛先・表・線・画像・図形）をドラッグ＆ドロップで配置
- 複数選択・揃える・吸着・線の接続、表の詳細な書式
- システムのフォントを選択可能（拡張がフォントフォルダーから探す）
- プレビュー（PDF.js）と PDF のダウンロード（PDF バージョン・フォントの埋め込みを選択）
- コマンドで PDF を出力（値は設定値 / ダミーデータ / JSON ファイルから選ぶ）
- 色は VS Code / Cursor のテーマに追従

## 関連プロジェクト

| リポジトリ | パッケージ | 役割 |
| --- | --- | --- |
| [pdfjs_template_core](https://github.com/ChooseChoiceNet/pdfjs_template_core) | `@pdfjs-template/core` | テンプレート（`.pdfjs`）の読み書きと PDF の生成。UI を持たないライブラリ |
| [pdfjs_template_designer](https://github.com/ChooseChoiceNet/pdfjs_template_designer) | `@pdfjs-template/designer` | テンプレートを GUI で作る React コンポーネント。PDF の生成とプレビューに core を使う |
| **pdfjs_template_designer_extension** （このリポジトリ） | VS Code / Cursor 拡張 | `.pdfjs` をエディターで開くとデザイナー（designer）が起動する。PDF の出力には core を使う |

依存の向き: `core` ← `designer` ← 拡張（拡張は designer と core を同梱してビルドします）。

## インストール

[Releases](https://github.com/ChooseChoiceNet/pdfjs_template_designer_extension/releases/latest) から `pdfjs-template-designer-0.1.3.vsix` をダウンロードして入れます。動かすのに追加のライブラリは不要です（デザイナー・PDF 生成・フォントはすべて `.vsix` に同梱）。

- 「拡張機能」ビュー → 「…」 → 「VSIX からインストール…」
- またはコマンド:

```bash
code --install-extension pdfjs-template-designer-0.1.3.vsix
```

```bash
cursor --install-extension pdfjs-template-designer-0.1.3.vsix
```

### 更新

2 回目からは、拡張が自分で更新します。

- 1 日に 1 回、起動したときに GitHub の Releases に新しいバージョンがないかを確かめます
- 新しいバージョンがあれば通知が出ます。「更新する」を押すと `.vsix` をダウンロードして入れ直します
- 入れ直したあと、ウィンドウを再読み込みすると新しいバージョンになります
- コマンドパレットの「PDF Template: 更新を確認」で、いつでも確かめられます
- 自動で確かめないようにするには、設定 `pdfjsTemplate.autoUpdate` を `false` にします

`.vsix` の作り方は [開発ガイド](./docs/ja/development.md) を参照してください（ビルドには core / designer のソースが必要です）。

## 使い方

1. エクスプローラーでフォルダーを右クリック → **新しい PDF テンプレートを作成**（または空の `.pdfjs` ファイルを作って開く）
2. デザイナーでパーツを配置し、⌘S / Ctrl+S で保存
3. エディター右上の **PDF を出力**、またはプレビューの **PDF をダウンロード** で PDF を作る

## ドキュメント

| ドキュメント | 内容 |
| --- | --- |
| [使い方](./docs/ja/usage.md) | コマンド・メニュー、デザイナーでの編集、PDF の出力、フォント、制限事項 |
| [開発ガイド](./docs/ja/development.md) | ビルド・パッケージ化、構成、拡張と Webview のメッセージ、デバッグ |
| [デザイナーの操作ガイド](https://github.com/ChooseChoiceNet/pdfjs_template_designer/blob/main/docs/ja/user-guide.md) | パーツの配置・編集・ショートカット |
| [テンプレートファイル（.pdfjs）](https://github.com/ChooseChoiceNet/pdfjs_template_core/blob/main/docs/ja/template-format.md) | JSON の構造 |

## ライセンス

[Apache License 2.0](./LICENSE)。同梱フォント（BIZ UDP ゴシック / BIZ UDP 明朝）は SIL Open Font License 1.1 です（`dist/fonts/OFL.txt`）。
