/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Terminal, Copy, Trash2, ArrowUpRight } from 'lucide-react';
import { TerminalLine } from '../types';

interface ConsoleTerminalProps {
  lines: TerminalLine[];
  onAddLine: (text: string, type: 'info' | 'success' | 'warn' | 'error' | 'input') => void;
  onClear: () => void;
  onCookAction: (actionType: string) => void;
}

export const ConsoleTerminal: React.FC<ConsoleTerminalProps> = ({
  lines,
  onAddLine,
  onClear,
  onCookAction,
}) => {
  const [inputValue, setInputValue] = useState('');
  const terminalRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [lines]);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = inputValue.trim().toLowerCase();
    if (!cmd) return;

    onAddLine(`$ ${inputValue}`, 'input');
    setInputValue('');

    // Parse commands
    setTimeout(() => {
      switch (cmd) {
        case 'help':
          onAddLine('🔧 Android ROM Kitchen Shell - Available Commands:', 'info');
          onAddLine('  unpack    - Unpack ROM ZIP partition system.img boot.img', 'info');
          onAddLine('  repack    - Compile ROM workspace into flashable Android ZIP', 'info');
          onAddLine('  root      - Inject Magisk system-less superuser package', 'info');
          onAddLine('  debloat   - Remove redundant vendor & pre-installed system apps', 'info');
          onAddLine('  deodex    - Deodex bytecode compiling APK system frameworks', 'info');
          onAddLine('  optimize  - Apply build.prop and VM heap tweaks', 'info');
          onAddLine('  clear     - Clear terminal logs screen', 'info');
          break;
        case 'unpack':
          onCookAction('unpack');
          break;
        case 'repack':
          onCookAction('pack');
          break;
        case 'root':
          onCookAction('root');
          break;
        case 'debloat':
          onCookAction('debloat');
          break;
        case 'deodex':
          onCookAction('deodex');
          break;
        case 'optimize':
          onCookAction('optimize');
          break;
        case 'clear':
          onClear();
          break;
        default:
          onAddLine(`sh: command not found: ${cmd}. Type 'help' for available options.`, 'error');
          break;
      }
    }, 150);
  };

  const getLineStyles = (type: string) => {
    switch (type) {
      case 'success':
        return 'text-emerald-400';
      case 'warn':
        return 'text-amber-400';
      case 'error':
        return 'text-rose-400 font-semibold';
      case 'input':
        return 'text-slate-200 font-semibold';
      default:
        return 'text-slate-400';
    }
  };

  return (
    <div id="terminal-panel" className="flex h-full flex-col border border-[#2a2a2a] bg-[#1e1e1e] font-mono text-xs text-slate-300">
      {/* Title bar */}
      <div className="flex items-center justify-between border-b border-[#2d2d2d] bg-[#141414] px-4 py-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-blue-400" />
          <span className="font-sans font-semibold text-slate-200">Terminal Shell Console</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const text = lines.map(l => `[${l.timestamp}] ${l.text}`).join('\n');
              navigator.clipboard.writeText(text);
              onAddLine('📋 Logs copied to clipboard', 'info');
            }}
            title="Copy logs to clipboard"
            className="flex items-center gap-1 rounded bg-[#2a2a2a] px-2 py-1 text-[10px] text-slate-300 transition-colors hover:bg-blue-600/20 hover:text-blue-400"
          >
            <Copy className="h-3 w-3" />
            Copy
          </button>
          <button
            onClick={onClear}
            title="Clear logs"
            className="flex items-center gap-1 rounded bg-[#2a2a2a] px-2 py-1 text-[10px] text-slate-300 transition-colors hover:bg-blue-600/20 hover:text-blue-400"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      {/* Lines display */}
      <div
        ref={terminalRef}
        className="flex-1 overflow-y-auto p-4 space-y-1.5 scrollbar-thin scrollbar-thumb-[#2d2d2d] scrollbar-track-transparent"
      >
        <div className="text-slate-500 text-[10px] mb-2 border-b border-[#2d2d2d] pb-1.5 font-sans">
          SYSTEM CONTAINER INGRESS ON PORT 3000 // DEVELOPMENT MODE COLD-START SUCCESS // TYPE 'help' FOR COMMANDS
        </div>
        {lines.map((line, idx) => (
          <div key={idx} className="flex items-start gap-2 leading-relaxed whitespace-pre-wrap font-mono text-[11px]">
            <span className="text-[10px] text-slate-600 select-none pt-0.5">[{line.timestamp}]</span>
            <span className={getLineStyles(line.type)}>{line.text}</span>
          </div>
        ))}
      </div>

      {/* Input console */}
      <form onSubmit={handleCommandSubmit} className="flex border-t border-[#2d2d2d] bg-[#141414] px-4 py-2">
        <span className="mr-2 text-blue-400 font-bold select-none">$</span>
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Enter shell command (e.g. unpack, repack, root, debloat, help)..."
          className="flex-1 bg-transparent font-mono text-[11px] text-slate-200 outline-hidden border-none focus:ring-0 p-0 placeholder-slate-650"
        />
        <button
          type="submit"
          className="ml-2 text-slate-500 hover:text-blue-400 transition-colors"
        >
          <ArrowUpRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
