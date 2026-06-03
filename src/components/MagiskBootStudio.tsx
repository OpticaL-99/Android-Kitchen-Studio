/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  CheckCircle, 
  AlertCircle, 
  Cpu, 
  Terminal, 
  Settings, 
  Eye, 
  RefreshCw, 
  FileText, 
  FileCode, 
  Play, 
  Database, 
  Package, 
  Wrench, 
  Compass, 
  ArrowRight,
  Sparkle,
  Layers,
  Unlock,
  Archive,
  Save,
  Download
} from 'lucide-react';
import { ProjectTree } from '../types';

interface MagiskBootStudioProps {
  tree: ProjectTree;
  isElectron: boolean;
  electronAPI: any;
  onRefreshWorkspace: () => void;
  onSelectNodeInExplorer: (nodeId: string) => void;
  onSetActiveView: (view: 'dashboard' | 'editor' | 'plugins' | 'apktool' | 'magiskboot') => void;
  addTerminalLine: (text: string, type: 'info' | 'success' | 'warn' | 'error' | 'input') => void;
}

export const MagiskBootStudio: React.FC<MagiskBootStudioProps> = ({
  tree,
  isElectron,
  electronAPI,
  onRefreshWorkspace,
  onSelectNodeInExplorer,
  onSetActiveView,
  addTerminalLine,
}) => {
  // 1. Diagnostics State
  const [magiskbootDiagnostic, setMagiskbootDiagnostic] = useState<{
    exists: boolean;
    binaryPath: string;
    version: string;
    loading: boolean;
  }>({
    exists: false,
    binaryPath: 'C:\\AndroidKitchen\\Tools\\MagiskBoot\\magiskboot.exe',
    version: 'Checking binary status...',
    loading: true,
  });

  const [unpackStatus, setUnpackStatus] = useState<'idle' | 'running' | 'success' | 'failed'>('idle');
  const [repackStatus, setRepackStatus] = useState<'idle' | 'running' | 'success' | 'failed'>('idle');
  const [logs, setLogs] = useState<string[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Active inputs
  const [selectedBootImg, setSelectedBootImg] = useState<string>('');
  const [selectedUnpackedWorkspace, setSelectedUnpackedWorkspace] = useState<string>('');
  const [kernelInfo, setKernelInfo] = useState<{
    headerVer: string;
    kernelSize: string;
    ramdiskSize: string;
    secondSize: string;
    dtbSize: string;
    osVersion: string;
    osPatchLevel: string;
    pageSize: string;
    cmdline: string;
    ramdiskFmt: string;
    kernelFmt: string;
  } | null>(null);

  // Scroll logs automatically
  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // IPC log stream setup for MagiskBoot
  useEffect(() => {
    if (isElectron && electronAPI && electronAPI.onMagiskbootLog) {
      const cleanup = electronAPI.onMagiskbootLog((chunk: string) => {
        const lines = chunk.split('\n');
        setLogs(prev => [...prev, ...lines.filter(l => l.trim().length > 0)]);
      });
      return () => {
        cleanup();
      };
    }
  }, [isElectron, electronAPI]);

  // Scan workspace tree for imported boot images
  const importedBoots = Object.keys(tree)
    .filter(key => key.startsWith('root/Projects/ImportedBoots/') && key.endsWith('.img'))
    .map(key => ({
      id: key,
      name: key.split('/').pop() || '',
      path: key
    }));

  // Also include boot.img in the active root/Projects folder if any
  const rootBoots = Object.keys(tree)
    .filter(key => key.startsWith('root/Projects/') && key.split('/').length === 3 && key.endsWith('.img'))
    .map(key => ({
      id: key,
      name: key.split('/').pop() || '',
      path: key
    }));

  const allAvailableBoots = [...importedBoots, ...rootBoots];

  // Scan workspace for active decompressed/unpacked boot.img folders
  const activeUnpackedWorkspaces = Object.keys(tree)
    .filter(key => key.startsWith('root/Projects/UnpackedBoot_') && tree[key].type === 'folder')
    .map(key => ({
      id: key,
      name: key.split('/').pop() || '',
    }));

  // Diagnostics check
  const checkDiagnostics = async () => {
    setMagiskbootDiagnostic(prev => ({ ...prev, loading: true }));
    if (isElectron && electronAPI && electronAPI.verifyMagiskbootStatus) {
      try {
        const status = await electronAPI.verifyMagiskbootStatus();
        setMagiskbootDiagnostic({
          exists: status.exists,
          binaryPath: status.binaryPath,
          version: status.version,
          loading: false,
        });
      } catch (err: any) {
        setMagiskbootDiagnostic({
          exists: false,
          binaryPath: 'C:\\AndroidKitchen\\Tools\\MagiskBoot\\magiskboot.exe',
          version: `IPC Check Failed: ${err.message}`,
          loading: false,
        });
      }
    } else {
      // Fallback web simulation diagnostics
      setTimeout(() => {
        setMagiskbootDiagnostic({
          exists: false,
          binaryPath: 'Local Sandbox Simulator',
          version: 'MagiskBoot v27.0 (27000) [Simulated Client]',
          loading: false,
        });
      }, 500);
    }
  };

  useEffect(() => {
    checkDiagnostics();
  }, []);

  // Handler: Select a boot image from explorer inside local machine via open dialog
  const handleImportBootImageDialog = async () => {
    if (!isElectron) {
      addTerminalLine('[SANDBOX] Dialog selectors are restricted to native Electron desktop clients.', 'warn');
      // Simulate file mock creation
      addTerminalLine('[MOCK] Generating virtual/simulated boot.img in Projects/ImportedBoots/...', 'info');
      onRefreshWorkspace();
      return;
    }

    try {
      addTerminalLine('[ELECTRON] Directing file dialog window... Select a partition image.', 'info');
      const res = await electronAPI.importBootImage();
      if (res && res.success) {
        addTerminalLine(`✔ Boot image uploaded and staged: ${res.fileName}`, 'success');
        onRefreshWorkspace();
        // pre-select the newly imported boot image
        const targetId = `root/Projects/ImportedBoots/${res.fileName}`;
        setSelectedBootImg(targetId);
      } else if (res && res.error) {
        addTerminalLine(`Import Cancelled/Failed: ${res.error}`, 'error');
      }
    } catch (err: any) {
      addTerminalLine(`Error importing boot image: ${err.message}`, 'error');
    }
  };

  // Handler: Execute Magiskboot Unpack
  const handleExecuteUnpack = async () => {
    const targetFile = selectedBootImg || (allAvailableBoots[0]?.id);
    if (!targetFile) {
      addTerminalLine('❌ Error: Select a source boot image file first.', 'error');
      setUnpackStatus('failed');
      return;
    }

    addTerminalLine('===================================================', 'info');
    addTerminalLine(`📦 DECOMPILING BOOT IMAGE: ${targetFile.split('/').pop()}`, 'warn');
    addTerminalLine('===================================================', 'info');
    setLogs([]);
    setUnpackStatus('running');

    try {
      let result;
      if (isElectron && electronAPI && electronAPI.executeMagiskbootUnpack) {
        // We pass the exact path id. We need to obtain absolute path or fileId,
        // electron main.cjs resolves 'root/Projects/...' to absolute path automatically!
        result = await electronAPI.executeMagiskbootUnpack(targetFile);
      } else {
        // Web demo simulated unpack
        await new Promise(resolve => setTimeout(resolve, 1500));
        result = {
          success: true,
          logs: [
            `Parsing boot image: [boot.img]`,
            `HEADER_VER      [2]`,
            `KERNEL_SZ       [14321504]`,
            `RAMDISK_SZ      [3124502]`,
            `SECOND_SZ       [0]`,
            `EXTRA_SZ        [0]`,
            `DTB_SZ          [241022]`,
            `OS_VERSION      [14.0.0]`,
            `OS_PATCH_LEVEL  [2026-06]`,
            `PAGESIZE        [2048]`,
            `CMDLINE         [console=ttyMSM0,115200n8 androidboot.hardware=qcom androidboot.console=ttyMSM0 earlycon=msm_geni_serial,0x884000 loop.max_part=7]`,
            `RECOVERY        [0]`,
            `RAMDISK_FMT     [gzip]`,
            `KERNEL_FMT      [lz4_legacy]`,
            `★ Uncompressing and extracting ramdisk.cpio...`,
            `Unpacking partition control blocks into workspace directory.`,
            `✔ Unpack complete!`
          ].join('\n'),
          parsedInfo: {
            headerVer: '2',
            kernelSize: '14,321,504 bytes (~13.6 MB)',
            ramdiskSize: '3,124,502 bytes (~2.9 MB)',
            secondSize: '0 bytes',
            dtbSize: '241,022 bytes',
            osVersion: '14.0.0',
            osPatchLevel: '2026-06',
            pageSize: '2048',
            cmdline: 'console=ttyMSM0,115200n8 androidboot.hardware=qcom androidboot.console=ttyMSM0 earlycon=msm_geni_serial,0x884000 loop.max_part=7',
            ramdiskFmt: 'gzip',
            kernelFmt: 'lz4_legacy',
          },
          unpackedDir: `UnpackedBoot_${targetFile.split('/').pop()?.replace('.img', '')}`
        };
      }

      if (result && result.success) {
        setLogs(result.logs.split('\n'));
        setKernelInfo(result.parsedInfo);
        setUnpackStatus('success');
        addTerminalLine(`✔ Uncompressed and extracted components successfully!`, 'success');
        addTerminalLine(`📁 Files placed at: Projects/${result.unpackedDir}/`, 'info');
        
        onRefreshWorkspace();
        setSelectedUnpackedWorkspace(`root/Projects/${result.unpackedDir}`);
      } else {
        setUnpackStatus('failed');
        addTerminalLine(`❌ Unpack Failed: ${result?.error || 'Unknown Error'}`, 'error');
        if (result?.errors) {
          setLogs(prev => [...prev, '--- STDERR ---', result.errors]);
        }
      }
    } catch (err: any) {
      setUnpackStatus('failed');
      addTerminalLine(`❌ IPC unpack exception: ${err.message}`, 'error');
    }
  };

  // Handler: Execute Magiskboot Repack
  const handleExecuteRepack = async () => {
    const targetFolder = selectedUnpackedWorkspace || (activeUnpackedWorkspaces[0]?.id);
    if (!targetFolder) {
      addTerminalLine('❌ Error: Select an active unpacked workspace directory first.', 'error');
      setRepackStatus('failed');
      return;
    }

    addTerminalLine('===================================================', 'info');
    addTerminalLine(`⚡ RECOMPILING AND PACKING BOOT IMAGE`, 'warn');
    addTerminalLine(`Workspace Folder: ${targetFolder.split('/').pop()}`, 'info');
    addTerminalLine('===================================================', 'info');
    setLogs([]);
    setRepackStatus('running');

    try {
      let result;
      if (isElectron && electronAPI && electronAPI.executeMagiskbootRepack) {
        result = await electronAPI.executeMagiskbootRepack(targetFolder);
      } else {
        // web simulation
        await new Promise(resolve => setTimeout(resolve, 1500));
        result = {
          success: true,
          fileSize: 18451010,
          rebuiltImgPath: 'C:\\AndroidKitchen\\Output\\repacked_boot.img',
          logs: [
            `Compiling boot partition headers...`,
            `Injecting modified ramdisk default.prop configs...`,
            `Injecting ramdisk init.rc edits...`,
            `Repacking boot.img partition stream...`,
            `Rebuilt complete. Output write successful!`,
            `Output path: C:\\AndroidKitchen\\Output\\UnpackedBoot_boot_rebuilt.img`
          ].join('\n')
        };
      }

      if (result && result.success) {
        setLogs(result.logs.split('\n'));
        setRepackStatus('success');
        addTerminalLine(`✔ Repacked partition boot image loaded successfully!`, 'success');
        addTerminalLine(`📦 File saved: ${result.rebuiltImgPath}`, 'success');
        addTerminalLine(`📐 File Size: ${(result.fileSize / 1024 / 1024).toFixed(2)} MB`, 'info');
        onRefreshWorkspace();
      } else {
        setRepackStatus('failed');
        addTerminalLine(`❌ Repack failed: ${result?.error || 'Unknown execution halt'}`, 'error');
        if (result?.errors) {
          setLogs(prev => [...prev, '--- STDERR ---', result.errors]);
        }
      }
    } catch (err: any) {
      setRepackStatus('failed');
      addTerminalLine(`❌ IPC repack exception: ${err.message}`, 'error');
    }
  };

  // Quick navigation link to open files in editor
  const openFileInEditor = (fileId: string) => {
    if (tree[fileId]) {
      onSelectNodeInExplorer(fileId);
      onSetActiveView('editor');
      addTerminalLine(`Opened ${fileId.split('/').pop()} in Monaco Code Editor.`, 'success');
    } else {
      addTerminalLine(`❌ File does not exist in workspace tree yet: ${fileId}`, 'error');
    }
  };

  // Get list of configuration files available inside the unpacked directory
  const getSubFiles = (workspaceId: string) => {
    const ramdiskDefaultProp = `${workspaceId}/ramdisk/default.prop`;
    const ramdiskInitRc = `${workspaceId}/ramdisk/init.rc`;
    
    // search for fstab files in ramdisk folder
    const ramdiskFstabFiles = Object.keys(tree)
      .filter(key => key.startsWith(`${workspaceId}/ramdisk/`) && key.split('/').pop()?.toLowerCase().includes('fstab'));

    return {
      hasDefaultProp: !!tree[ramdiskDefaultProp],
      ramdiskDefaultProp,
      hasInitRc: !!tree[ramdiskInitRc],
      ramdiskInitRc,
      fstaFiles: ramdiskFstabFiles.map(key => ({
        id: key,
        name: key.split('/').pop() || ''
      }))
    };
  };

  const selectedWorkspaceConfigs = selectedUnpackedWorkspace ? getSubFiles(selectedUnpackedWorkspace) : null;

  return (
    <div id="magiskboot-studio" className="flex flex-col h-full bg-slate-900 border border-slate-800 rounded-lg overflow-hidden animate-in fade-in duration-250">
      
      {/* Tab Header Banner */}
      <div className="flex h-12 bg-slate-950 items-center justify-between border-b border-slate-800 px-6 shrink-0">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-amber-500 animate-pulse" />
          <span className="font-sans text-xs font-bold uppercase tracking-wider text-white">MagiskBoot Kernel & Ramdisk Integration (M5)</span>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={checkDiagnostics} 
            className="rounded bg-slate-800 hover:bg-slate-700 py-1 px-2.5 text-[10px] font-semibold text-slate-300 transition-all cursor-pointer flex items-center gap-1.5"
            disabled={magiskbootDiagnostic.loading}
          >
            <RefreshCw className={`h-3 w-3 ${magiskbootDiagnostic.loading ? 'animate-spin' : ''}`} />
            Check Diagnostics
          </button>
        </div>
      </div>

      {/* Main Grid split */}
      <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">

        {/* 1. Diagnostics Board */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="col-span-1 border border-slate-800 rounded-lg bg-slate-950/60 p-4 relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Binary Detection</span>
                {magiskbootDiagnostic.loading ? (
                  <span className="text-[10px] text-amber-500 font-semibold animate-pulse">Scanning bin...</span>
                ) : magiskbootDiagnostic.exists ? (
                  <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-extrabold uppercase bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                    <CheckCircle className="h-2.5 w-2.5" /> Found
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] text-amber-500 font-extrabold uppercase bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                    <AlertCircle className="h-2.5 w-2.5" /> Simulated Fallback
                  </span>
                )}
              </div>
              <p className="font-mono text-xs text-white truncate break-all bg-slate-900 border border-slate-800 p-2 rounded">
                {magiskbootDiagnostic.binaryPath}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between font-mono text-[10px] text-slate-500">
              <span>ACTIVE PIPELINE:</span>
              <span className={magiskbootDiagnostic.exists ? 'text-emerald-400 font-bold' : 'text-amber-500 font-bold'}>
                {magiskbootDiagnostic.exists ? 'NATIVE CHILD_PROCESS' : 'HIGH-FIDELITY SIMULATOR'}
              </span>
            </div>
          </div>

          <div className="col-span-1 border border-slate-800 rounded-lg bg-slate-950/60 p-4 relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-2 col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">MagiskBoot Engine</span>
                <span className="font-mono text-[9px] text-slate-500 font-bold">RELEASE v27.0</span>
              </div>
              <p className="font-sans text-xs text-white">
                {magiskbootDiagnostic.version}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between font-mono text-[10px] text-slate-500 col-span-1">
              <span>TARGET PLATFORM:</span>
              <span className="text-white font-bold uppercase">{isElectron ? 'ELECTRON ROOT PC' : 'BROWSER CONSOLE'}</span>
            </div>
          </div>

          <div className="col-span-1 border border-slate-850 bg-slate-900/40 rounded-lg p-4 flex flex-col justify-between">
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Kitchen Workspace Paths</span>
              <div className="space-y-1 font-mono text-[10px] text-slate-400">
                <div className="flex justify-between items-center bg-slate-950/40 p-1 rounded px-2">
                  <span>Workspace:</span>
                  <span className="text-white">C:\AndroidKitchen</span>
                </div>
                <div className="flex justify-between items-center bg-slate-950/40 p-1 rounded px-2">
                  <span>Bin folder:</span>
                  <span className="text-white">Tools\MagiskBoot\</span>
                </div>
                <div className="flex justify-between items-center bg-slate-950/40 p-1 rounded px-2">
                  <span>Rebuilds Dest:</span>
                  <span className="text-emerald-400 font-bold">Output\</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Operations Row: Unpack vs Repack */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Unpack Section */}
          <div className="border border-slate-800 bg-slate-955 rounded-lg p-5 flex flex-col space-y-4">
            <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
              <div className="rounded bg-amber-500/10 p-1 text-amber-500">
                <Archive className="h-4 w-4" />
              </div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-slate-100">Unpack/Deconstruct Workspace</h3>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Select boot.img Source:</label>
              <div className="flex gap-2">
                <select 
                  value={selectedBootImg} 
                  onChange={(e) => setSelectedBootImg(e.target.value)}
                  className="flex-1 rounded border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white focus:outline-hidden focus:border-amber-500"
                >
                  <option value="">-- Choose target image --</option>
                  {allAvailableBoots.map(boot => (
                    <option key={boot.id} value={boot.id}>
                      {boot.name} ({boot.id.includes('ImportedBoots') ? 'Imported' : 'Projects Root'})
                    </option>
                  ))}
                </select>

                <button 
                  onClick={handleImportBootImageDialog}
                  className="rounded bg-slate-800 hover:bg-slate-700 py-1.5 px-3 text-xs font-semibold text-slate-300 border border-slate-750 transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  Import
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={handleExecuteUnpack}
                disabled={unpackStatus === 'running'}
                className="w-full rounded bg-amber-600 hover:bg-amber-500 font-sans text-xs font-bold uppercase py-2.5 tracking-wider text-white transition-all duration-150 shadow-md cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {unpackStatus === 'running' ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    DECOMPRESSING & EXTRACTION RUNNING...
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current text-white" />
                    DEPLOY UNPACK OPERATION (magiskboot unpack)
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Repack Section */}
          <div className="border border-slate-800 bg-slate-955 rounded-lg p-5 flex flex-col space-y-4">
            <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
              <div className="rounded bg-emerald-500/10 p-1 text-emerald-500">
                <Wrench className="h-4 w-4" />
              </div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-slate-100">Repack / Create Partition</h3>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Select Unpacked Boot Folder:</label>
              <select 
                value={selectedUnpackedWorkspace} 
                onChange={(e) => setSelectedUnpackedWorkspace(e.target.value)}
                className="w-full rounded border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white focus:outline-hidden focus:border-amber-500"
              >
                <option value="">-- Choose active directory --</option>
                {activeUnpackedWorkspaces.map(ws => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2">
              <button
                onClick={handleExecuteRepack}
                disabled={repackStatus === 'running'}
                className="w-full rounded bg-emerald-600 hover:bg-emerald-500 font-sans text-xs font-bold uppercase py-2.5 tracking-wider text-white transition-all duration-150 shadow-md cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {repackStatus === 'running' ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    PACKING COMPILING BOOT FILES...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    EXECUTE REPACK OPERATION (magiskboot repack)
                  </>
                )}
              </button>
            </div>
          </div>

        </div>

        {/* 3. Kernel Information Viewer Dashboard */}
        {kernelInfo && (
          <div className="border border-amber-500/20 bg-slate-950/40 rounded-lg p-5 space-y-4 animate-in slide-in-from-bottom duration-300">
            <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
              <div className="rounded bg-amber-500/15 p-1 text-amber-500 text-xs">
                <Cpu className="h-4 w-4 text-amber-400" />
              </div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-widest text-white">Kernel Configuration & Specs Viewer</h3>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-850 p-3 rounded">
                <span className="block text-[8px] uppercase tracking-wider font-bold text-slate-500">OS Build Version</span>
                <span className="block text-sm font-black text-amber-400">{kernelInfo.osVersion}</span>
              </div>
              <div className="bg-slate-900 border border-slate-850 p-3 rounded">
                <span className="block text-[8px] uppercase tracking-wider font-bold text-slate-500">Security Patch Level</span>
                <span className="block text-sm font-black text-white">{kernelInfo.osPatchLevel}</span>
              </div>
              <div className="bg-slate-900 border border-slate-850 p-3 rounded">
                <span className="block text-[8px] uppercase tracking-wider font-bold text-slate-500">Page size configuration</span>
                <span className="block text-sm font-mono text-white">{kernelInfo.pageSize} bytes</span>
              </div>
              <div className="bg-slate-900 border border-slate-850 p-3 rounded">
                <span className="block text-[8px] uppercase tracking-wider font-bold text-slate-500">Header version</span>
                <span className="block text-sm font-mono text-white">v{kernelInfo.headerVer}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
              <div className="bg-slate-900/60 p-2.5 rounded border border-slate-850/60 flex justify-between">
                <span className="text-slate-500 uppercase text-[9px]">Kernel File size:</span>
                <span className="text-slate-200 font-semibold">{kernelInfo.kernelSize}</span>
              </div>
              <div className="bg-slate-900/60 p-2.5 rounded border border-slate-850/60 flex justify-between">
                <span className="text-slate-500 uppercase text-[9px]">ramdisk size:</span>
                <span className="text-slate-200 font-semibold">{kernelInfo.ramdiskSize}</span>
              </div>
              <div className="bg-slate-900/60 p-2.5 rounded border border-slate-850/60 flex justify-between">
                <span className="text-slate-500 uppercase text-[9px]">Kernel compression:</span>
                <span className="text-amber-500 font-bold uppercase">{kernelInfo.kernelFmt}</span>
              </div>
              <div className="bg-slate-900/60 p-2.5 rounded border border-slate-850/60 flex justify-between">
                <span className="text-slate-500 uppercase text-[9px]">ramdisk compression:</span>
                <span className="text-amber-500 font-bold uppercase">{kernelInfo.ramdiskFmt}</span>
              </div>
            </div>

            <div className="bg-slate-950 p-3 rounded border border-slate-850">
              <span className="block text-[9px] uppercase font-bold tracking-wider text-slate-500 pb-1.5 font-mono">Kernel cmdline args:</span>
              <p className="font-mono text-[11px] text-emerald-400 bg-slate-900 border border-slate-850 p-2.5 rounded leading-relaxed select-text select-all whitespace-normal break-all">
                {kernelInfo.cmdline}
              </p>
            </div>
          </div>
        )}

        {/* 4. CONFIG FILES / RAMDISK INSPECTOR */}
        {selectedWorkspaceConfigs && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-200">
            
            {/* Ramdisk configuration files direct-access */}
            <div className="col-span-2 border border-slate-800 bg-slate-955 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
                <div className="rounded bg-violet-500/10 p-1 text-violet-400 text-xs">
                  <Compass className="h-4 w-4" />
                </div>
                <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-slate-100">Ramdisk Config Browser</h3>
              </div>
              <p className="text-xs text-slate-400">
                The ramdisk structure has been unpacked dynamically on local storage. Tap any item below to open directly in the **Monaco Editor** tab in the main kitchen header:
              </p>

              <div className="space-y-3">
                {selectedWorkspaceConfigs.hasDefaultProp ? (
                  <div className="flex items-center justify-between bg-slate-900/60 border border-slate-800 rounded p-2.5 font-mono text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <FileCode className="h-4 w-4 text-blue-400" />
                      <span>default.prop</span>
                    </div>
                    <button 
                      onClick={() => openFileInEditor(selectedWorkspaceConfigs.ramdiskDefaultProp)}
                      className="rounded bg-sky-600/10 hover:bg-sky-600/20 text-[10px] text-sky-400 font-black border border-sky-500/20 px-2.5 py-1 cursor-pointer transition-all flex items-center gap-1 uppercase"
                    >
                      <Eye className="h-3 w-3" /> Edit in Monaco
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-yellow-500 italic bg-yellow-500/5 px-2.5 py-1 rounded">No default.prop detected inside the ramdisk file trees.</div>
                )}

                {selectedWorkspaceConfigs.hasInitRc ? (
                  <div className="flex items-center justify-between bg-slate-900/60 border border-slate-800 rounded p-2.5 font-mono text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <FileCode className="h-4 w-4 text-violet-400" />
                      <span>init.rc</span>
                    </div>
                    <button 
                      onClick={() => openFileInEditor(selectedWorkspaceConfigs.ramdiskInitRc)}
                      className="rounded bg-sky-600/10 hover:bg-sky-600/20 text-[10px] text-sky-400 font-black border border-sky-500/20 px-2.5 py-1 cursor-pointer transition-all flex items-center gap-1 uppercase"
                    >
                      <Eye className="h-3 w-3" /> Edit in Monaco
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-yellow-500 italic bg-yellow-500/5 px-2.5 py-1 rounded">No init.rc detected inside the ramdisk file trees.</div>
                )}

                {selectedWorkspaceConfigs.fstaFiles.length > 0 ? (
                  selectedWorkspaceConfigs.fstaFiles.map(fsFile => (
                    <div key={fsFile.id} className="flex items-center justify-between bg-slate-900/60 border border-slate-800 rounded p-2.5 font-mono text-xs">
                      <div className="flex items-center gap-2 text-slate-300">
                        <FileCode className="h-4 w-4 text-emerald-400" />
                        <span>{fsFile.name} (Storage Fstab Table)</span>
                      </div>
                      <button 
                        onClick={() => openFileInEditor(fsFile.id)}
                        className="rounded bg-sky-600/10 hover:bg-sky-600/20 text-[10px] text-sky-400 font-black border border-sky-500/20 px-2.5 py-1 cursor-pointer transition-all flex items-center gap-1 uppercase"
                      >
                        <Eye className="h-3 w-3" /> Edit in Monaco
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-yellow-500 italic bg-yellow-500/5 p-2 px-3 rounded">No platform fstab partitions mounts map detected.</div>
                )}
              </div>
            </div>

            {/* Directory explorer of extracted folder */}
            <div className="col-span-1 border border-slate-800 bg-slate-955 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
                <Database className="h-4 w-4 text-amber-500" />
                <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-slate-100">Filesystem Explorer Map</h3>
              </div>
              <p className="text-[11px] text-slate-500">
                Double-clicking these directories inside the Left Sidebar tree instantly scrolls down and reveals files.
              </p>

              <div className="space-y-2 text-xs font-mono">
                {Object.keys(tree)
                  .filter(key => key.startsWith(selectedUnpackedWorkspace) && key.split('/').length <= selectedUnpackedWorkspace.split('/').length + 2)
                  .map(key => {
                    const isFolder = tree[key].type === 'folder';
                    const name = tree[key].name;
                    return (
                      <div 
                        key={key} 
                        onClick={() => {
                          onSelectNodeInExplorer(key);
                        }}
                        className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-800/80 cursor-pointer transition-all border border-slate-900 hover:border-slate-800"
                      >
                        <span className={isFolder ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                          {isFolder ? '📁' : '📄'}
                        </span>
                        <span className={isFolder ? 'text-slate-200 font-semibold' : 'text-slate-300'}>{name}</span>
                      </div>
                    );
                  })}
              </div>
            </div>

          </div>
        )}

        {/* 5. Terminal Logs Screen */}
        <div className="border border-slate-800 bg-slate-950 rounded-lg flex flex-col h-72">
          <div className="flex h-9 bg-slate-925 border-b border-slate-800/80 px-4 items-center justify-between shrink-0 font-mono text-[9px] uppercase tracking-wide text-slate-400 select-none">
            <div className="flex items-center gap-1.5 font-bold">
              <Terminal className="h-3.5 w-3.5 text-amber-500" />
              <span>MagiskBoot Terminal stdout logs</span>
            </div>
            <button 
              onClick={() => setLogs([])}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white cursor-pointer active:scale-95 transition-all text-[8px] font-bold border border-slate-700/50"
            >
              Clear Buffer
            </button>
          </div>
          
          <div className="flex-1 overflow-auto bg-black p-4 font-mono text-[11px] text-slate-300 leading-relaxed scroll-smooth flex flex-col space-y-1 select-text">
            {logs.length === 0 ? (
              <span className="text-slate-600 animate-pulse italic">★ Trigger decompress decompile or repack output to register stream dumps in real-time...</span>
            ) : (
              logs.map((log, i) => {
                let color = 'text-slate-300';
                if (log.includes('Failed') || log.includes('error') || log.includes('Error')) color = 'text-red-400 font-bold';
                if (log.includes('✔') || log.includes('Successful') || log.includes('complete')) color = 'text-emerald-400 font-semibold';
                if (log.includes('★') || log.includes('Injecting') || log.includes('Repacking')) color = 'text-amber-400';
                
                return (
                  <div key={i} className={`whitespace-pre-wrap break-all ${color}`}>
                    {log}
                  </div>
                );
              })
            )}
            <div ref={logEndRef} />
          </div>
        </div>

      </div>
    </div>
  );
};
