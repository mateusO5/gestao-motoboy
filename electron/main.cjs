const { app, BrowserWindow, net, protocol, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const APP_SCHEME = 'app'
const APP_ORIGIN = `${APP_SCHEME}://gestao`
const DEV_URL = process.env.ELECTRON_RENDERER_URL
const DIST_DIR = path.join(__dirname, '..', 'dist')

// O front-end empacotado é servido por um esquema próprio para ter uma origem
// estável (app://gestao), que deve constar em ALLOWED_ORIGINS da API.
protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

function serveDist(request) {
  const { pathname } = new URL(request.url)
  const relativePath = decodeURIComponent(pathname === '/' ? '/index.html' : pathname)
  const filePath = path.normalize(path.join(DIST_DIR, relativePath))

  if (!filePath.startsWith(DIST_DIR + path.sep) || !fs.existsSync(filePath)) {
    return new Response('Not found', { status: 404 })
  }

  return net.fetch(pathToFileURL(filePath).toString())
}

function isAppUrl(url) {
  return DEV_URL ? url.startsWith(DEV_URL) : url.startsWith(APP_ORIGIN)
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Gestão Motoboy',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  window.removeMenu()

  // Links externos abrem no navegador; o renderer nunca navega para fora do app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) event.preventDefault()
  })

  window.loadURL(DEV_URL ?? `${APP_ORIGIN}/index.html`)
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows()
    if (window) {
      if (window.isMinimized()) window.restore()
      window.focus()
    }
  })

  app.whenReady().then(() => {
    protocol.handle(APP_SCHEME, serveDist)
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
