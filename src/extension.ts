import { createEmptyDesign, defaultTemplateName, PdfTemplate, stringifyDesign, usedFontFamilies, type BuiltinFontKey, type FontSet, type Locale } from '@pdfjs-template/core'
import * as vscode from 'vscode'
import type { InitData, ToExtension, ToWebview } from './protocol'
import { registerSelfUpdate } from './selfUpdate'
import { listSystemFonts, loadSystemFont } from './systemFonts'

const VIEW_TYPE = 'pdfjsTemplate.designer'

/** UI locale of the designer webview and of new templates, following the VS Code display language */
const uiLocale = (): Locale => (/^ja\b/i.test(vscode.env.language) ? 'ja' : 'en')

const FONT_FILES: Record<BuiltinFontKey, string> = {
  gothic: 'BIZUDPGothic-Regular.ttf',
  gothicBold: 'BIZUDPGothic-Bold.ttf',
  mincho: 'BIZUDPMincho-Regular.ttf',
  minchoBold: '',
}

function nonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  return Array.from({ length: 32 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function fileFilters(accept: string): Record<string, string[]> | undefined {
  const exts = accept
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.startsWith('.'))
    .map((s) => s.slice(1))
  return exts.length ? { [exts.join(', ')]: exts } : undefined
}

/** Custom editor that edits .pdfjs files in the designer webview (the document stays JSON text) */
class DesignerProvider implements vscode.CustomTextEditorProvider {
  private readonly ctx: vscode.ExtensionContext

  constructor(ctx: vscode.ExtensionContext) {
    this.ctx = ctx
  }

  async resolveCustomTextEditor(document: vscode.TextDocument, panel: vscode.WebviewPanel): Promise<void> {
    const media = vscode.Uri.joinPath(this.ctx.extensionUri, 'dist')
    const webview = panel.webview
    webview.options = { enableScripts: true, localResourceRoots: [media] }
    webview.html = this.html(webview, media)

    /** What we wrote ourselves (change notifications for it are not sent back to the webview) */
    let lastText = document.getText()
    const post = (m: ToWebview) => webview.postMessage(m)

    const apply = async (text: string) => {
      if (text === document.getText()) return
      lastText = text
      const edit = new vscode.WorkspaceEdit()
      edit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), text)
      await vscode.workspace.applyEdit(edit)
    }

    const subs = [
      vscode.workspace.onDidChangeTextDocument((e) => {
        if (e.document.uri.toString() !== document.uri.toString() || !e.contentChanges.length) return
        const text = document.getText()
        if (text === lastText) return
        lastText = text
        void post({ type: 'update', text })
      }),
      webview.onDidReceiveMessage(async (m: ToExtension) => {
        switch (m.type) {
          case 'ready': {
            const fonts: InitData['fonts'] = {}
            for (const [k, f] of Object.entries(FONT_FILES)) {
              if (f) fonts[k as BuiltinFontKey] = webview.asWebviewUri(vscode.Uri.joinPath(media, 'fonts', f)).toString()
            }
            let text = document.getText()
            if (!text.trim()) {
              // Initialize an empty file as a new template
              const name = document.uri.path.split('/').pop()?.replace(/\.pdfjs$/i, '') || defaultTemplateName(uiLocale())
              text = stringifyDesign(createEmptyDesign(name))
              await apply(text)
            }
            void post({
              type: 'init',
              data: {
                text,
                fileName: document.uri.path.split('/').pop() ?? '',
                fonts,
                workerUri: webview.asWebviewUri(vscode.Uri.joinPath(media, 'pdf.worker.min.mjs')).toString(),
                cmapUri: webview.asWebviewUri(vscode.Uri.joinPath(media, 'cmaps')).toString() + '/',
                locale: uiLocale(),
              },
            })
            break
          }
          case 'edit':
            await apply(m.text)
            break
          case 'saveFile':
            try {
              const dir = vscode.Uri.joinPath(document.uri, '..')
              const ext = m.fileName.split('.').pop() ?? ''
              const uri = await vscode.window.showSaveDialog({
                defaultUri: vscode.Uri.joinPath(dir, m.fileName),
                filters: ext ? { [ext.toUpperCase()]: [ext] } : undefined,
              })
              if (!uri) {
                void post({ type: 'result', id: m.id, ok: false, error: vscode.l10n.t('Cancelled') })
                break
              }
              const bytes = m.binary ? base64ToBytes(m.data as string) : new TextEncoder().encode(m.data as string)
              await vscode.workspace.fs.writeFile(uri, bytes)
              void post({ type: 'result', id: m.id, ok: true, value: uri.fsPath })
              const open = ext === 'pdf' ? vscode.l10n.t('Open PDF') : undefined
              const pick = await vscode.window.showInformationMessage(vscode.l10n.t('Saved {0}', uri.fsPath), ...(open ? [open] : []))
              if (pick === open) void vscode.commands.executeCommand('vscode.open', uri)
            } catch (e) {
              void post({ type: 'result', id: m.id, ok: false, error: String(e) })
            }
            break
          case 'openFile':
            try {
              const [uri] =
                (await vscode.window.showOpenDialog({
                  defaultUri: vscode.Uri.joinPath(document.uri, '..'),
                  canSelectMany: false,
                  filters: fileFilters(m.accept),
                })) ?? []
              if (!uri) {
                void post({ type: 'result', id: m.id, ok: true, value: null })
                break
              }
              const text = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri))
              void post({ type: 'result', id: m.id, ok: true, value: { name: uri.path.split('/').pop(), text } })
            } catch (e) {
              void post({ type: 'result', id: m.id, ok: false, error: String(e) })
            }
            break
          case 'openAsText':
            void vscode.commands.executeCommand('vscode.openWith', document.uri, 'default')
            break
          case 'listFonts':
            try {
              void post({ type: 'result', id: m.id, ok: true, value: await listSystemFonts() })
            } catch (e) {
              void post({ type: 'result', id: m.id, ok: false, error: String(e) })
            }
            break
          case 'loadFont':
            try {
              const b = await loadSystemFont(m.family, m.bold)
              void post({ type: 'result', id: m.id, ok: true, value: b ? Buffer.from(b).toString('base64') : null })
            } catch (e) {
              void post({ type: 'result', id: m.id, ok: false, error: String(e) })
            }
            break
          case 'error':
            void vscode.window.showErrorMessage(m.message)
            break
        }
      }),
    ]
    panel.onDidDispose(() => subs.forEach((s) => s.dispose()))
  }

  private html(webview: vscode.Webview, media: vscode.Uri): string {
    const n = nonce()
    const js = webview.asWebviewUri(vscode.Uri.joinPath(media, 'webview', 'webview.js'))
    const css = webview.asWebviewUri(vscode.Uri.joinPath(media, 'webview', 'webview.css'))
    const src = webview.cspSource
    const csp = [
      `default-src 'none'`,
      `img-src ${src} blob: data:`,
      `style-src ${src} 'unsafe-inline'`,
      `font-src ${src} blob: data:`,
      `script-src 'nonce-${n}'`,
      `connect-src ${src}`,
      `worker-src ${src} blob:`,
    ].join('; ')
    return `<!DOCTYPE html>
<html lang="${uiLocale()}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${css}">
<title>PDF Template Designer</title>
</head>
<body>
<div id="root"></div>
<script type="module" nonce="${n}" src="${js}"></script>
</body>
</html>`
  }
}

async function readFont(ctx: vscode.ExtensionContext, file: string): Promise<Uint8Array | undefined> {
  if (!file) return undefined
  try {
    return await vscode.workspace.fs.readFile(vscode.Uri.joinPath(ctx.extensionUri, 'dist', 'fonts', file))
  } catch {
    return undefined
  }
}

/** Export a PDF directly on the extension side (Node) */
async function exportPdf(ctx: vscode.ExtensionContext, uri?: vscode.Uri) {
  uri ??= vscode.window.activeTextEditor?.document.uri ?? activeCustomUri()
  if (!uri) return void vscode.window.showWarningMessage(vscode.l10n.t('Select a .pdfjs file'))
  const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri!.toString())
  const text = open ? open.getText() : new TextDecoder().decode(await vscode.workspace.fs.readFile(uri))
  let t: PdfTemplate
  try {
    t = PdfTemplate.parse(text)
  } catch (e) {
    return void vscode.window.showErrorMessage(String(e instanceof Error ? e.message : e))
  }
  const pick = await vscode.window.showQuickPick(
    [
      { label: vscode.l10n.t('Values'), description: vscode.l10n.t('Values set in the template (dummy data where not set)'), id: 'values' },
      { label: vscode.l10n.t('Dummy data'), description: vscode.l10n.t('Values for the preview'), id: 'dummy' },
      { label: vscode.l10n.t('Values from a JSON file…'), description: vscode.l10n.t('Choose a JSON file with the variable values'), id: 'json' },
    ],
    { placeHolder: vscode.l10n.t('Values to put in the PDF') },
  )
  if (!pick) return
  let data: Record<string, unknown> | undefined
  if (pick.id === 'dummy') data = t.dummy
  if (pick.id === 'json') {
    const [f] = (await vscode.window.showOpenDialog({ filters: { JSON: ['json'] }, defaultUri: vscode.Uri.joinPath(uri, '..') })) ?? []
    if (!f) return
    try {
      data = JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(f)))
    } catch (e) {
      return void vscode.window.showErrorMessage(vscode.l10n.t('Cannot read the JSON: {0}', String(e)))
    }
  }
  const target = await vscode.window.showSaveDialog({
    defaultUri: vscode.Uri.joinPath(uri, '..', `${t.name || 'output'}.pdf`),
    filters: { PDF: ['pdf'] },
  })
  if (!target) return
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Creating the PDF…') }, async () => {
    const fonts: FontSet = {}
    for (const [k, f] of Object.entries(FONT_FILES)) {
      const b = await readFont(ctx, f)
      if (b) fonts[k as BuiltinFontKey] = b
    }
    // System fonts
    fonts.custom = {}
    for (const family of usedFontFamilies(t.design)) {
      if (family === 'gothic' || family === 'mincho') continue
      const [regular, bold] = await Promise.all([loadSystemFont(family, false).catch(() => null), loadSystemFont(family, true).catch(() => null)])
      fonts.custom[family] = { regular: regular ?? undefined, bold: bold ?? undefined }
    }
    const pdf = await t.toPdf({ fonts, data, useDummy: pick.id !== 'json' })
    await vscode.workspace.fs.writeFile(target, pdf)
  })
  const choice = await vscode.window.showInformationMessage(vscode.l10n.t('Exported {0}', target.fsPath), vscode.l10n.t('Open PDF'))
  if (choice) void vscode.commands.executeCommand('vscode.open', target)
}

function activeCustomUri(): vscode.Uri | undefined {
  const tab = vscode.window.tabGroups.activeTabGroup.activeTab
  const input = tab?.input
  return input instanceof vscode.TabInputCustom ? input.uri : input instanceof vscode.TabInputText ? input.uri : undefined
}

export function activate(ctx: vscode.ExtensionContext) {
  registerSelfUpdate(ctx, { repo: 'ChooseChoiceNet/pdfjs_template_designer_extension', section: 'pdfjsTemplate', command: 'pdfjsTemplate.checkForUpdates' })
  ctx.subscriptions.push(
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, new DesignerProvider(ctx), {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: false,
    }),
    vscode.commands.registerCommand('pdfjsTemplate.openDesigner', (uri?: vscode.Uri) => {
      uri ??= activeCustomUri()
      if (uri) void vscode.commands.executeCommand('vscode.openWith', uri, VIEW_TYPE)
    }),
    vscode.commands.registerCommand('pdfjsTemplate.openAsText', (uri?: vscode.Uri) => {
      uri ??= activeCustomUri()
      if (uri) void vscode.commands.executeCommand('vscode.openWith', uri, 'default')
    }),
    vscode.commands.registerCommand('pdfjsTemplate.exportPdf', (uri?: vscode.Uri) => exportPdf(ctx, uri)),
    vscode.commands.registerCommand('pdfjsTemplate.new', async (folder?: vscode.Uri) => {
      const base = folder ?? vscode.workspace.workspaceFolders?.[0]?.uri
      const name = await vscode.window.showInputBox({ prompt: vscode.l10n.t('Template name'), value: defaultTemplateName(uiLocale()) })
      if (!name) return
      const target = base
        ? vscode.Uri.joinPath(base, `${name.replace(/[\\/:*?"<>|]/g, '_')}.pdfjs`)
        : await vscode.window.showSaveDialog({ filters: { 'PDF Template': ['pdfjs'] } })
      if (!target) return
      try {
        await vscode.workspace.fs.stat(target)
        return void vscode.window.showWarningMessage(vscode.l10n.t('{0} already exists', target.fsPath))
      } catch {
        // Create it when it does not exist
      }
      await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(stringifyDesign(createEmptyDesign(name))))
      await vscode.commands.executeCommand('vscode.openWith', target, VIEW_TYPE)
    }),
  )
}

export function deactivate() {}
