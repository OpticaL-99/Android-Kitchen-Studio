/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import MonacoEditor from '@monaco-editor/react';
import { FileCode, X, Save, Sparkles, Check } from 'lucide-react';
import { ProjectTree } from '../types';

interface CodeEditorProps {
  tree: ProjectTree;
  openTabs: string[];
  activeTabId: string | null;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onUpdateFileContent: (fileId: string, content: string) => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  tree,
  openTabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onUpdateFileContent,
}) => {
  const [localContent, setLocalContent] = useState('');
  const [isSaved, setIsSaved] = useState(true);
  const lastTypedValueRef = React.useRef('');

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

  if (!activeTabId || !activeNode) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-slate-900 text-slate-500 font-sans">
        <FileCode className="h-12 w-12 text-slate-705 mb-3" />
        <p className="text-sm">No files open in editor</p>
        <p className="text-xs text-slate-600 mt-1">Select a file in the Android Kitchen Explorer to customize its source.</p>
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
    <div className="flex h-full flex-col bg-slate-900">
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
                className={`group flex items-center gap-2 border-r border-slate-900 px-4 py-2.5 text-xs font-mono transition-colors cursor-pointer ${
                  isActive 
                    ? 'bg-slate-900 text-amber-400 border-t-2 border-t-amber-500' 
                    : 'bg-slate-950 text-slate-500 hover:bg-slate-900/60 hover:text-slate-300'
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
            disabled={isSaved}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold transition-all ${
              isSaved 
                ? 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed'
                : 'bg-amber-600 text-white hover:bg-amber-500 cursor-pointer'
            }`}
          >
            {isSaved ? <Check className="h-3 w-3" /> : <Save className="h-3 w-3" />}
            {isSaved ? 'Synced' : 'Write Out'}
          </button>
        </div>
      </div>

      {/* Editor Workspace viewport */}
      <div className="flex-1 min-h-0 bg-slate-900">
        <MonacoEditor
          height="100%"
          language={determineEditorLanguage(activeNode.name)}
          theme="vs-dark"
          value={localContent}
          onChange={handleEditorChange}
          options={{
            fontSize: 12,
            fontFamily: 'JetBrains Mono, Fira Code, Courier New, monospace',
            minimap: { enabled: false },
            automaticLayout: true,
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
