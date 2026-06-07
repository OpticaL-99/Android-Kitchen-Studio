/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { 
  Terminal, 
  Settings, 
  Cpu, 
  Flame, 
  Compass, 
  HelpCircle,
  FileCode,
  LayoutDashboard,
  ChefHat,
  Puzzle,
  Hammer,
  Layers
} from 'lucide-react';

import { ProjectTree, TerminalLine, ToolPlugin } from './types';
import { getInitialTree } from './initialData';
import { FileExplorer } from './components/FileExplorer';
import { CodeEditor } from './components/CodeEditor';
import { RomDashboard } from './components/RomDashboard';
import { ConsoleTerminal } from './components/ConsoleTerminal';
import { InputModal, ConfirmModal } from './components/CustomModals';
import { PluginManagerPanel } from './components/PluginManagerPanel';
import { getInitialPlugins } from './pluginsData';
import { ApkToolStudio } from './components/ApkToolStudio';
import { MagiskBootStudio } from './components/MagiskBootStudio';
import { PartitionStudio } from './components/PartitionStudio';

// Helper to construct console timestamp strings
const getTimestamp = () => {
  const now = new Date();
  return now.toTimeString().split(' ')[0];
};

const isBinaryFile = (fileName: string): boolean => {
  const name = fileName.toLowerCase();
  // Keep binary detection for boot.img, kernel, Image.gz, dtb, vbmeta, .so, .bin.
  if (name === 'boot.img' || name === 'kernel' || name === 'image.gz' || name === 'dtb' || name === 'vbmeta' || name === 'vbmeta.img') {
    return true;
  }
  if (name.endsWith('.img') || name.endsWith('.gz') || name.endsWith('.so') || name.endsWith('.bin') || name.endsWith('.dtb')) {
    return true;
  }
  return false;
};

export default function App() {
  const isElectron = typeof window !== 'undefined' && 'electronAPI' in window;

  if (typeof window !== 'undefined' && !(window as any)._fRenderStart) {
    (window as any)._fRenderStart = Date.now();
  }

  // 1. Filesystem Tree State
  const [tree, setTree] = useState<ProjectTree>(() => getInitialTree());

  // 2. Selection states
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [expandedNodeIds, setExpandedNodeIds] = useState<Set<string>>(
    () => new Set(['root', 'root/Projects'])
  );

  const expandedNodeIdsRef = useRef<Set<string>>(expandedNodeIds);
  useEffect(() => {
    expandedNodeIdsRef.current = expandedNodeIds;
  }, [expandedNodeIds]);

  // 3. Editor Tabs states
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);

  // 4. Multi-view navigation state ('dashboard' or 'editor' or 'plugins' or 'apktool' or 'magiskboot' or 'partitions')
  const [activeView, setActiveView] = useState<'dashboard' | 'editor' | 'plugins' | 'apktool' | 'magiskboot' | 'partitions'>('dashboard');
  const [isExtractingBoot, setIsExtractingBoot] = useState(false);
  const [isExtractingPartition, setIsExtractingPartition] = useState(false);

  // 4b. Phase 3 Plugins architecture state
  const [plugins, setPlugins] = useState<ToolPlugin[]>(() => getInitialPlugins());

  // 4c. Draggable Terminal Height State
  const [terminalHeight, setTerminalHeight] = useState<number>(240);
  const [terminalWidth, setTerminalWidth] = useState<number>(640);

  // 5. Scrolling Terminal line buffers state
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([
    { text: '===================================================================', type: 'info', timestamp: getTimestamp() },
    { text: '  🎓 ANDROID ROM COMPLIANT FIRMWARE KITCHEN COMPILER INITIALIZING  ', type: 'success', timestamp: getTimestamp() },
    { text: '===================================================================', type: 'info', timestamp: getTimestamp() },
    { text: 'Local sandboxed build environment configured successfully on PORT: 3000.', type: 'info', timestamp: getTimestamp() },
    { text: 'Decompressed system image formats... system.img -> system/ block directories unpacked.', type: 'info', timestamp: getTimestamp() },
    { text: 'Read properties and OTA setup updater-scripts successfully! Virtual storage matches physical structures.', type: 'success', timestamp: getTimestamp() },
    { text: 'Type "help" in the bottom console prompt or use visual selectors above to begin customization.', type: 'warn', timestamp: getTimestamp() },
  ]);

  // 6. Action-driven Modal display toggle states
  const [newFileModal, setNewFileModal] = useState<{ isOpen: boolean; targetFolder: string | null }>({
    isOpen: false,
    targetFolder: null,
  });
  const [newFolderModal, setNewFolderModal] = useState<{ isOpen: boolean; targetFolder: string | null }>({
    isOpen: false,
    targetFolder: null,
  });
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{ isOpen: boolean; nodeId: string | null }>({
    isOpen: false,
    nodeId: null,
  });
  const [renameModal, setRenameModal] = useState<{ isOpen: boolean; nodeId: string | null }>({
    isOpen: false,
    nodeId: null,
  });

  // Action: Add line items to terminal console logs
  const addTerminalLine = useCallback((text: string, type: 'info' | 'success' | 'warn' | 'error' | 'input' = 'info') => {
    setTerminalLines(prev => [...prev, { text, type, timestamp: getTimestamp() }]);
  }, []);

  // Shared Callback: Walk physical workspace directory structure and sync to state
  const syncPhysicalTree = useCallback(() => {
    const handleTreeData = (treeData: ProjectTree) => {
      setTree(treeData);
    };

    const expandedIds = Array.from(expandedNodeIdsRef.current);
    const scanStart = Date.now();

    if (isElectron && (window as any).electronAPI) {
      (window as any).electronAPI.readWorkspaceTree(expandedIds)
        .then((treeData: any) => {
          if (treeData) {
            handleTreeData(treeData);
            const scanTime = Date.now() - scanStart;
            (window as any).electronAPI.reportClientProfile({ workspaceScanTime: scanTime });
          }
        })
        .catch((err: any) => {
          console.error('Error reading native workspace tree:', err);
          addTerminalLine(`❌ Native filesystem bridge error: ${err.message}`, 'error');
        });
    } else {
      const queryParam = expandedIds.length > 0 ? `?expandedIds=${encodeURIComponent(JSON.stringify(expandedIds))}` : '';
      fetch(`/api/workspace/tree${queryParam}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.tree) {
            handleTreeData(data.tree);
          }
        })
        .catch(err => {
          console.error('Error synchronizing physical folder tree:', err);
        });
    }
  }, [isElectron, addTerminalLine]);

  useEffect(() => {
    syncPhysicalTree();
  }, [syncPhysicalTree]);

  const [electronAppInfo, setElectronAppInfo] = useState<{
    version: string;
    platform: string;
    arch: string;
    electronVersion: string;
    workspacePath: string;
  } | null>(null);

  useEffect(() => {
    if (isElectron && (window as any).electronAPI) {
      (window as any).electronAPI.getAppInfo().then((info: any) => {
        setElectronAppInfo(info);
        addTerminalLine(`[ELECTRON] Running native desktop client (v${info.version}) on ${info.platform} (${info.arch})`, 'success');
        addTerminalLine(`[ELECTRON] Active desktop workspace bound to: ${info.workspacePath}`, 'info');
      }).catch((err: any) => {
        console.error('Failed to query electron app info:', err);
      });
    }
  }, [isElectron, addTerminalLine]);

  // Handle: Save file uploaded locally from disk and invoke backend decoding
  const handleImportApk = useCallback((filename: string, base64Data: string) => {
    addTerminalLine(`=========================================`, 'info');
    addTerminalLine(`📥 IMPORTING AND DECOMPILING: ${filename}`, 'warn');
    addTerminalLine(`=========================================`, 'info');
    addTerminalLine(`Uploading custom package binary stream bytes directly into server imports directory...`, 'info');
    
    fetch('/api/apktool/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ filename, base64Data }),
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        addTerminalLine(`✔ APK file uploaded successfully to: workspace/imports/${filename}`, 'success');
        addTerminalLine(`🚀 Launching Java JVM ApkTool decompiler decode environment...`, 'warn');
        if (data.cmd) {
          addTerminalLine(`[CMD EXEC] ${data.cmd}`, 'info');
        }
        
        if (data.logs) {
          data.logs.split('\n').forEach((line: string) => {
            if (line.trim()) {
              addTerminalLine(`[APKTOOL STDOUT] ${line}`, 'info');
            }
          });
        }
        
        if (data.errors) {
          data.errors.split('\n').forEach((line: string) => {
            if (line.trim()) {
              addTerminalLine(`[APKTOOL STDERR] ${line}`, 'error');
            }
          });
        }
        
        addTerminalLine(`✔ Successful decoding. Crawling physical system directory structure...`, 'success');
        syncPhysicalTree();
        
        // Auto-expand newly imported directory structures
        const apkNameNoExt = filename.replace(/\.[^/.]+$/, '');
        const folderId = `root/workspace/decompiled/${apkNameNoExt}`;
        
        setExpandedNodeIds(prev => {
          const next = new Set(prev);
          next.add('root');
          next.add('root/workspace');
          next.add('root/workspace/decompiled');
          next.add(folderId);
          return next;
        });
        setSelectedNodeId(folderId);
        setActiveView('editor');
      } else {
        addTerminalLine(`❌ APKTool Decompilation Failed!`, 'error');
        if (data.cmd) {
          addTerminalLine(`Command: ${data.cmd}`, 'error');
        }
        if (data.errors) {
          addTerminalLine(`Stderr payload: ${data.errors}`, 'error');
        }
        if (data.logs) {
          addTerminalLine(`Stdout payload: ${data.logs}`, 'error');
        }
      }
    })
    .catch(err => {
      addTerminalLine(`❌ Network sequence anomaly: ${err.message}`, 'error');
    });
  }, [addTerminalLine, syncPhysicalTree]);

  // Action: Clear console logs
  const handleClearTerminal = useCallback(() => {
    setTerminalLines([]);
  }, []);

  // Action: Enable/Disable plugins
  const handleTogglePlugin = useCallback((id: string, active: boolean) => {
    setPlugins(prev => {
      return prev.map(p => {
        if (p.metadata.id === id) {
          if (active) {
            p.onEnable();
          } else {
            p.onDisable();
          }
          addTerminalLine(`[PLUGINS] Plugin "${p.metadata.name}" is now ${p.status.toUpperCase()}.`, active ? 'success' : 'warn');
          // Since the class mutation doesn't trigger state update by itself we construct a shallow new object copies
          return Object.create(
            Object.getPrototypeOf(p),
            Object.getOwnPropertyDescriptors(p)
          );
        }
        return p;
      });
    });
  }, [addTerminalLine]);

  // Action: Register custom tool plugin
  const handleRegisterPlugin = useCallback((newPlugin: ToolPlugin) => {
    setPlugins(prev => {
      const exists = prev.some(p => p.metadata.id === newPlugin.metadata.id);
      if (exists) return prev;
      return [...prev, newPlugin];
    });
  }, []);

  // Action: Sync real decompiled files into the editor virtual workspace
  const handleSyncDecompiledFiles = useCallback((files: Record<string, string>) => {
    setTree(prev => {
      const next = { ...prev };
      
      const workspaceId = 'root/workspace';
      if (!next[workspaceId]) {
        next[workspaceId] = {
          id: workspaceId,
          name: 'workspace',
          type: 'folder',
          parentId: 'root',
          children: []
        };
        if (next['root'] && !next['root'].children.includes(workspaceId)) {
          next['root'].children = [...next['root'].children, workspaceId];
        }
      }

      const decompiledId = 'root/workspace/decompiled';
      if (!next[decompiledId]) {
        next[decompiledId] = {
          id: decompiledId,
          name: 'decompiled',
          type: 'folder',
          parentId: workspaceId,
          children: []
        };
        if (!next[workspaceId].children.includes(decompiledId)) {
          next[workspaceId].children = [...next[workspaceId].children, decompiledId];
        }
      }

      for (const [relPath, content] of Object.entries(files)) {
        const parts = relPath.split('/');
        let currentParentId = decompiledId;

        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          const isFile = i === parts.length - 1;
          const currentId = decompiledId + '/' + parts.slice(0, i + 1).join('/');

          if (isFile) {
            next[currentId] = {
              id: currentId,
              name: part,
              type: 'file',
              parentId: currentParentId,
              children: [],
              content: content
            };
            if (!next[currentParentId].children.includes(currentId)) {
              next[currentParentId].children = [...next[currentParentId].children, currentId];
            }
          } else {
            if (!next[currentId]) {
              next[currentId] = {
                id: currentId,
                name: part,
                type: 'folder',
                parentId: currentParentId,
                children: []
              };
              if (!next[currentParentId].children.includes(currentId)) {
                next[currentParentId].children = [...next[currentParentId].children, currentId];
              }
            }
            currentParentId = currentId;
          }
        }
      }

      return next;
    });

    addTerminalLine(`[FILESYSTEM] Synced deconstructed APK files into virtual directory "workspace/decompiled". Feel free to open details in Monaco Editor!`, 'success');
  }, [addTerminalLine]);

  // Action: Toggles foldering items expanded state with on-demand lazy loading!
  const handleToggleExpandFolder = useCallback((id: string) => {
    setExpandedNodeIds(prev => {
      const next = new Set(prev);
      const isExpanding = !next.has(id);
      
      if (isExpanding) {
        next.add(id);
        
        // Find if this node needs loading
        setTree(currentTree => {
          const node = currentTree[id];
          if (node && node.type === 'folder' && !node.childrenLoaded) {
            // Initiate lazy load of children asynchronously
            Promise.resolve().then(() => {
              const fetchStart = Date.now();
              if (isElectron && (window as any).electronAPI) {
                (window as any).electronAPI.readFolderChildren(id)
                  .then((results: any) => {
                    const elapsed = Date.now() - fetchStart;
                    if (elapsed > 100) {
                      console.log(`[PERF] LazyLoaded folder children for ${id}: ${elapsed}ms`);
                    }
                    if (results && Object.keys(results).length > 0) {
                      setTree(prevTree => {
                        const updatedTree = { ...prevTree, ...results };
                        if (updatedTree[id]) {
                          updatedTree[id] = {
                            ...updatedTree[id],
                            children: results[id]?.children || [],
                            childrenLoaded: true
                          };
                        }
                        return updatedTree;
                      });
                    }
                  })
                  .catch((err: any) => console.error('Failed to lazy load children of', id, err));
              } else {
                fetch('/api/workspace/read-folder-children', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ folderId: id })
                })
                  .then(res => res.json())
                  .then(data => {
                    if (data.success && data.children) {
                      setTree(prevTree => {
                        const updatedTree = { ...prevTree, ...data.children };
                        if (updatedTree[id]) {
                          updatedTree[id] = {
                            ...updatedTree[id],
                            children: data.children[id]?.children || [],
                            childrenLoaded: true
                          };
                        }
                        return updatedTree;
                      });
                    }
                  })
                  .catch((err: any) => console.error('Failed to lazy load children of', id, err));
              }
            });
          }
          return currentTree;
        });
      } else {
        next.delete(id);
      }
      return next;
    });
  }, [isElectron]);

  // Action: Single click selects and highlights folder or file node
  const handleSelectNode = useCallback((nodeId: string) => {
    const node = tree[nodeId];
    if (!node) return;
    setSelectedNodeId(nodeId);
    if (node.type === 'folder') {
      handleToggleExpandFolder(nodeId);
    }
  }, [tree, handleToggleExpandFolder]);

  // Action: Double-click expands folder or opens file in tabbed Monaco Editor
  const handleDoubleClickNode = useCallback(async (nodeId: string) => {
    const node = tree[nodeId];
    if (!node) return;

    setSelectedNodeId(nodeId);

    if (node.type === 'folder') {
      handleToggleExpandFolder(nodeId);
      return;
    }

    const nameLower = node.name.toLowerCase();
    const extension = node.name.includes('.') ? node.name.substring(node.name.lastIndexOf('.')).toLowerCase() : '';
    const isProtected = ['.apk', '.img', '.dat', '.bin', '.so'].includes(extension) || nameLower === 'boot.img';
    
    let fileSize = 0;
    try {
      if (isElectron && (window as any).electronAPI) {
        const info = await (window as any).electronAPI.getBinaryInfo(nodeId);
        if (info && info.success) {
          fileSize = info.size;
        }
      } else {
        const res = await fetch('/api/workspace/get-binary-info', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId: nodeId })
        });
        const data = await res.json();
        if (data && data.success) {
          fileSize = data.size;
        }
      }
    } catch (err) {
      console.error('Error fetching file size metadata in handleDoubleClickNode:', err);
    }

    if (isProtected) {
      const confirmOpen = window.confirm(`This is a protected system asset or binary file (${node.name}). Are you sure you want to open it in the editor?`);
      if (!confirmOpen) {
        addTerminalLine(`[EDITOR_PROTECT] Aborted opening protected asset: ${node.name}`, 'warn');
        return;
      }
    } else if (fileSize > 5 * 1024 * 1024) {
      const confirmOpen = window.confirm(`The file "${node.name}" is larger than 5 MB (${(fileSize / (1024 * 1024)).toFixed(2)} MB). Opening large files may cause editor slow-downs. Open anyway?`);
      if (!confirmOpen) {
        addTerminalLine(`[EDITOR_PROTECT] Aborted opening large file: ${node.name} (${(fileSize / (1024 * 1024)).toFixed(2)} MB)`, 'warn');
        return;
      }
    }

    const openTabAndFocus = () => {
      setOpenTabs(prev => {
        if (prev.includes(nodeId)) return prev;
        return [...prev, nodeId];
      });
      setActiveTabId(nodeId);
      setActiveView('editor');
    };

    if (isBinaryFile(node.name)) {
      const handleBinaryInit = () => {
        setTree(prev => ({
          ...prev,
          [nodeId]: {
            ...prev[nodeId],
            content: '[BINARY_FILE_PLACEHOLDER]',
          },
        }));
        addTerminalLine(`✔ Binary file recognized: ${node.name}. Opened inspector preview.`, 'success');
        setTimeout(openTabAndFocus, 50);
      };
      
      if (node.content === undefined) {
        handleBinaryInit();
      } else {
        openTabAndFocus();
      }
      return;
    }

    if (node.content === undefined) {
      addTerminalLine(`Loading physical file content: ${node.name}...`, 'info');

      const handleFileContent = (content: string) => {
        setTree(prev => ({
          ...prev,
          [nodeId]: {
            ...prev[nodeId],
            content,
          },
        }));
        addTerminalLine(`File ${node.name} loaded successfully from physical workspace.`, 'success');
        setTimeout(openTabAndFocus, 50);
      };

      if (isElectron && (window as any).electronAPI) {
        (window as any).electronAPI.readFile(nodeId)
          .then((res: any) => {
            if (res && typeof res === 'object' && res.error) {
              addTerminalLine(`Failed to load file ${node.name}: ${res.error}`, 'error');
            } else if (res !== undefined) {
              handleFileContent(res);
            }
          })
          .catch((err: any) => {
            addTerminalLine(`Failed to load file ${node.name} via IPC: ${err.message}`, 'error');
          });
      } else {
        fetch('/api/workspace/get-file-content', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId: nodeId }),
        })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            handleFileContent(data.content);
          } else {
            addTerminalLine(`Failed to load file ${nodeId}: ${data.error}`, 'error');
          }
        })
        .catch(err => {
          addTerminalLine(`Failed to load file ${nodeId}: ${err.message}`, 'error');
        });
      }
    } else {
      openTabAndFocus();
    }
  }, [tree, handleToggleExpandFolder, addTerminalLine, isElectron]);

  // Action: Tabs index controllers
  const handleSelectTab = useCallback((id: string) => {
    setActiveTabId(id);
    setSelectedNodeId(id);
    setActiveView('editor');
  }, []);

  const handleCloseTab = useCallback((id: string) => {
    setOpenTabs(prev => {
      const remaining = prev.filter(tabId => tabId !== id);
      // Fallback active tabs focusing
      if (activeTabId === id) {
        if (remaining.length > 0) {
          const nextActive = remaining[remaining.length - 1];
          setActiveTabId(nextActive);
          setSelectedNodeId(nextActive);
        } else {
          setActiveTabId(null);
          // Return to design board if no files remain open
          setActiveView('dashboard');
        }
      }
      return remaining;
    });
  }, [activeTabId]);

  // Action: Edits file source code string
  const handleUpdateFileContent = useCallback((fileId: string, content: string) => {
    setTree(prev => {
      const node = prev[fileId];
      if (!node) return prev;
      return {
        ...prev,
        [fileId]: {
          ...node,
          content,
        },
      };
    });

    const handleSaveResult = (success: boolean, error?: string) => {
      if (success) {
        console.log(`Physically saved file ${fileId} on server.`);
      } else {
        addTerminalLine(`Failed to save file physical representation: ${error}`, 'error');
      }
    };

    if (isElectron && (window as any).electronAPI) {
      (window as any).electronAPI.saveFile(fileId, content)
        .then((res: any) => {
          handleSaveResult(res && !res.error, res?.error);
        })
        .catch((err: any) => {
          handleSaveResult(false, err.message);
        });
    } else {
      fetch('/api/workspace/save-file', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fileId, content }),
      })
      .then(res => res.json())
      .then(data => {
        handleSaveResult(data.success, data.error);
      })
      .catch(err => {
        handleSaveResult(false, err.message);
      });
    }
  }, [isElectron, addTerminalLine]);

  // Action: Recreate files quietly (used for visually installing APKS from debloater board)
  const handleRecreateNode = useCallback((id: string, name: string, type: 'file' | 'folder', parentId: string, content?: string) => {
    setTree(prev => {
      const next = { ...prev };
      next[id] = {
        id,
        name,
        type,
        parentId,
        children: [],
        content,
      };
      if (next[parentId]) {
        next[parentId] = {
          ...next[parentId],
          children: [...next[parentId].children.filter(cId => cId !== id), id], // avoid duplicates
        };
      }
      return next;
    });
    addTerminalLine(`Restored block: Created '${id}' package successfully.`, 'success');
  }, [addTerminalLine]);

  // ----------------------------------------------------
  // TOOLBAR ACTIONS IMPLEMENTATIONS
  // ----------------------------------------------------

  // Launch: Trigger "New File" Modal
  const triggerNewFileModal = useCallback(() => {
    let targetFolder = 'root';
    if (selectedNodeId && tree[selectedNodeId]) {
      const node = tree[selectedNodeId];
      if (node.type === 'folder') {
        targetFolder = node.id;
      } else if (node.parentId) {
        targetFolder = node.parentId;
      }
    }
    setNewFileModal({ isOpen: true, targetFolder });
  }, [selectedNodeId, tree]);

  // Handle: Save file and insert into Project Tree
  const handleConfirmNewFile = (fileName: string) => {
    const parentId = newFileModal.targetFolder || 'root';
    const newId = `${parentId}/${fileName}`;

    if (tree[newId]) {
      addTerminalLine(`File or Directory already exists at path: ${newId}`, 'error');
      setNewFileModal({ isOpen: false, targetFolder: null });
      return;
    }

    const handleCreationSuccess = (fileId: string) => {
      syncPhysicalTree(); // Fully sync from disk to state!

      setExpandedNodeIds(prev => {
        const next = new Set(prev);
        next.add(parentId);
        return next;
      });

      setSelectedNodeId(fileId);
      setOpenTabs(prev => {
        if (prev.includes(fileId)) return prev;
        return [...prev, fileId];
      });
      setActiveTabId(fileId);
      setActiveView('editor');
      setNewFileModal({ isOpen: false, targetFolder: null });
      addTerminalLine(`Task Successful: Created file '${fileName}' physically under [${parentId}]. Mounted in editor.`, 'success');
    };

    if (isElectron && (window as any).electronAPI) {
      (window as any).electronAPI.createFile(parentId, fileName)
        .then((res: any) => {
          if (res && typeof res === 'object' && !res.error && res.fileId) {
            handleCreationSuccess(res.fileId);
          } else {
            addTerminalLine(`Failed to create file: ${res?.error || 'Unknown error'}`, 'error');
          }
        })
        .catch((err: any) => {
          addTerminalLine(`Failed to create file via IPC: ${err.message}`, 'error');
        });
    } else {
      fetch('/api/workspace/create-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, name: fileName }),
      })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.fileId) {
          handleCreationSuccess(data.fileId);
        } else {
          addTerminalLine(`Failed to create file: ${data.error}`, 'error');
        }
      })
      .catch(err => {
        addTerminalLine(`Failed to create file: ${err.message}`, 'error');
      });
    }
  };

  // Launch: Trigger "New Folder" Modal
  const triggerNewFolderModal = useCallback(() => {
    let targetFolder = 'root';
    if (selectedNodeId && tree[selectedNodeId]) {
      const node = tree[selectedNodeId];
      if (node.type === 'folder') {
        targetFolder = node.id;
      } else if (node.parentId) {
        targetFolder = node.parentId;
      }
    }
    setNewFolderModal({ isOpen: true, targetFolder });
  }, [selectedNodeId, tree]);

  // Handle: Save folder configuration
  const handleConfirmNewFolder = (folderName: string) => {
    const parentId = newFolderModal.targetFolder || 'root';
    const newId = `${parentId}/${folderName}`;

    if (tree[newId]) {
      addTerminalLine(`Folder or File already exists at path: ${newId}`, 'error');
      setNewFolderModal({ isOpen: false, targetFolder: null });
      return;
    }

    const handleFolderSuccess = (folderId: string) => {
      syncPhysicalTree(); // Fully sync from disk to state!

      setExpandedNodeIds(prev => {
        const next = new Set(prev);
        next.add(parentId);
        next.add(folderId);
        return next;
      });

      setSelectedNodeId(folderId);
      setNewFolderModal({ isOpen: false, targetFolder: null });
      addTerminalLine(`Task Successful: Created folder directory '${folderName}' relative to [${parentId}].`, 'success');
    };

    if (isElectron && (window as any).electronAPI) {
      (window as any).electronAPI.createFolder(parentId, folderName)
        .then((res: any) => {
          if (res && typeof res === 'object' && !res.error && res.folderId) {
            handleFolderSuccess(res.folderId);
          } else {
            addTerminalLine(`Failed to create folder: ${res?.error || 'Unknown error'}`, 'error');
          }
        })
        .catch((err: any) => {
          addTerminalLine(`Failed to create folder via IPC: ${err.message}`, 'error');
        });
    } else {
      fetch('/api/workspace/create-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, name: folderName }),
      })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.folderId) {
          handleFolderSuccess(data.folderId);
        } else {
          addTerminalLine(`Failed to create folder: ${data.error}`, 'error');
        }
      })
      .catch(err => {
        addTerminalLine(`Failed to create folder: ${err.message}`, 'error');
      });
    }
  };

  // Shared Action: Delete nodes recursively (quietly directly from dashboard, or with verify modals)
  const handleDeleteNode = useCallback((nodeId: string, quiet: boolean = false) => {
    const node = tree[nodeId];
    if (!node) return;

    const parentId = node.parentId;

    const handleDeleteSuccess = () => {
      syncPhysicalTree(); // Re-read tree structure from physical disk!

      // Remove from tab headers list
      setOpenTabs(prev => prev.filter(tabId => !(tabId === nodeId || tabId.startsWith(nodeId + '/'))));

      // Handle losing focused views
      if (activeTabId && (activeTabId === nodeId || activeTabId.startsWith(nodeId + '/'))) {
        setActiveTabId(null);
        setActiveView('dashboard');
      }

      if (selectedNodeId && (selectedNodeId === nodeId || selectedNodeId.startsWith(nodeId + '/'))) {
        setSelectedNodeId(parentId && parentId !== 'root' ? parentId : null);
      }

      if (!quiet) {
        addTerminalLine(`Task Successful: Deleted '${node.name}' recursively from physical workspace.`, 'success');
      } else {
        addTerminalLine(`Debloater Script: Successfully removed system package path: '${nodeId}'`, 'warn');
      }
    };

    if (isElectron && (window as any).electronAPI) {
      (window as any).electronAPI.deleteItem(nodeId)
        .then((res: any) => {
          if (res && typeof res === 'object' && res.error) {
            addTerminalLine(`Failed to delete item ${node.name}: ${res.error}`, 'error');
          } else {
            handleDeleteSuccess();
          }
        })
        .catch((err: any) => {
          addTerminalLine(`Failed to delete item ${node.name} via IPC: ${err.message}`, 'error');
        });
    } else {
      fetch('/api/workspace/delete-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: nodeId }),
      })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          handleDeleteSuccess();
        } else {
          addTerminalLine(`Failed to delete item ${nodeId}: ${data.error}`, 'error');
        }
      })
      .catch(err => {
        addTerminalLine(`Failed to delete item ${nodeId}: ${err.message}`, 'error');
      });
    }
  }, [tree, activeTabId, selectedNodeId, isElectron, addTerminalLine, syncPhysicalTree]);

  // Launch: Trigger Confirmation Modal Dialog
  const triggerDeleteConfirmModal = useCallback(() => {
    if (!selectedNodeId || selectedNodeId === 'root') return;
    setDeleteConfirmModal({ isOpen: true, nodeId: selectedNodeId });
  }, [selectedNodeId]);

  // Handle: Confirmation success
  const handleConfirmDeleteRow = () => {
    const targetId = deleteConfirmModal.nodeId;
    if (targetId) {
      handleDeleteNode(targetId, false);
    }
    setDeleteConfirmModal({ isOpen: false, nodeId: null });
  };

  // Launch: Trigger "Rename" Modal
  const triggerRenameModal = useCallback(() => {
    if (!selectedNodeId || selectedNodeId === 'root') {
      addTerminalLine(`Cannot rename the root workspace directory.`, 'error');
      return;
    }
    setRenameModal({ isOpen: true, nodeId: selectedNodeId });
  }, [selectedNodeId, addTerminalLine]);

  // Handle: Confirm rename operation on disk
  const handleConfirmRename = (newFileName: string) => {
    const targetId = renameModal.nodeId;
    if (!targetId || !tree[targetId]) {
      setRenameModal({ isOpen: false, nodeId: null });
      return;
    }

    const oldNode = tree[targetId];
    if (oldNode.name === newFileName) {
      // Nothing changed
      setRenameModal({ isOpen: false, nodeId: null });
      return;
    }

    const handleRenameSuccess = (newId: string) => {
      syncPhysicalTree(); // Reload workspace tree recursively

      // Replace in open tab references
      setOpenTabs(prev => prev.map(tabId => {
        if (tabId === targetId) return newId;
        if (tabId.startsWith(targetId + '/')) {
          return newId + tabId.substring(targetId.length);
        }
        return tabId;
      }));

      if (activeTabId && (activeTabId === targetId || activeTabId.startsWith(targetId + '/'))) {
        if (activeTabId === targetId) {
          setActiveTabId(newId);
        } else {
          setActiveTabId(newId + activeTabId.substring(targetId.length));
        }
      }

      if (selectedNodeId && (selectedNodeId === targetId || selectedNodeId.startsWith(targetId + '/'))) {
        if (selectedNodeId === targetId) {
          setSelectedNodeId(newId);
        } else {
          setSelectedNodeId(newId + selectedNodeId.substring(targetId.length));
        }
      }

      setRenameModal({ isOpen: false, nodeId: null });
      addTerminalLine(`Task Successful: Renamed '${oldNode.name}' to '${newFileName}' physically on disk.`, 'success');
    };

    if (isElectron && (window as any).electronAPI) {
      (window as any).electronAPI.renameItem(targetId, newFileName)
        .then((res: any) => {
          if (res && typeof res === 'object' && res.error) {
            addTerminalLine(`Failed to rename: ${res.error}`, 'error');
          } else if (res && res.newId) {
            handleRenameSuccess(res.newId);
          } else {
            addTerminalLine(`Failed to rename: Unknown native error`, 'error');
          }
        })
        .catch((err: any) => {
          addTerminalLine(`Failed to rename via IPC: ${err.message}`, 'error');
        });
    } else {
      fetch('/api/workspace/rename-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: targetId, newName: newFileName }),
      })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.newId) {
          handleRenameSuccess(data.newId);
        } else {
          addTerminalLine(`Failed to rename: ${data.error}`, 'error');
        }
      })
      .catch(err => {
        addTerminalLine(`Failed to rename: ${err.message}`, 'error');
      });
    }
  };

  // Handle: Duplicate workspace item (file or folder)
  const handleDuplicateItem = useCallback((nodeId: string) => {
    const node = tree[nodeId];
    if (!node) return;

    const handleDuplicateSuccess = (newId: string) => {
      syncPhysicalTree(); // Fully sync representation
      setSelectedNodeId(newId);
      addTerminalLine(`Duplicate Successful: Duplicated '${node.name}' physically.`, 'success');
    };

    fetch('/api/workspace/duplicate-item', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: nodeId }),
    })
    .then(res => res.json())
    .then(data => {
      if (data.success && data.newId) {
        handleDuplicateSuccess(data.newId);
      } else {
        addTerminalLine(`Failed to duplicate item: ${data.error}`, 'error');
      }
    })
    .catch(err => {
      addTerminalLine(`Failed to duplicate item: ${err.message}`, 'error');
    });
  }, [tree, addTerminalLine, syncPhysicalTree]);

  // Handle: Refresh button action (Reload tree states but keep expanded paths!)
  const handleRefreshTree = useCallback(() => {
    // 1. Reset file hierarchy
    setTree(getInitialTree());

    // 2. Persist expanded folders: setExpandedNodeIds remains unchanged!

    // 3. Reset selected state nodes to clean references
    setSelectedNodeId(null);
    setOpenTabs([]);
    setActiveTabId(null);
    setActiveView('dashboard');

    addTerminalLine('🔄 Synchronizing real physical workspace files from server disk. Custom expanded folders preserved.', 'info');
    
    // Sync physical files
    syncPhysicalTree();
  }, [addTerminalLine, syncPhysicalTree]);


  // ----------------------------------------------------
  // SIMULATED COMPACTION / KITCHEN COOK COMMANDS
  // ----------------------------------------------------
  const handleCookAction = (actionType: string) => {
    switch (actionType) {
      case 'unpack':
        addTerminalLine('📦 [SCRIPT] Executing unpack-firmware.sh ...', 'warn');
        setTimeout(() => addTerminalLine('  ▶ Locating source partitions inside ROM zip package...', 'info'), 200);
        setTimeout(() => addTerminalLine('  ├─ Boot sector: Found boot.img [PAGE_SIZE=2048]', 'info'), 500);
        setTimeout(() => addTerminalLine('  ├─ System sector: Extracting system.img payload filesystem...', 'info'), 800);
        setTimeout(() => addTerminalLine('  ├─ Ramdisk block: Unfolding initramfs root architectures...', 'info'), 1100);
        setTimeout(() => {
          addTerminalLine('  ✔ Extracted system/ frameworks (1842 items) into project workspace tree successfully!', 'success');
          addTerminalLine('================== UNPACK SUCCESSFUL ==================', 'success');
        }, 1500);
        break;

      case 'pack':
        addTerminalLine('⚡ [CONF] Launching compiler bundle-repack.sh ...', 'warn');
        setTimeout(() => addTerminalLine('  ▶ Verification checks: validating configurations, file indexes...', 'info'), 200);
        setTimeout(() => {
          // Check what APKs are missing or present for customizable dynamic logging!
          const missingApks: string[] = [];
          if (!tree['root/system/app/Chrome/Chrome.apk']) missingApks.push('Chrome');
          if (!tree['root/system/app/YouTube/YouTube.apk']) missingApks.push('YouTube');
          if (!tree['root/system/app/BasicCalculator/BasicCalculator.apk']) missingApks.push('BasicCalculator');
          
          if (missingApks.length > 0) {
            addTerminalLine(`  ├─ Package Checker: [DEBLOATED] omitting: ${missingApks.join(', ')}`, 'warn');
          } else {
            addTerminalLine('  ├─ Package Checker: Preserving all stock APK system archives.', 'info');
          }
        }, 400);
        setTimeout(() => addTerminalLine('  ├─ Ramdisk pack: repacking boot.img block with tag settings...', 'info'), 700);
        setTimeout(() => addTerminalLine('  ├─ Compactor: generating flash-compatible EXT4 directory structures...', 'info'), 1000);
        setTimeout(() => addTerminalLine('  ├─ Signer: Injecting private RSA key credentials into metadata update packages...', 'info'), 1300);
        setTimeout(() => {
          addTerminalLine('  ✔ Signed zip bundles generated at: /builds/Pixel8Pro_Custom_Clean.zip', 'success');
          addTerminalLine('=================== COMPILATION COMPLETE ===================', 'success');
        }, 1600);
        break;

      case 'debloat':
        addTerminalLine('🧹 [DEBLOAT] Sweeping redundant third-party package suites...', 'warn');
        setTimeout(() => {
          handleDeleteNode('root/system/app/Chrome/Chrome.apk', true);
          handleDeleteNode('root/system/app/Chrome', true);
          handleDeleteNode('root/system/app/YouTube/YouTube.apk', true);
          handleDeleteNode('root/system/app/YouTube', true);
          addTerminalLine('  ✔ Deep Debloat Script Finished. Deleted packages, expanded partition limits by 170.8 MB.', 'success');
        }, 600);
        break;

      case 'deodex':
        addTerminalLine('⚙ [COMPILING] Re-linking ODEX framework bytecodes ...', 'warn');
        setTimeout(() => addTerminalLine('  ▶ Extracting framework-ext boot classes...', 'info'), 200);
        setTimeout(() => addTerminalLine('  ├─ Deodexing boot-framework.vdex -> jar bytecode structure...', 'info'), 500);
        setTimeout(() => addTerminalLine('  ├─ Optimizing dalvik cache instructions...', 'info'), 800);
        setTimeout(() => {
          addTerminalLine('  ✔ Framework deodex process successful. Custom frameworks ready for editing.', 'success');
        }, 1100);
        break;

      case 'optimize':
        addTerminalLine('🚀 [OPTIMIZE] Scanning build.prop for performance tunings...', 'warn');
        setTimeout(() => {
          // Adjust heap and scan delay values inside system/build.prop
          const buildProp = tree['root/system/build.prop'];
          if (buildProp && buildProp.content) {
            let txt = buildProp.content;
            txt = txt.replace('dalvik.vm.heapsize=512m', 'dalvik.vm.heapsize=1024m');
            txt = txt.replace('wifi.supplicant_scan_interval=180', 'wifi.supplicant_scan_interval=360');
            handleUpdateFileContent('root/system/build.prop', txt);
            addTerminalLine('  ├─ Upgraded dalvik.vm.heapsize performance limits to 1024m', 'success');
            addTerminalLine('  ├─ Set wifi.supplicant_scan_interval to 360 seconds (reduces battery drain)', 'success');
          }
          addTerminalLine('  ✔ All core properties visual improvements successfully injected.', 'success');
        }, 550);
        break;

      case 'root':
        addTerminalLine('🔑 [SUPERUSER] Patching kernel ramdisk with Magisk SU hook...', 'warn');
        setTimeout(() => addTerminalLine('  ▶ Fetching system-less binary packages (v27.0)...', 'info'), 150);
        setTimeout(() => addTerminalLine('  ├─ Unpacking boot kernel structure...', 'info'), 350);
        setTimeout(() => addTerminalLine('  ├─ Patching ramdisk file: init.rc root scripts...', 'success'), 650);
        setTimeout(() => {
          addTerminalLine('  ✔ Injecting Magisk boot configs successfully complete.', 'success');
        }, 950);
        break;

      case 'root-remove':
        addTerminalLine('🔒 [SUPERUSER] Reverting boot partition roots to stock...', 'warn');
        setTimeout(() => {
          addTerminalLine('  ✔ Magisk modifications purged from update execution sequences.', 'success');
        }, 400);
        break;

      default:
        break;
    }
  };


  return (
    <div className="flex h-screen w-screen flex-col bg-[#2a2a2a] text-slate-100 overflow-hidden font-sans">
      
      {/* Top Application Ribbon Header */}
      <header className="flex h-14 items-center justify-between border-b border-[#222222] bg-[#141414] px-6 shrink-0 select-none">
        
        {/* Brand Group */}
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 p-1.5 text-blue-400 font-bold">
            <ChefHat className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-sans text-xs font-black tracking-wider uppercase text-white">Android ROM Kitchen</span>
            <span className="font-mono text-[9px] text-slate-400">FIRMWARE MODIFICATION UTILITY • PHASE 3</span>
          </div>
        </div>

        {/* View Selection Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveView('dashboard')}
            className={`flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold tracking-wide transition-all duration-150 cursor-pointer ${
              activeView === 'dashboard'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Visual Dashboard
          </button>
          
          <button
            onClick={() => {
              if (openTabs.length > 0) {
                setActiveView('editor');
              } else {
                addTerminalLine('No files open. Double-click a file in the explorer tree to open the editor.', 'warn');
              }
            }}
            disabled={openTabs.length === 0}
            className={`flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold tracking-wide transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
              activeView === 'editor'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <FileCode className="h-3.5 w-3.5" />
            Monaco Editor {openTabs.length > 0 && `(${openTabs.length})`}
          </button>

          <button
            onClick={() => setActiveView('plugins')}
            className={`flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold tracking-wide transition-all duration-150 cursor-pointer ${
              activeView === 'plugins'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Puzzle className="h-3.5 w-3.5" />
            Plugins Manager ({plugins.length})
          </button>

          <button
            onClick={() => setActiveView('apktool')}
            className={`flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold tracking-wide transition-all duration-150 cursor-pointer ${
              activeView === 'apktool'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Hammer className="h-3.5 w-3.5" />
            APKTool Studio
          </button>

          <button
            onClick={() => setActiveView('magiskboot')}
            className={`flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold tracking-wide transition-all duration-150 cursor-pointer ${
              activeView === 'magiskboot'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            MagiskBoot Studio
          </button>

          <button
            onClick={() => setActiveView('partitions')}
            className={`flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold tracking-wide transition-all duration-150 cursor-pointer ${
              activeView === 'partitions'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Partition Studio
          </button>
        </div>

        {/* Utility statistics/links */}
        <div className="hidden md:flex items-center gap-4 animate-in fade-in duration-300">
          <div className="flex flex-col items-end font-mono text-[9px] text-slate-500">
            {isElectron ? (
              <>
                <span className="text-emerald-400 font-bold">● DESKTOP ACTIVE (ELECTRON)</span>
                <span>WORKSPACE: {electronAppInfo?.workspacePath || 'C:\\AndroidKitchen\\'}</span>
              </>
            ) : (
              <>
                <span>PLATFORM: PORT 3000 ACTIVE</span>
                <span>OS BIND: PIXEL 8 PRO STOCK</span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Container Split Grid */}
      <div className="flex flex-1 min-h-0 w-full overflow-hidden">
        
        {/* Left Explorer Drawer */}
        <aside className="w-72 shrink-0 h-full border-r border-[#222222] bg-[#141414]">
          <FileExplorer
            tree={tree}
            selectedNodeId={selectedNodeId}
            expandedNodeIds={expandedNodeIds}
            onSelectNode={handleSelectNode}
            onDoubleClickNode={handleDoubleClickNode}
            onToggleExpand={handleToggleExpandFolder}
            onNewFileClick={triggerNewFileModal}
            onNewFolderClick={triggerNewFolderModal}
            onDeleteClick={triggerDeleteConfirmModal}
            onRenameClick={triggerRenameModal}
            onDuplicateClick={handleDuplicateItem}
            onRefreshClick={handleRefreshTree}
            onImportApk={handleImportApk}
          />
        </aside>

        {/* Real Central View Port with Bottom Console Split */}
        <main className="flex-1 max-w-full flex flex-col min-h-0 h-full bg-[#1e1e1e] border-l border-[#222222]">
          
          {/* Main Stage Panel (Dashboard, Code Editor, or Plugins Panel) */}
          <div className="flex-1 min-h-0 relative flex flex-col">
            {activeView === 'dashboard' && (
              <RomDashboard
                tree={tree}
                onUpdateFileContent={handleUpdateFileContent}
                onDeleteNode={(id, quietly) => handleDeleteNode(id, quietly)}
                onRecreateNode={handleRecreateNode}
                onCookAction={handleCookAction}
              />
            )}
            {activeView === 'editor' && (
              <CodeEditor
                tree={tree}
                openTabs={openTabs}
                activeTabId={activeTabId}
                onSelectTab={handleSelectTab}
                onCloseTab={handleCloseTab}
                onUpdateFileContent={handleUpdateFileContent}
                isExtractingBoot={isExtractingBoot}
                isExtractingPartition={isExtractingPartition}
              />
            )}
            {activeView === 'plugins' && (
              <PluginManagerPanel
                plugins={plugins}
                onTogglePlugin={handleTogglePlugin}
                onRegisterPlugin={handleRegisterPlugin}
                onAddTerminalLine={addTerminalLine}
                tree={tree}
                onSyncFiles={handleSyncDecompiledFiles}
              />
            )}
            {activeView === 'apktool' && (
              <ApkToolStudio
                tree={tree}
                isElectron={isElectron}
                electronAPI={(window as any).electronAPI}
                onRefreshWorkspace={syncPhysicalTree}
                onSelectNodeInExplorer={(nodeId) => {
                  setSelectedNodeId(nodeId);
                  const parts = nodeId.split('/');
                  setExpandedNodeIds(prev => {
                    const next = new Set(prev);
                    let curr = '';
                    for (const p of parts) {
                      curr = curr ? `${curr}/${p}` : p;
                      next.add(curr);
                    }
                    return next;
                  });
                }}
                onSetActiveView={setActiveView}
                addTerminalLine={addTerminalLine}
              />
            )}
            {activeView === 'magiskboot' && (
              <MagiskBootStudio
                tree={tree}
                isElectron={isElectron}
                electronAPI={(window as any).electronAPI}
                onRefreshWorkspace={syncPhysicalTree}
                onSelectNodeInExplorer={(nodeId) => {
                  setSelectedNodeId(nodeId);
                  const parts = nodeId.split('/');
                  setExpandedNodeIds(prev => {
                    const next = new Set(prev);
                    let curr = '';
                    for (const p of parts) {
                      curr = curr ? `${curr}/${p}` : p;
                      next.add(curr);
                    }
                    return next;
                  });
                }}
                onSetActiveView={setActiveView}
                addTerminalLine={addTerminalLine}
                isExtractingBoot={isExtractingBoot}
                setIsExtractingBoot={setIsExtractingBoot}
              />
            )}
            {activeView === 'partitions' && (
              <PartitionStudio
                tree={tree}
                isElectron={isElectron}
                electronAPI={(window as any).electronAPI}
                onRefreshWorkspace={syncPhysicalTree}
                onSelectNodeInExplorer={(nodeId) => {
                  setSelectedNodeId(nodeId);
                  const parts = nodeId.split('/');
                  setExpandedNodeIds(prev => {
                    const next = new Set(prev);
                    let curr = '';
                    for (const p of parts) {
                      curr = curr ? `${curr}/${p}` : p;
                      next.add(curr);
                    }
                    return next;
                  });
                }}
                onSetActiveView={(view) => {
                  if (view === 'editor') setActiveView('editor');
                }}
                addTerminalLine={addTerminalLine}
                isExtractingPartition={isExtractingPartition}
                setIsExtractingPartition={setIsExtractingPartition}
              />
            )}
          </div>

          {/* Bottom Terminal Section */}
          <div
            className="h-1 bg-[#232323] hover:bg-blue-500/80 cursor-ns-resize transition-colors w-full select-none shrink-0"
            onMouseDown={(e) => {
              e.preventDefault();
              const startY = e.clientY;
              const startHeight = terminalHeight;
              const handleMouseMove = (moveEvent: MouseEvent) => {
                const deltaY = moveEvent.clientY - startY;
                const newHeight = Math.max(100, Math.min(600, startHeight - deltaY));
                setTerminalHeight(newHeight);
              };
              const handleMouseUp = () => {
                window.removeEventListener('mousemove', handleMouseMove);
                window.removeEventListener('mouseup', handleMouseUp);
              };
              window.addEventListener('mousemove', handleMouseMove);
              window.addEventListener('mouseup', handleMouseUp);
            }}
          />
          <div 
            style={{ height: `${terminalHeight}px` }} 
            className="shrink-0 flex flex-row min-h-0 border-t border-[#2a2a2a] bg-[#141414] w-full"
          >
            {/* Left diagnostics panel */}
            <div className="flex-1 min-w-0 flex flex-col bg-[#0e0e0e] border-r border-[#1a1a1a]">
              {/* Header block resembling terminal styling */}
              <div className="flex items-center justify-between border-b border-[#202020] bg-[#141414] px-4 py-2 shrink-0 select-none">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-blue-500 animate-pulse" />
                  <span className="font-sans font-bold text-xs tracking-wider uppercase text-slate-400">Kitchen Diagnostics</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-mono text-[10px] text-emerald-400 uppercase font-black">Online State</span>
                </div>
              </div>

              {/* Dynamic stats contents */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-[10.5px] text-slate-400 scrollbar-thin scrollbar-thumb-slate-800">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-[#1b1b1b] pb-2">
                  <div>
                    <span className="text-slate-600">WORKSPACE PATH:</span>
                    <p className="text-blue-400 font-bold truncate">/root/workspace</p>
                  </div>
                  <div>
                    <span className="text-slate-600">ACTIVE BUILDER TARGET:</span>
                    <p className="text-indigo-400 font-bold truncate">
                      {selectedNodeId ? (tree[selectedNodeId]?.name || 'N/A') : '(no explorer items selected)'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-slate-600 text-[9.5px] uppercase font-bold tracking-wider">COMPILER ENVIRONMENT OVERVIEW</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px]">
                    <div className="bg-[#121212] p-1.5 rounded border border-[#1b1b1b] flex items-center justify-between">
                      <span className="text-slate-500">ApkTool Framework:</span>
                      <span className="text-blue-400 font-semibold">v2.9.3 (AAPT2 ACTIVE)</span>
                    </div>
                    <div className="bg-[#121212] p-1.5 rounded border border-[#1b1b1b] flex items-center justify-between">
                      <span className="text-slate-500">MagiskBoot Engine:</span>
                      <span className="text-indigo-400">native-v26.1 (x86_64)</span>
                    </div>
                    <div className="bg-[#121212] p-1.5 rounded border border-[#1b1b1b] flex items-center justify-between">
                      <span className="text-slate-500">OpenJDK Runtime:</span>
                      <span className="text-emerald-400">JDK 17.0.2 ARM64</span>
                    </div>
                    <div className="bg-[#121212] p-1.5 rounded border border-[#1b1b1b] flex items-center justify-between">
                      <span className="text-slate-500">Virtual Mounts Count:</span>
                      <span className="text-amber-400">{Object.keys(tree).length} nodes loaded</span>
                    </div>
                  </div>
                </div>

                <div className="pt-1.5">
                  <div className="flex items-center justify-between text-[9px] text-slate-500 border-t border-[#1b1b1b] pt-2">
                    <span>HOST: CLOUD-CONTAINER V3000</span>
                    <span>ACTIVE SCHEMA: AAPT2 LINK COMPILATION</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Vertical drag divider handle for resizing width of terminal */}
            <div
              className="w-1 bg-[#232323] hover:bg-blue-500/80 cursor-ew-resize transition-colors h-full select-none shrink-0"
              onMouseDown={(e) => {
                e.preventDefault();
                const startX = e.clientX;
                const startWidth = terminalWidth;
                const handleMouseMove = (moveEvent: MouseEvent) => {
                  const deltaX = moveEvent.clientX - startX;
                  // Since the terminal resides on the right side, dragging left (negative deltaX) INCREASES its space allocation.
                  const newWidth = Math.max(250, Math.min(1100, startWidth - deltaX));
                  setTerminalWidth(newWidth);
                };
                const handleMouseUp = () => {
                  window.removeEventListener('mousemove', handleMouseMove);
                  window.removeEventListener('mouseup', handleMouseUp);
                };
                window.addEventListener('mousemove', handleMouseMove);
                window.addEventListener('mouseup', handleMouseUp);
              }}
            />

            {/* Right Side: Terminal shell panel */}
            <div style={{ width: `${terminalWidth}px` }} className="shrink-0 flex flex-col min-h-0">
              <ConsoleTerminal
                lines={terminalLines}
                onAddLine={addTerminalLine}
                onClear={handleClearTerminal}
                onCookAction={handleCookAction}
              />
            </div>
          </div>
        </main>
      </div>

      {/* Dialog Inputs and Deletes Overlay Modals */}
      <InputModal
        isOpen={newFileModal.isOpen}
        title="Create New File"
        description={`File will be created inside: ${newFileModal.targetFolder}`}
        placeholder="e.g. updater-script, tweaks.sh, notes.txt"
        iconType="file"
        onConfirm={handleConfirmNewFile}
        onCancel={() => setNewFileModal({ isOpen: false, targetFolder: null })}
      />

      <InputModal
        isOpen={newFolderModal.isOpen}
        title="Create New Folder"
        description={`Folder will be created inside: ${newFolderModal.targetFolder}`}
        placeholder="e.g. partitions, apps, framework"
        iconType="folder"
        onConfirm={handleConfirmNewFolder}
        onCancel={() => setNewFolderModal({ isOpen: false, targetFolder: null })}
      />

      <InputModal
        isOpen={renameModal.isOpen}
        title="Rename Item"
        description={`Rename '${renameModal.nodeId?.split('/').pop()}' to a new label:`}
        placeholder="e.g. system_new, mod_build.sh"
        iconType={renameModal.nodeId && tree[renameModal.nodeId]?.type === 'folder' ? 'folder' : 'file'}
        initialValue={renameModal.nodeId ? tree[renameModal.nodeId]?.name : ''}
        onConfirm={handleConfirmRename}
        onCancel={() => setRenameModal({ isOpen: false, nodeId: null })}
      />

      <ConfirmModal
        isOpen={deleteConfirmModal.isOpen}
        title="Confirm Deletion"
        message={`Are you absolutely sure you want to delete '${deleteConfirmModal.nodeId?.split('/').pop()}' and all of its nested contents from the project workspace? This process is irreversible.`}
        onConfirm={handleConfirmDeleteRow}
        onCancel={() => setDeleteConfirmModal({ isOpen: false, nodeId: null })}
      />

    </div>
  );
}
