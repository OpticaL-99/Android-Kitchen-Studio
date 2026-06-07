/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import MonacoEditor from '@monaco-editor/react';
import { 
  FileCode, 
  X, 
  Save, 
  Sparkles, 
  Check, 
  AlertTriangle, 
  RefreshCw, 
  Cpu, 
  HardDrive, 
  Info, 
  Layers 
} from 'lucide-react';
import { ProjectTree } from '../types';

interface CodeEditorProps {
  tree: ProjectTree;
  openTabs: string[];
  activeTabId: string | null;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onUpdateFileContent: (fileId: string, content: string) => void;
  isExtractingBoot?: boolean;
  isExtractingPartition?: boolean;
}

const isBinaryFile = (fileName: string): boolean => {
  const name = fileName.toLowerCase();
  // Return false (i.e. is text, editable) for files with text-based filesystems configurations
  if (
    name.endsWith('.prop') ||
    name.endsWith('.rc') ||
    name.endsWith('.xml') ||
    name.endsWith('.yml') ||
    name.endsWith('.yaml') ||
    name.endsWith('.txt') ||
    name.endsWith('.json') ||
    name.endsWith('.cfg') ||
    name.endsWith('.ini') ||
    name.endsWith('.sh') ||
    name.endsWith('.smali') ||
    name.endsWith('.md') ||
    name.endsWith('.contexts') ||
    name.endsWith('.policy') ||
    name.includes('fstab') ||
    name === 'build.prop' ||
    name === 'default.prop' ||
    name === 'init.rc'
  ) {
    return false;
  }
  // All other formats (raw partition images, ELF binaries, APK archives, shared libraries) are read-only binary
  return true;
};

export const CodeEditor: React.FC<CodeEditorProps> = ({
  tree,
  openTabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onUpdateFileContent,
  isExtractingBoot = false,
  isExtractingPartition = false,
}) => {
  const isLocked = isExtractingBoot || isExtractingPartition;
  const [localContent, setLocalContent] = useState('');
  const [isSaved, setIsSaved] = useState(true);
  const lastTypedValueRef = React.useRef('');
  const mountStartRef = React.useRef(Date.now());

  // Binary states
  const [binaryInfo, setBinaryInfo] = useState<any | null>(null);
  const [loadingBinary, setLoadingBinary] = useState(false);
  const [binaryError, setBinaryError] = useState<string | null>(null);

  const activeNode = activeTabId ? tree[activeTabId] : null;

  // Sync editor content with tree whenever the active file tab changes or is modified externally
  useEffect(() => {
    if (activeNode && activeNode.content !== undefined) {
      if (activeNode.content !== lastTypedValueRef.current) {
        setLocalContent(activeNode.content);
        setIsSaved(true);
        lastTypedValueRef.current = activeNode.content;
      }
    }
  }, [activeTabId, activeNode ? activeNode.content : null]);

  // Fetch binary metadata on tab change if active tab is a binary file
  useEffect(() => {
    if (activeTabId && activeNode && isBinaryFile(activeNode.name)) {
      setLoadingBinary(true);
      setBinaryError(null);
      setBinaryInfo(null);

      const isElectron = typeof window !== 'undefined' && 'electronAPI' in window;
      if (isElectron && (window as any).electronAPI && (window as any).electronAPI.getBinaryInfo) {
        (window as any).electronAPI.getBinaryInfo(activeTabId)
          .then((res: any) => {
            if (res && res.success) {
              setBinaryInfo(res);
            } else {
              setBinaryError(res?.error || 'Failed to analyze binary headers');
            }
            setLoadingBinary(false);
          })
          .catch((err: any) => {
            setBinaryError(err.message || 'IPC invocation error');
            setLoadingBinary(false);
          });
      } else {
        // web fallback
        fetch('/api/workspace/get-binary-info', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId: activeTabId }),
        })
          .then(res => res.json())
          .then(data => {
            if (data.success) {
              setBinaryInfo(data);
            } else {
              setBinaryError(data.error || 'Failed to inspect binary file');
            }
            setLoadingBinary(false);
          })
          .catch(err => {
            setBinaryError(err.message || 'Network error analyzing binary file');
            setLoadingBinary(false);
          });
      }
    } else {
      setBinaryInfo(null);
      setLoadingBinary(false);
      setBinaryError(null);
    }
  }, [activeTabId, activeNode ? activeNode.name : null]);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (!activeTabId || !activeNode) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-slate-900 text-slate-500 font-sans">
        <FileCode className="h-12 w-12 text-slate-700 mb-3" />
        <p className="text-sm">No files open in editor</p>
        <p className="text-xs text-slate-600 mt-1">Select a file in the Android Kitchen Explorer to customize its source.</p>
      </div>
    );
  }

  // Handle binary editor block replacement
  if (isBinaryFile(activeNode.name)) {
    return (
      <div className="flex h-full flex-col bg-slate-900 overflow-hidden">
        {/* Editor Tab Headers Strip */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 overflow-x-auto shrink-0 select-none">
          <div className="flex items-center">
            {openTabs.map(tabId => {
              const node = tree[tabId];
              if (!node) return null;
              const isActive = tabId === activeTabId;
              return (
                <div
                  key={tabId}
                  onClick={() => onSelectTab(tabId)}
                  className={`group flex items-center gap-2 border-r border-[#1a1a1a] px-4 py-2 text-xs font-mono transition-colors cursor-pointer ${
                    isActive 
                      ? 'bg-[#1e1e1e] text-blue-400 border-t-2 border-t-[#3b82f6]' 
                      : 'bg-[#141414] text-slate-500 hover:bg-[#1e1e1e]/60 hover:text-slate-300'
                  }`}
                >
                  <span className="truncate max-w-[120px]">{node.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tabId);
                    }}
                    className="rounded p-0.5 text-slate-600 hover:bg-slate-800 hover:text-slate-300"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 px-4 py-1">
            {activeTabId && activeTabId.includes('Temp/Partitions/') && (
              <span className="flex items-center gap-1.5 rounded-full bg-blue-950/50 border border-blue-900/40 px-2.5 py-0.5 text-[10px] font-mono font-bold text-blue-400">
                <Layers className="h-3.5 w-3.5" /> Partition Asset
              </span>
            )}
            <span className="flex items-center gap-1.5 rounded-full bg-red-950/40 border border-red-900/30 px-2 py-0.5 text-[10px] font-mono font-semibold text-red-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse"></span>
              Binary Mode (Read-Only)
            </span>
          </div>
        </div>

        {/* Main Content Pane */}
        <div className="flex-1 overflow-y-auto p-6 text-slate-300 font-sans">
          {/* Header Warning Banner */}
          <div className="mb-6 flex items-start gap-4 rounded-lg bg-blue-500/10 border border-blue-500/20 p-4">
            <AlertTriangle className="h-6 w-6 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-blue-400">Binary file detected. Editing disabled.</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Raw binary files cannot be edited as text assets. If this is a partition or kernel image, you can use built-in tools like MagiskBoot or ApkTool in other sections of the kitchen workspace to unpack, adjust, and repack them safely.
              </p>
            </div>
          </div>

          {loadingBinary ? (
            <div className="flex flex-col items-center justify-center p-12 text-slate-400">
              <RefreshCw className="h-8 w-8 text-blue-500 animate-spin mb-3" />
              <p className="text-sm">Analyzing binary file structure...</p>
            </div>
          ) : binaryError ? (
            <div className="rounded-lg bg-red-500/10 border border-red-500/25 p-4 text-sm text-red-400 font-mono">
              <h4 className="font-semibold mb-1">Analysis Failed</h4>
              <p>{binaryError}</p>
            </div>
          ) : binaryInfo ? (
            <div className="space-y-6">
              {/* General details group */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Info Card 1: Asset Blueprint */}
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Info className="h-4 w-4 text-blue-400" />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono text-[10px]">Asset Blueprint</h4>
                  </div>
                  <div className="space-y-2 text-xs font-mono">
                    <div className="flex justify-between py-1 border-b border-slate-900 pb-1.5">
                      <span className="text-slate-500">Filename:</span>
                      <span className="text-sky-400 font-bold">{binaryInfo.name}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-900 pb-1.5">
                      <span className="text-slate-500">File Size:</span>
                      <span className="text-blue-400 font-bold">
                        {formatBytes(binaryInfo.size)} 
                        <span className="text-[10px] text-slate-600 ml-1">({binaryInfo.size} bytes)</span>
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-900 pb-1.5">
                      <span className="text-slate-500">Partition Type:</span>
                      <span className="text-emerald-400 font-medium">{binaryInfo.partitionType || 'Raw Binary Image'}</span>
                    </div>
                    <div className="flex justify-between py-1 pt-1.5">
                      <span className="text-slate-500">Status:</span>
                      <span className="text-emerald-500 font-bold uppercase text-[10px] bg-emerald-950/40 border border-emerald-900/30 px-1.5 py-0.5 rounded">Safe / Loaded</span>
                    </div>
                  </div>
                </div>

                {/* Info Card 2: Cryptographic Signature */}
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Layers className="h-4 w-4 text-purple-400" />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono text-[10px]">Cryptographic Signature</h4>
                  </div>
                  <div className="space-y-3 font-mono">
                    <div className="bg-slate-900/80 rounded border border-slate-850 p-2 text-xs">
                      <div className="text-[10px] text-slate-500 mb-1 uppercase font-semibold">SHA-256 Checksum</div>
                      <div className="break-all text-purple-300 select-all font-mono py-0.5 font-bold tracking-tight">{binaryInfo.sha256}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Conditional Boot Image Header Section */}
              {binaryInfo.isAndroidBoot && binaryInfo.bootHeader && (
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-5">
                  <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                    <Cpu className="h-5 w-5 text-blue-400" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Android Boot Image Header</h4>
                      <p className="text-[10px] text-slate-500 tracking-wide font-mono">Parsed directly from magic ANDROID! block offsets</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-xs font-mono">
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">Magic Bytes:</span>
                      <span className="text-emerald-400 font-bold">{binaryInfo.bootHeader.magic}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">Header version:</span>
                      <span className="text-blue-400 font-bold">{binaryInfo.bootHeader.headerVersion}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">Kernel Size:</span>
                      <span className="text-slate-300">{formatBytes(binaryInfo.bootHeader.kernelSize)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">Ramdisk Size:</span>
                      <span className="text-slate-300">{formatBytes(binaryInfo.bootHeader.ramdiskSize)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">Second Stage Size:</span>
                      <span className="text-slate-300">{formatBytes(binaryInfo.bootHeader.secondSize)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">Page Block Size:</span>
                      <span className="text-slate-300">{binaryInfo.bootHeader.pageSize} bytes</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">OS Build/Version:</span>
                      <span className="text-sky-400">{binaryInfo.bootHeader.osVersion}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-900">
                      <span className="text-slate-500">Security Patch Level:</span>
                      <span className="text-sky-450 font-medium">{binaryInfo.bootHeader.osPatchLevel}</span>
                    </div>
                  </div>

                  <div className="mt-4 bg-slate-900/60 rounded border border-slate-850 p-3 font-mono">
                    <div className="text-[10px] text-slate-500 mb-1.5 uppercase font-semibold">Kernel Cmdline Parameters</div>
                    <div className="text-xs text-slate-300 select-all leading-relaxed whitespace-pre-wrap break-all pr-2 max-h-24 overflow-y-auto bg-slate-950/40 p-2 rounded border border-slate-900">
                      {binaryInfo.bootHeader.cmdline || '(empty kernel command-line)'}
                    </div>
                  </div>
                </div>
              )}

              {/* Conditional Kernel Images Info Section */}
              {binaryInfo.kernelInfo && (
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-5">
                  <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                    <HardDrive className="h-5 w-5 text-indigo-400" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Linux Kernel Metadata</h4>
                      <p className="text-[10px] text-slate-500 tracking-wide font-mono">Structure analysis based on micro-signature scanning</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4 text-xs font-mono">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-slate-900 p-3 rounded border border-slate-855">
                        <div className="text-[10px] text-slate-500 mb-0.5 uppercase font-semibold">Detected Compression Type</div>
                        <div className="text-sm font-bold text-indigo-400 mt-1">{binaryInfo.kernelInfo.compression}</div>
                      </div>
                      <div className="bg-slate-900 p-3 rounded border border-slate-855">
                        <div className="text-[10px] text-slate-500 mb-0.5 uppercase font-semibold font-mono">File Payload Size</div>
                        <div className="text-sm font-bold text-blue-400 mt-1">{formatBytes(binaryInfo.size)}</div>
                      </div>
                    </div>

                    <div className="bg-slate-900 p-3 rounded border border-slate-855">
                      <div className="text-[10px] text-slate-500 mb-1.5 uppercase font-semibold">Extracted Metadata Description</div>
                      <div className="text-slate-300 leading-relaxed font-sans">{binaryInfo.kernelInfo.metadata || 'No additional kernel strings found.'}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 text-slate-500 border border-dashed border-slate-800 rounded-lg bg-slate-950/50">
              <AlertTriangle className="h-8 w-8 text-slate-700 mb-2 animate-bounce" />
              <p className="text-sm">Binary data structure ready. Click below or inspect using available extraction tools.</p>
              <p className="text-xs text-slate-650 mt-1 font-mono">RAW SIZE: {activeNode.content ? 'N/A' : '0'} bytes</p>
            </div>
          )}
        </div>

        {/* Editor Bottom Info Stat line */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950 px-4 py-1.5 font-mono text-[10px] text-slate-500 shrink-0">
          <div className="flex items-center gap-4">
            <span>PATH: {activeTabId}</span>
            <span>SIZE: {binaryInfo?.size ? formatBytes(binaryInfo.size) : 'N/A'}</span>
            <span>TYPE: BINARY</span>
          </div>
          <div className="flex items-center gap-1.5 text-red-400 font-semibold uppercase">
            <Layers className="h-3 w-3" />
            <span>Inspection Layer Active</span>
          </div>
        </div>
      </div>
    );
  }

  // Language mapper for Monaco syntax highlighter
  const determineEditorLanguage = (fileName: string): string => {
    const name = fileName.toLowerCase();
    if (name.endsWith('.json')) return 'json';
    if (name.endsWith('.xml')) return 'xml';
    if (name.endsWith('.yml') || name.endsWith('.yaml')) return 'yaml';
    if (name.endsWith('.sh') || name.startsWith('update-binary') || name === 'boot-deploy.sh') return 'shell';
    if (name.endsWith('.prop') || name.endsWith('.cfg') || name.endsWith('.properties') || name === 'build.prop') return 'ini';
    if (name.endsWith('.smali')) return 'plaintext';
    return 'plaintext';
  };

  const handleEditorChange = (value: string | undefined) => {
    const fresh = value ?? '';
    setLocalContent(fresh);
    setIsSaved(false);
    lastTypedValueRef.current = fresh;
    // Real-time update into React project tree structure so states stay perfectly in sync
    onUpdateFileContent(activeTabId, fresh);
  };

  const handleManualSave = () => {
    onUpdateFileContent(activeTabId, localContent);
    setIsSaved(true);
  };

  return (
    <div className="flex h-full flex-col bg-[#1e1e1e]">
      {/* Editor Tab Headers Strip */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#141414] overflow-x-auto shrink-0 select-none">
        <div className="flex items-center">
          {openTabs.map(tabId => {
            const node = tree[tabId];
            if (!node) return null;
            const isActive = tabId === activeTabId;
            return (
              <div
                key={tabId}
                onClick={() => onSelectTab(tabId)}
                className={`group flex items-center gap-2 border-r border-[#1a1a1a] px-4 py-2 text-xs font-mono transition-colors cursor-pointer ${
                  isActive 
                    ? 'bg-[#1e1e1e] text-blue-400 border-t-2 border-t-[#3b82f6]' 
                    : 'bg-[#141414] text-slate-500 hover:bg-[#1e1e1e]/60 hover:text-slate-300'
                }`}
              >
                <span className="truncate max-w-[120px]">{node.name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tabId);
                  }}
                  className="rounded p-0.5 text-slate-600 hover:bg-slate-800 hover:text-slate-300"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Action button inside tab bar */}
        <div className="flex items-center gap-2 px-4 py-1">
          <div className="flex items-center gap-1 text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-500">
            {determineEditorLanguage(activeNode.name)}
          </div>
          <button
            onClick={handleManualSave}
            disabled={isSaved || isLocked}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold transition-all ${
              isSaved || isLocked
                ? 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-500 cursor-pointer'
            }`}
          >
            {isSaved ? <Check className="h-3 w-3" /> : <Save className="h-3 w-3" />}
            {isSaved ? 'Synced' : isLocked ? 'Locked' : 'Write Out'}
          </button>
        </div>
      </div>

      {/* Editor Workspace viewport */}
      <div className="flex-1 min-h-0 bg-[#1e1e1e] flex flex-col">
        {isLocked && (
          <div className="flex items-center gap-2.5 bg-indigo-950/80 border-b border-indigo-900/50 px-4 py-2 text-[11px] font-mono font-semibold text-indigo-400 animate-pulse shrink-0 animate-in slide-in-from-top-2 duration-200">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>Sync Locked: Active image unpack/rebuild operation in progress, raw text updates blocked.</span>
          </div>
        )}
        <div className="flex-1 min-h-0">
          <MonacoEditor
            height="100%"
            language={determineEditorLanguage(activeNode.name)}
            theme="vs-dark"
            value={localContent}
            onChange={handleEditorChange}
            onMount={() => {
              const elapsed = Date.now() - mountStartRef.current;
              console.log(`[PROFILER] Monaco initialized in ${elapsed}ms`);
              const isElectron = typeof window !== 'undefined' && 'electronAPI' in window;
              if (isElectron && (window as any).electronAPI && (window as any).electronAPI.reportClientProfile) {
                (window as any).electronAPI.reportClientProfile({ monacoInitTime: elapsed });
              }
            }}
            options={{
              fontSize: 12,
              lineHeight: 19,
              letterSpacing: 0.2,
              tabSize: 4,
              insertSpaces: true,
              detectIndentation: true,
              renderLineHighlight: 'all',
              fontFamily: 'JetBrains Mono, Fira Code, Courier New, monospace',
              minimap: { enabled: false },
              automaticLayout: true,
              readOnly: isLocked,
              scrollbar: {
                vertical: 'visible',
                horizontal: 'visible',
                verticalScrollbarSize: 8,
                horizontalScrollbarSize: 8,
              },
              padding: { top: 12 },
              cursorBlinking: 'smooth',
              lineNumbersMinChars: 3,
              folding: true,
            }}
          />
        </div>
      </div>

      {/* Editor Bottom Info Stat line */}
      <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950 px-4 py-1.5 font-mono text-[10px] text-slate-500 shrink-0">
        <div className="flex items-center gap-4">
          <span>PATH: {activeTabId}</span>
          <span>SIZE: {localContent.length} bytes</span>
          <span>LINES: {localContent.split('\n').length}</span>
        </div>
        <div className="flex items-center gap-1 text-emerald-500">
          <Sparkles className="h-3 w-3" />
          <span>Real-time Sync Active</span>
        </div>
      </div>
    </div>
  );
};
