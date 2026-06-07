/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Folder, 
  FolderOpen, 
  File, 
  FileCode, 
  FileJson, 
  Settings, 
  Plus, 
  FolderPlus, 
  Trash2, 
  RotateCw, 
  ChevronRight, 
  ChevronDown,
  Terminal,
  FileText,
  Edit,
  Copy
} from 'lucide-react';
import { ProjectTree, FileNode } from '../types';

interface FileExplorerProps {
  tree: ProjectTree;
  selectedNodeId: string | null;
  expandedNodeIds: Set<string>;
  onSelectNode: (id: string) => void;
  onDoubleClickNode?: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onNewFileClick: () => void;
  onNewFolderClick: () => void;
  onDeleteClick: () => void;
  onRenameClick?: () => void;
  onDuplicateClick?: (id: string) => void;
  onRefreshClick: () => void;
  onImportApk?: (filename: string, base64Data: string) => void;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  tree,
  selectedNodeId,
  expandedNodeIds,
  onSelectNode,
  onDoubleClickNode,
  onToggleExpand,
  onNewFileClick,
  onNewFolderClick,
  onDeleteClick,
  onRenameClick,
  onDuplicateClick,
  onRefreshClick,
  onImportApk,
}) => {
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);

  React.useEffect(() => {
    const renderStart = (window as any)._fRenderStart || Date.now();
    const elapsed = Date.now() - renderStart;
    console.log(`[PROFILER] FileExplorer rendered in ${elapsed}ms`);
    
    const isElectron = typeof window !== 'undefined' && 'electronAPI' in window;
    if (isElectron && (window as any).electronAPI && (window as any).electronAPI.reportClientProfile) {
      (window as any).electronAPI.reportClientProfile({ explorerRenderTime: elapsed });
    }
  }, []);

  // Retrieve the selected node if any
  const selectedNode = selectedNodeId ? tree[selectedNodeId] : null;

  // Determine the target folder path where creations will happen
  const getCreationTargetDisplay = (): { path: string; name: string } => {
    if (!selectedNodeId || !selectedNode) {
      return { path: 'root', name: 'Workspace Root (root/)' };
    }
    if (selectedNode.type === 'folder') {
      return { path: selectedNode.id, name: `${selectedNode.id}/` };
    }
    // If selected is a file, target is its parent folder
    const parentId = selectedNode.parentId;
    if (parentId && tree[parentId]) {
      return { path: parentId, name: `${parentId}/ (adjacent)` };
    }
    return { path: 'root', name: 'Workspace Root (root/)' };
  };

  const targetInfo = getCreationTargetDisplay();

  // Helper to get file icons based on extension/name
  const getFileIcon = (node: FileNode) => {
    if (node.type === 'folder') {
      return expandedNodeIds.has(node.id) ? (
        <FolderOpen className="h-4 w-4 text-blue-400 shrink-0" />
      ) : (
        <Folder className="h-4 w-4 text-blue-500 shrink-0" />
      );
    }

    const name = node.name.toLowerCase();
    if (name.endsWith('.apk')) {
      return <Settings className="h-4 w-4 text-indigo-400 shrink-0 animate-pulse" />;
    }
    if (name.endsWith('.json')) {
      return <FileJson className="h-4 w-4 text-sky-400 shrink-0" />;
    }
    if (name.endsWith('.prop') || name.endsWith('.cfg')) {
      return <Settings className="h-4 w-4 text-teal-400 shrink-0" />;
    }
    if (name.endsWith('.sh') || name.includes('updater-script') || name.includes('update-binary')) {
      return <FileCode className="h-4 w-4 text-emerald-400 shrink-0" />;
    }
    return <FileText className="h-4 w-4 text-slate-400 shrink-0" />;
  };

  // Sort and Render node children recursively
  const renderTreeNodes = (nodeId: string, level: number = 0) => {
    const node = tree[nodeId];
    if (!node) return null;

    const isFolder = node.type === 'folder';
    const isExpanded = expandedNodeIds.has(nodeId);
    const isSelected = selectedNodeId === nodeId;

    // Get child nodes, filter invalid ones
    const childNodes = (node.children || [])
      .map(childId => tree[childId])
      .filter(Boolean);

    // Sort folders first, then files
    const sortedChildren = [...childNodes].sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'folder' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    return (
      <div key={nodeId} className="w-full">
        {/* Node Row */}
        {nodeId !== 'root' && (
          <div
            onClick={() => onSelectNode(nodeId)}
            onDoubleClick={() => onDoubleClickNode && onDoubleClickNode(nodeId)}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSelectNode(nodeId);
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                nodeId,
              });
            }}
            className={`group flex items-center justify-between px-3 py-1.5 cursor-pointer text-xs select-none transition-all duration-150 ${
              isSelected 
                ? 'bg-blue-500/10 border-l-2 border-blue-500 text-blue-400' 
                : 'hover:bg-slate-800/50 text-slate-400 hover:text-slate-200'
            }`}
            style={{ paddingLeft: `${Math.max(12, level * 16)}px` }}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {/* Expand caret */}
              {isFolder ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleExpand(nodeId);
                  }}
                  className="rounded p-0.5 text-slate-500 hover:text-slate-300 hover:bg-slate-700/30"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3 w-3 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3 w-3 shrink-0" />
                  )}
                </button>
              ) : (
                <span className="w-4" /> // Spacing matching the expand caret size
              )}

              {/* Icon */}
              {getFileIcon(node)}

              {/* Node Name */}
              <span className={`truncate font-mono ${isSelected ? 'font-medium' : ''}`}>
                {node.name}
              </span>
            </div>

            {/* Micro details on hover */}
            <span className="hidden group-hover:inline text-[9px] font-mono text-slate-600 uppercase pr-1">
              {isFolder ? 'dir' : node.name.split('.').pop() || 'file'}
            </span>
          </div>
        )}

        {/* Child items if expanded */}
        {isFolder && (nodeId === 'root' || isExpanded) && sortedChildren.length > 0 && (
          <div className="w-full">
            {sortedChildren.map(child => renderTreeNodes(child.id, level + 1))}
          </div>
        )}

        {/* Empty folder identifier */}
        {isFolder && (nodeId === 'root' || isExpanded) && sortedChildren.length === 0 && (
          <div 
            className="py-1 text-[10px] italic font-mono text-slate-600"
            style={{ paddingLeft: `${(level + 1) * 16 + 18}px` }}
          >
            (folder is empty)
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col border-r border-slate-800 bg-slate-950">
      {/* File Explorer Header with Active Selection Indicator */}
      <div className="flex flex-col border-b border-slate-800 bg-slate-900 px-3 py-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-sans text-xs font-bold tracking-wider uppercase text-slate-400">Android Kitchen Explorer</h2>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-500">WORKSPACE</span>
        </div>
      </div>

      {/* Toolbar strip - Core Action triggers */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/60 p-2.5">
        <div className="flex gap-1.5 animate-in fade-in duration-200">
          <button
            onClick={onNewFileClick}
            title="Create New File (in selected folder)"
            className="flex h-7 w-7 items-center justify-center rounded bg-slate-850 border border-slate-800 text-slate-300 hover:text-blue-400 hover:border-blue-500/30 hover:bg-slate-800 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          
          <button
            onClick={onNewFolderClick}
            title="Create New Folder (in selected folder)"
            className="flex h-7 w-7 items-center justify-center rounded bg-slate-850 border border-slate-800 text-slate-300 hover:text-indigo-400 hover:border-indigo-500/30 hover:bg-slate-800 transition-all cursor-pointer"
          >
            <FolderPlus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1.5">
          {onImportApk && (
            <label className="flex h-7 px-2.5 items-center justify-center rounded bg-blue-600 hover:bg-blue-500 border border-blue-500/30 text-white text-[10px] font-sans font-black uppercase tracking-wider transition-all cursor-pointer">
              <span>Import APK</span>
              <input
                type="file"
                accept=".apk"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!file.name.endsWith('.apk')) {
                    alert('Please select a valid Android package (.apk) file.');
                    return;
                  }
                  
                  const reader = new FileReader();
                  reader.onload = () => {
                    const resultObj = reader.result as string;
                    const base64Data = resultObj.split(',')[1];
                    onImportApk(file.name, base64Data);
                    // Reset input so they can import the same file again if desired
                    e.target.value = '';
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          )}

          <button
            onClick={onRefreshClick}
            title="Reload tree to default files (preserves expanded states)"
            className="flex h-7 w-7 items-center justify-center rounded bg-slate-850 border border-slate-800 text-slate-300 hover:text-emerald-400 hover:border-emerald-500/30 hover:bg-slate-800 transition-all cursor-pointer"
          >
            <RotateCw className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Target prompt detailing relative landing spot */}
      <div className="bg-slate-900/30 px-3 py-2 border-b border-slate-900/80 text-[10px] font-mono text-slate-500 flex items-center justify-between shrink-0">
        <span className="truncate pr-1">Target folder:</span>
        <span className="truncate max-w-[150px] font-semibold text-blue-400" title={targetInfo.path}>
          {targetInfo.name}
        </span>
      </div>

      {/* Normalized Project Tree listing */}
      <div className="flex-1 overflow-y-auto py-2 scrollbar-thin scrollbar-thumb-slate-800">
        {renderTreeNodes('root')}
      </div>

      {/* Context Menu Panel overlay */}
      {contextMenu && (
        <>
          <div 
            className="fixed inset-0 z-40 bg-transparent" 
            onClick={() => setContextMenu(null)} 
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu(null);
            }} 
          />
          <div 
            className="fixed z-50 min-w-[140px] rounded-lg border border-[#2d2d2d] bg-[#141414] p-1 shadow-lg font-sans text-xs text-slate-200 outline-hidden select-none animate-in fade-in duration-75"
            style={{ 
              top: `${contextMenu.y}px`, 
              left: `${contextMenu.x}px` 
            }}
          >
            {tree[contextMenu.nodeId]?.type === 'file' && (
              <button
                onClick={() => {
                  if (onDoubleClickNode) {
                    onDoubleClickNode(contextMenu.nodeId);
                  }
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-blue-600 hover:text-white transition-colors cursor-pointer text-slate-300"
              >
                <FileCode className="h-3.5 w-3.5 text-blue-400" />
                <span>Edit File</span>
              </button>
            )}

            <button
              onClick={() => {
                if (onRenameClick) {
                  onRenameClick();
                }
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-blue-600 hover:text-white transition-colors cursor-pointer text-slate-300"
            >
              <Edit className="h-3.5 w-3.5 text-cyan-400" />
              <span>Rename</span>
            </button>

            {onDuplicateClick && (
              <button
                onClick={() => {
                  onDuplicateClick(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-blue-600 hover:text-white transition-colors cursor-pointer text-slate-300"
              >
                <Copy className="h-3.5 w-3.5 text-indigo-400" />
                <span>Duplicate</span>
              </button>
            )}

            <div className="my-1 border-t border-[#222222]" />

            <button
              onClick={() => {
                onDeleteClick();
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-rose-400 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              <span>Delete</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
