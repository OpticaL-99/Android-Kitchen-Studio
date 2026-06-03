/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const { contextBridge, ipcRenderer } = require('electron');

// Expose secure API endpoints to the React renderer
contextBridge.exposeInMainWorld('electronAPI', {
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  readWorkspaceTree: () => ipcRenderer.invoke('read-workspace-tree'),
  readFile: (fileId) => ipcRenderer.invoke('read-file', fileId),
  saveFile: (fileId, content) => ipcRenderer.invoke('save-file', { fileId, content }),
  createFile: (parentId, name) => ipcRenderer.invoke('create-file', { parentId, name }),
  createFolder: (parentId, name) => ipcRenderer.invoke('create-folder', { parentId, name }),
  renameItem: (itemId, newName) => ipcRenderer.invoke('rename-item', { itemId, newName }),
  deleteItem: (itemId) => ipcRenderer.invoke('delete-item', itemId),
  verifyJavaStatus: () => ipcRenderer.invoke('verify-java-status'),
  downloadApktoolBin: () => ipcRenderer.invoke('download-apktool-bin'),
  selectApkDialog: () => ipcRenderer.invoke('select-apk-dialog'),
  executeApkDecode: (apkPath) => ipcRenderer.invoke('execute-apk-decode', { apkPath }),
  executeApkRebuild: () => ipcRenderer.invoke('execute-apk-rebuild'),
  onApktoolLog: (callback) => {
    const handler = (_, chunk) => callback(chunk);
    ipcRenderer.on('apktool-log', handler);
    return () => ipcRenderer.removeListener('apktool-log', handler);
  }
});
