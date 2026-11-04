const { contextBridge } = require('electron')

// Superfície mínima: apenas informa que o app roda no desktop.
contextBridge.exposeInMainWorld('desktop', { platform: process.platform })
