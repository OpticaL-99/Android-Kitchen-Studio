/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const { contextBridge, ipcRenderer } = require('electron');

// Expose secure API endpoints to the React renderer
contextBridge.exposeInMainWorld('electronAPI', {
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  readWorkspaceTree: (expandedIds) => ipcRenderer.invoke('read-workspace-tree', expandedIds),
  readFolderChildren: (folderId) => ipcRenderer.invoke('read-folder-children', folderId),
  getStartupProfile: () => ipcRenderer.invoke('get-startup-profile'),
  reportClientProfile: (data) => ipcRenderer.invoke('report-client-profile', data),
  readFile: (fileId) => ipcRenderer.invoke('read-file', fileId),
  getBinaryInfo: (fileId) => ipcRenderer.invoke('get-binary-info', fileId),
  saveFile: (fileId, content) => ipcRenderer.invoke('save-file', { fileId, content }),
  createFile: (parentId, name) => ipcRenderer.invoke('create-file', { parentId, name }),
  createFolder: (parentId, name) => ipcRenderer.invoke('create-folder', { parentId, name }),
  renameItem: (itemId, newName) => ipcRenderer.invoke('rename-item', { itemId, newName }),
  deleteItem: (itemId) => ipcRenderer.invoke('delete-item', itemId),
  verifyJavaStatus: () => ipcRenderer.invoke('verify-java-status'),
  verifyApktoolStatus: () => ipcRenderer.invoke('verify-apktool-status'),
  downloadApktoolBin: () => ipcRenderer.invoke('download-apktool-bin'),
  selectApkDialog: () => ipcRenderer.invoke('select-apk-dialog'),
  importApk: () => ipcRenderer.invoke('import-apk'),
  executeApkDecode: (apkPath) => ipcRenderer.invoke('execute-apk-decode', { apkPath }),
  executeApkRebuild: (decodedFolderId) => ipcRenderer.invoke('execute-apk-rebuild', { decodedFolderId }),
  onApktoolLog: (callback) => {
    const handler = (_, chunk) => callback(chunk);
    ipcRenderer.on('apktool-log', handler);
    return () => ipcRenderer.removeListener('apktool-log', handler);
  },
  verifyMagiskbootStatus: () => ipcRenderer.invoke('verify-magiskboot-status'),
  importBootImage: () => ipcRenderer.invoke('import-boot-image'),
  executeMagiskbootUnpack: (bootImgPath) => ipcRenderer.invoke('execute-magiskboot-unpack', { bootImgPath }),
  executeMagiskbootRepack: (unpackedFolderId) => ipcRenderer.invoke('execute-magiskboot-repack', { unpackedFolderId }),
  onMagiskbootLog: (callback) => {
    const handler = (_, chunk) => callback(chunk);
    ipcRenderer.on('magiskboot-log', handler);
    return () => ipcRenderer.removeListener('magiskboot-log', handler);
  },
  loadPartition: (filePath) => ipcRenderer.invoke('load-partition', filePath),
  unpackPartition: (partitionImg) => ipcRenderer.invoke('unpack-partition', { partitionImg }),
  readPartitionFile: (fileId) => ipcRenderer.invoke('read-partition-file', fileId),
  savePartitionFile: (fileId, content) => ipcRenderer.invoke('save-partition-file', { fileId, content }),
  repackPartition: (partitionId) => ipcRenderer.invoke('repack-partition', partitionId),
  attachPartition: () => ipcRenderer.invoke('attach-partition'),
  unpackExt4: (imagePath, targetRoot) => ipcRenderer.invoke('unpack-ext4', { imagePath, targetRoot })
});
