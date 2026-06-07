/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Sliders, 
  Cpu, 
  Trash2, 
  Layers, 
  ShieldCheck, 
  Compass, 
  Settings, 
  FileText, 
  Play, 
  Download, 
  Sparkle
} from 'lucide-react';
import { ProjectTree } from '../types';

interface RomDashboardProps {
  tree: ProjectTree;
  onUpdateFileContent: (fileId: string, content: string) => void;
  onDeleteNode: (nodeId: string, quiet?: boolean) => void;
  onRecreateNode: (id: string, name: string, type: 'file' | 'folder', parentId: string, content?: string) => void;
  onCookAction: (actionType: string) => void;
}

export const RomDashboard: React.FC<RomDashboardProps> = ({
  tree,
  onUpdateFileContent,
  onDeleteNode,
  onRecreateNode,
  onCookAction,
}) => {
  // Local parsed state of build.prop
  const [model, setModel] = useState('Pixel 8 Pro');
  const [brand, setBrand] = useState('google');
  const [release, setRelease] = useState('14');
  const [density, setDensity] = useState(480);
  const [heapsize, setHeapsize] = useState('512m');
  const [buildType, setBuildType] = useState('userdebug');

  // Monitor build.prop in project tree and sync to visual controls
  useEffect(() => {
    const buildPropNode = tree['root/system/build.prop'];
    if (buildPropNode && buildPropNode.content) {
      const text = buildPropNode.content;
      // Parse properties
      const lines = text.split('\n');
      lines.forEach(line => {
        const clean = line.trim();
        if (clean.startsWith('#') || !clean.includes('=')) return;
        const index = clean.indexOf('=');
        const key = clean.substring(0, index).trim();
        const val = clean.substring(index + 1).trim();

        if (key === 'ro.product.model') setModel(val);
        else if (key === 'ro.product.brand') setBrand(val);
        else if (key === 'ro.build.version.release') setRelease(val);
        else if (key === 'ro.sf.lcd_density') {
          const parsed = parseInt(val, 10);
          if (!isNaN(parsed)) setDensity(parsed);
        }
        else if (key === 'dalvik.vm.heapsize') setHeapsize(val);
        else if (key === 'ro.build.type') setBuildType(val);
      });
    }
  }, [tree]);

  // Synchronize changes back to root/system/build.prop
  const saveBuildProperties = (updatedKey: string, updatedVal: string) => {
    const buildPropNode = tree['root/system/build.prop'];
    if (!buildPropNode) return;

    const text = buildPropNode.content || '';
    const lines = text.split('\n');
    let found = false;

    const newLines = lines.map(line => {
      const clean = line.trim();
      if (clean.startsWith('#') || !clean.includes('=')) return line;
      const index = clean.indexOf('=');
      const key = clean.substring(0, index).trim();
      if (key === updatedKey) {
        found = true;
        return `${key}=${updatedVal}`;
      }
      return line;
    });

    if (!found) {
      newLines.push(`${updatedKey}=${updatedVal}`);
    }

    onUpdateFileContent('root/system/build.prop', newLines.join('\n'));
  };

  // Check if system APKs exist to model visually in Debloater UI
  const hasChrome = !!tree['root/system/app/Chrome/Chrome.apk'];
  const hasYouTube = !!tree['root/system/app/YouTube/YouTube.apk'];
  const hasCalculator = !!tree['root/system/app/BasicCalculator/BasicCalculator.apk'];

  const toggleApk = (apkType: 'Chrome' | 'YouTube' | 'BasicCalculator', currentlyPresent: boolean) => {
    if (currentlyPresent) {
      // Uninstall system app - Delete from tree state
      if (apkType === 'Chrome') {
        onDeleteNode('root/system/app/Chrome/Chrome.apk', true);
        onDeleteNode('root/system/app/Chrome', true);
      } else if (apkType === 'YouTube') {
        onDeleteNode('root/system/app/YouTube/YouTube.apk', true);
        onDeleteNode('root/system/app/YouTube', true);
      } else if (apkType === 'BasicCalculator') {
        onDeleteNode('root/system/app/BasicCalculator/BasicCalculator.apk', true);
        onDeleteNode('root/system/app/BasicCalculator', true);
      }
    } else {
      // Re-install system app - Recreate in tree state
      if (apkType === 'Chrome') {
        onRecreateNode('root/system/app/Chrome', 'Chrome', 'folder', 'root/system/app');
        onRecreateNode(
          'root/system/app/Chrome/Chrome.apk', 
          'Chrome.apk', 
          'file', 
          'root/system/app/Chrome', 
          '[Binary APK Data - Google Chrome browser system package]\nSize: 124.5 MB\nVersion: 122.0.6261.119'
        );
      } else if (apkType === 'YouTube') {
        onRecreateNode('root/system/app/YouTube', 'YouTube', 'folder', 'root/system/app');
        onRecreateNode(
          'root/system/app/YouTube/YouTube.apk', 
          'YouTube.apk', 
          'file', 
          'root/system/app/YouTube', 
          '[Binary APK Data - Google YouTube official client system package]\nSize: 45.1 MB\nVersion: 19.05.35'
        );
      } else if (apkType === 'BasicCalculator') {
        onRecreateNode('root/system/app/BasicCalculator', 'BasicCalculator', 'folder', 'root/system/app');
        onRecreateNode(
          'root/system/app/BasicCalculator/BasicCalculator.apk', 
          'BasicCalculator.apk', 
          'file', 
          'root/system/app/BasicCalculator', 
          '[Binary APK Data - AOSP Simple Calculator system package]\nSize: 1.2 MB\nVersion: 14.1'
        );
      }
    }
  };

  // Helper properties to check Magisk status by analyzing updater-script
  const updaterScriptNode = tree['root/META-INF/com/google/android/updater-script'];
  const hasMagiskPatch = updaterScriptNode?.content?.includes('Applying Magisk') || false;

  const toggleMagiskRoot = () => {
    if (!updaterScriptNode || !updaterScriptNode.content) return;
    const content = updaterScriptNode.content;
    let newContent = '';
    if (hasMagiskPatch) {
      newContent = content.replace('ui_print("Applying Magisk Superuser modifications...");\n', '');
      onCookAction('root-remove');
    } else {
      newContent = content.replace('ui_print("Installation Complete!");', 'ui_print("Applying Magisk Superuser modifications...");\nui_print("Installation Complete!");');
      onCookAction('root');
    }
    onUpdateFileContent('root/META-INF/com/google/android/updater-script', newContent);
  };

  // 7. Startup Profiler Metrics Gathering
  const [profile, setProfile] = useState<{
    backendStartupTime?: number;
    workspaceScanTime?: number;
    explorerRenderTime?: number;
    monacoInitTime?: number;
  } | null>(null);

  useEffect(() => {
    const isElectron = typeof window !== 'undefined' && 'electronAPI' in window;
    if (isElectron && (window as any).electronAPI && (window as any).electronAPI.getStartupProfile) {
      const fetchProfile = () => {
        (window as any).electronAPI.getStartupProfile().then((p: any) => {
          if (p) {
            setProfile(p);
          }
        });
      };
      
      fetchProfile();
      // Listen for updates or poll to catch late initialization factors (e.g. Monaco mounting)
      const interval = setInterval(fetchProfile, 2000);
      return () => clearInterval(interval);
    } else {
      // Standard static/mock bounds for default web client sandboxing
      setProfile({
        backendStartupTime: 420,
        workspaceScanTime: 85,
        explorerRenderTime: 64,
        monacoInitTime: 195,
      });
    }
  }, []);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-900 p-6 space-y-6 text-slate-300 scrollbar-thin scrollbar-thumb-slate-800">
      {/* Upper Pitch: Welcome block */}
      <div className="rounded-xl border border-slate-800 bg-linear-to-r from-blue-950/20 to-slate-955 p-6 shadow-xs flex items-center justify-between">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-center gap-2">
            <span className="rounded bg-blue-500/15 border border-blue-500/20 px-2 py-0.5 text-[10px] font-mono uppercase text-blue-400">Android Build Utility</span>
            <span className="text-slate-500 text-xs">Firmware Kitchen • Active Session</span>
          </div>
          <h2 className="font-sans text-xl font-bold tracking-tight text-white">Active Culinary Board</h2>
          <p className="text-slate-400 text-xs leading-relaxed">
            Welcome to the kitchen dashboard. The properties, system packages, and core structures configured below sync inside the **Project Tree** in real time. De-selecting applications deletes their nodes, while tweaking variables updates `build.prop` automatically.
          </p>
        </div>
        <div className="hidden lg:flex items-center justify-center p-3 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 animate-pulse">
          <Sparkle className="h-8 w-8" />
        </div>
      </div>

      {/* Startup Diagnostic Profiler Summary Segment */}
      {profile && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/35 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800/60 pb-2">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <h4 className="font-sans text-xs font-bold uppercase tracking-wider text-slate-300">System Diagnostic & Startup Profiler</h4>
            </div>
            <span className="font-mono text-[9px] text-slate-500 uppercase">Interactive performance telemetry</span>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-850 space-y-1">
              <span className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Backend startup</span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-base font-bold text-slate-200">
                  {profile.backendStartupTime ? `${profile.backendStartupTime} ms` : 'Waiting...'}
                </span>
                <span className="text-[9px] text-emerald-500 font-mono">🟢 OK</span>
              </div>
            </div>

            <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-850 space-y-1">
              <span className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Workspace scan</span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-base font-bold text-slate-200">
                  {profile.workspaceScanTime ? `${profile.workspaceScanTime} ms` : 'Computing...'}
                </span>
                <span className="text-[9px] text-emerald-500 font-mono">⚡ Async</span>
              </div>
            </div>

            <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-850 space-y-1">
              <span className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Explorer render</span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-base font-bold text-slate-200">
                  {profile.explorerRenderTime ? `${profile.explorerRenderTime} ms` : 'Rendering...'}
                </span>
                <span className="text-[9px] text-emerald-500 font-mono">📦 Lazy</span>
              </div>
            </div>

            <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-850 space-y-1">
              <span className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">Monaco Init</span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-base font-bold text-slate-200">
                  {profile.monacoInitTime ? `${profile.monacoInitTime} ms` : 'Not loaded'}
                </span>
                <span className="text-[9px] text-slate-500 font-mono">
                  {profile.monacoInitTime ? '🚀 Ready' : 'On Demand'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Core Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* Properties Tweaker Grid */}
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-950/50 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Sliders className="h-5 w-5 text-blue-400" />
            <div>
              <h3 className="font-sans text-sm font-semibold text-slate-100">Visual `build.prop` Configurer</h3>
              <p className="text-[10px] text-slate-500">Modifies parameters inside root/system/build.prop</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Device Brand */}
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider font-mono text-slate-400">Device Brand</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  saveBuildProperties('ro.product.brand', e.target.value);
                }}
                className="w-full rounded border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-blue-500"
              />
            </div>

            {/* Model Name */}
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider font-mono text-slate-400">Target Model (ro.product.model)</label>
              <input
                type="text"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  saveBuildProperties('ro.product.model', e.target.value);
                }}
                className="w-full rounded border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-blue-500"
              />
            </div>

            {/* Android OS Release */}
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider font-mono text-slate-400">Android OS Release</label>
              <select
                value={release}
                onChange={(e) => {
                  setRelease(e.target.value);
                  saveBuildProperties('ro.build.version.release', e.target.value);
                  saveBuildProperties('ro.build.version.sdk', e.target.value === '14' ? '34' : '33');
                }}
                className="w-full rounded border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-blue-500"
              >
                <option value="14">Android 14 (U / SDK 34)</option>
                <option value="13">Android 13 (T / SDK 33)</option>
                <option value="12">Android 12 (S / SDK 31)</option>
              </select>
            </div>

            {/* Dalvik VM Heap Size */}
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider font-mono text-slate-400">Dalvik JVM Heap Size</label>
              <select
                value={heapsize}
                onChange={(e) => {
                  setHeapsize(e.target.value);
                  saveBuildProperties('dalvik.vm.heapsize', e.target.value);
                }}
                className="w-full rounded border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-blue-500"
              >
                <option value="128m">128MB (Ultra Conservative)</option>
                <option value="256m">256MB (Standard)</option>
                <option value="512m">512MB (High Performance)</option>
                <option value="1024m">1024MB (Heavy Gaming)</option>
              </select>
            </div>

            {/* LCD Screen Density (DPI) */}
            <div className="sm:col-span-2 space-y-2 pt-2 border-t border-slate-900">
              <div className="flex justify-between items-center text-[10px] uppercase font-mono text-slate-400">
                <span>Screen LCD Density (ro.sf.lcd_density)</span>
                <span className="font-semibold text-blue-400">{density} DPI</span>
              </div>
              <input
                type="range"
                min="160"
                max="640"
                step="40"
                value={density}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setDensity(val);
                  saveBuildProperties('ro.sf.lcd_density', val.toString());
                }}
                className="w-full accent-blue-500 bg-slate-800 h-1 rounded-lg aparecer-slider"
              />
              <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                <span>160 DPI (mdpi)</span>
                <span>320 DPI (xhdpi)</span>
                <span>480 DPI (xxhdpi)</span>
                <span>640 DPI (xxxhdpi)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Debloater Widget */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Trash2 className="h-5 w-5 text-indigo-400" />
              <div>
                <h3 className="font-sans text-sm font-semibold text-slate-100">OS Debloater Control</h3>
                <p className="text-[10px] text-slate-500">Deletes packages straight from tree</p>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-normal">
              Toggle APK packages below. Turning a switch off physically deletes its folder and sub-files in the workspace project tree.
            </p>

            <div className="space-y-2.5 pt-2">
              {/* Chrome Browser */}
              <div className="flex items-center justify-between rounded-lg bg-slate-900 border border-slate-850 p-2.5">
                <div className="flex flex-col">
                  <span className="font-sans text-xs font-semibold text-slate-200">Google Chrome</span>
                  <span className="text-[9px] font-mono text-slate-500">Chrome.apk (124 MB)</span>
                </div>
                <button
                  onClick={() => toggleApk('Chrome', hasChrome)}
                  className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 outline-hidden ${
                    hasChrome ? 'bg-indigo-600' : 'bg-slate-800'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ${
                      hasChrome ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* YouTube App */}
              <div className="flex items-center justify-between rounded-lg bg-slate-900 border border-slate-850 p-2.5">
                <div className="flex flex-col">
                  <span className="font-sans text-xs font-semibold text-slate-200">YouTube Client</span>
                  <span className="text-[9px] font-mono text-slate-500">YouTube.apk (45 MB)</span>
                </div>
                <button
                  onClick={() => toggleApk('YouTube', hasYouTube)}
                  className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 outline-hidden ${
                    hasYouTube ? 'bg-indigo-600' : 'bg-slate-800'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ${
                      hasYouTube ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Basic Calculator */}
              <div className="flex items-center justify-between rounded-lg bg-slate-900 border border-slate-850 p-2.5">
                <div className="flex flex-col">
                  <span className="font-sans text-xs font-semibold text-slate-200">AOSP Calculator</span>
                  <span className="text-[9px] font-mono text-slate-500">BasicCalculator.apk (1.2 MB)</span>
                </div>
                <button
                  onClick={() => toggleApk('BasicCalculator', hasCalculator)}
                  className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 outline-hidden ${
                    hasCalculator ? 'bg-indigo-600' : 'bg-slate-800'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ${
                      hasCalculator ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="text-[9px] text-slate-500 font-mono text-center border-t border-slate-900 pt-2">
            Workspace: { [hasChrome, hasYouTube, hasCalculator].filter(Boolean).length } of 3 core APKs selected.
          </div>
        </div>
      </div>

      {/* Culinary Utilities Action Matrix */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-emerald-500" />
            <div>
              <h3 className="font-sans text-sm font-semibold text-slate-100">Core ROM Compiler Scripts</h3>
              <p className="text-[10px] text-slate-500">Trigger standard compilation operations with terminal logs</p>
            </div>
          </div>
          <span className="text-[10px] font-mono text-slate-500">KITCHEN PARALLEL PROCESSORS</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Action 1: Extract/Unpack */}
          <button
            onClick={() => onCookAction('unpack')}
            className="flex flex-col text-left rounded-lg bg-slate-900 border border-slate-800 p-3.5 hover:border-blue-500/40 hover:bg-slate-850 transition cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-2">
              <Compass className="h-4 w-4 text-blue-400" />
              <span className="text-xs font-semibold text-slate-200 font-sans">Unpack Firmware</span>
            </div>
            <p className="text-[10px] text-slate-400 flex-1 leading-normal mb-3">
              Unpack ROM image packages, extract the kernel boot.img configurations, and expand system partitions.
            </p>
            <span className="self-end text-[9px] text-blue-400 font-mono flex items-center gap-1">
              Run Script <Play className="h-2 w-2" />
            </span>
          </button>

          {/* Action 2: Deodex bytecode */}
          <button
            onClick={() => onCookAction('deodex')}
            className="flex flex-col text-left rounded-lg bg-slate-900 border border-slate-800 p-3.5 hover:border-blue-500/40 hover:bg-slate-850 transition cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-2">
              <Layers className="h-4 w-4 text-blue-400" />
              <span className="text-xs font-semibold text-slate-200 font-sans">Deodex framework</span>
            </div>
            <p className="text-[10px] text-slate-400 flex-1 leading-normal mb-3">
              Combines APK and ODEX bytecodes to allow custom theme overlays, asset swapping, and system edits.
            </p>
            <span className="self-end text-[9px] text-blue-400 font-mono flex items-center gap-1">
              Run Script <Play className="h-2 w-2" />
            </span>
          </button>

          {/* Action 3: Magisk Root check */}
          <button
            onClick={toggleMagiskRoot}
            className={`flex flex-col text-left rounded-lg bg-slate-900 border p-3.5 hover:bg-slate-850 transition cursor-pointer ${
              hasMagiskPatch ? 'border-emerald-600/50 hover:border-emerald-500' : 'border-slate-800 hover:border-rose-500/40'
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className={`h-4 w-4 ${hasMagiskPatch ? 'text-emerald-400' : 'text-slate-400'}`} />
              <span className="text-xs font-semibold text-slate-200 font-sans">Magisk Root Integration</span>
            </div>
            <p className="text-[10px] text-slate-400 flex-1 leading-normal mb-3">
              {hasMagiskPatch 
                ? 'Magisk systemless root hook is injected in updater-script OTA files. Click to remove patch.' 
                : 'Inject flashable update system-less root patches. Edits com/google/android/updater-script.'}
            </p>
            <span className={`self-end text-[9px] font-mono flex items-center gap-1 ${
              hasMagiskPatch ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {hasMagiskPatch ? 'Active (Click to Remove)' : 'Inject Patch'} <Play className="h-2 w-2" />
            </span>
          </button>

          {/* Action 4: Unify repack */}
          <button
            onClick={() => onCookAction('pack')}
            className="flex flex-col text-left rounded-lg bg-slate-900 border border-slate-800 p-3.5 hover:border-emerald-500/40 hover:bg-slate-850 transition cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-2">
              <Download className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-semibold text-slate-200 font-sans">Repack & Sign OS</span>
            </div>
            <p className="text-[10px] text-slate-400 flex-1 leading-normal mb-3">
              Pack files, sign update binaries with a developer key signature, and compile the final flashable zip.
            </p>
            <span className="self-end text-[9px] text-emerald-400 font-mono flex items-center gap-1">
              Compile Target <Play className="h-2 w-2" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
