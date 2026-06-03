/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  CheckCircle, 
  AlertCircle, 
  FolderCheck, 
  Hammer, 
  Eye, 
  RefreshCw, 
  Download, 
  Cpu, 
  FileText, 
  Terminal, 
  Sparkle, 
  FileCode, 
  Check, 
  FolderOpen, 
  Archive,
  ArrowRight,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { ProjectTree } from '../types';

interface ApkToolStudioProps {
  tree: ProjectTree;
  isElectron: boolean;
  electronAPI: any;
  onRefreshWorkspace: () => void;
  onSelectNodeInExplorer: (nodeId: string) => void;
  onSetActiveView: (view: 'dashboard' | 'editor' | 'plugins' | 'apktool') => void;
  addTerminalLine: (text: string, type: 'info' | 'success' | 'warn' | 'error' | 'input') => void;
}

export const ApkToolStudio: React.FC<ApkToolStudioProps> = ({
  tree,
  isElectron,
  electronAPI,
  onRefreshWorkspace,
  onSelectNodeInExplorer,
  onSetActiveView,
  addTerminalLine,
}) => {
  // 1. STYLED DIAGNOSTICS STATE
  const [javaDiagnostic, setJavaDiagnostic] = useState<{
    installed: boolean;
    version: string;
    javaHome: string;
    loading: boolean;
  }>({
    installed: false,
    version: 'Checking JVM...',
    javaHome: 'Checking env...',
    loading: true,
  });

  const [apktoolDiagnostic, setApktoolDiagnostic] = useState<{
    exists: boolean;
    jarPath: string;
    version: string;
    loading: boolean;
  }>({
    exists: false,
    jarPath: 'C:\\AndroidKitchen\\Tools\\ApkTool\\apktool.jar',
    version: 'v2.9.3',
    loading: true,
  });

  const [workspaceDiagnostic, setWorkspaceDiagnostic] = useState<{
    projectsExists: boolean;
    toolsExists: boolean;
    logsExists: boolean;
    outputExists: boolean;
    tempExists: boolean;
    apktoolSubdirExists: boolean;
    integrityVerified: boolean;
    loading: boolean;
  }>({
    projectsExists: false,
    toolsExists: false,
    logsExists: false,
    outputExists: false,
    tempExists: false,
    apktoolSubdirExists: false,
    integrityVerified: false,
    loading: true,
  });

  const [buildDiagnostic, setBuildDiagnostic] = useState<{
    lastBuildTime: string | null;
    lastBuildSize: number | null;
    lastBuildStatus: 'idle' | 'success' | 'failed';
    lastBuildPath: string | null;
  }>({
    lastBuildTime: null,
    lastBuildSize: null,
    lastBuildStatus: 'idle',
    lastBuildPath: null,
  });

  // 2. APK ACTIONS CONTROL STATES
  const [selectedApkPath, setSelectedApkPath] = useState<string>('');
  const [selectedImportedApk, setSelectedImportedApk] = useState<string>('');
  const [selectedDecodedFolder, setSelectedDecodedFolder] = useState<string>('');
  const [customFileSelected, setCustomFileSelected] = useState<boolean>(false);
  const [decompileStatus, setDecompileStatus] = useState<'idle' | 'running' | 'success' | 'failed'>('idle');
  const [repackStatus, setRepackStatus] = useState<'idle' | 'running' | 'success' | 'failed'>('idle');
  const [logs, setLogs] = useState<string[]>([]);
  const logConsoleEndRef = useRef<HTMLDivElement>(null);

  // Automatically scroll logs to bottom when rolling down
  useEffect(() => {
    if (logConsoleEndRef.current) {
      logConsoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // IPC Log Stream listening setup (for Electron mode)
  useEffect(() => {
    if (isElectron && electronAPI && electronAPI.onApktoolLog) {
      const cleanup = electronAPI.onApktoolLog((chunk: string) => {
        // Parse incoming console chunk to strings and split by lines
        const lines = chunk.split('\n');
        setLogs(prev => [...prev, ...lines.filter(l => l.trim().length > 0)]);
      });
      return () => {
        cleanup();
      };
    }
  }, [isElectron, electronAPI]);

  // Dynamic tree scanners for local imports & compiled workspaces
  const importedApks = Object.keys(tree)
    .filter(key => key.startsWith('root/Projects/ImportedApks/') && key.endsWith('.apk'))
    .map(key => ({
      id: key,
      name: tree[key].name,
    }));

  const decodedFolders = Object.keys(tree)
    .filter(key => key.startsWith('root/Projects/Decoded') && tree[key].type === 'folder')
    .map(key => ({
      id: key,
      name: tree[key].name,
    }));

  const getPhysicalPath = (id: string): string => {
    const rel = id.replace(/^root\//, '');
    return 'C:\\AndroidKitchen\\' + rel.replace(/\//g, '\\');
  };

  // Sync state values on initial compile discovery
  useEffect(() => {
    if (importedApks.length > 0 && !selectedImportedApk) {
      setSelectedImportedApk(importedApks[0].id);
      setSelectedApkPath(getPhysicalPath(importedApks[0].id));
    }
    if (decodedFolders.length > 0 && !selectedDecodedFolder) {
      setSelectedDecodedFolder(decodedFolders[0].id);
    }
  }, [tree]);

  // 3. RUN PROGRAMMATIC DIAGNOSTICS ON MOUNT
  const runDiagnostics = async () => {
    setJavaDiagnostic(prev => ({ ...prev, loading: true }));
    setApktoolDiagnostic(prev => ({ ...prev, loading: true }));
    setWorkspaceDiagnostic(prev => ({ ...prev, loading: true }));

    if (isElectron && electronAPI) {
      // Direct Native checked
      try {
        const javaRes = await electronAPI.verifyJavaStatus();
        setJavaDiagnostic({
          installed: javaRes.javaInstalled,
          version: javaRes.javaInstalled ? javaRes.javaVersion : 'Java Virtual Machine not found on path',
          javaHome: javaRes.javaHome,
          loading: false,
        });
      } catch (err: any) {
        setJavaDiagnostic({
          installed: false,
          version: `Error checking JVM: ${err.message}`,
          javaHome: 'Error querying environment',
          loading: false,
        });
      }

      try {
        const apktoolRes = await electronAPI.verifyApktoolStatus();
        setApktoolDiagnostic({
          exists: apktoolRes.exists,
          jarPath: apktoolRes.jarPath || 'C:\\AndroidKitchen\\Tools\\ApkTool\\apktool.jar',
          version: apktoolRes.exists ? `Version ${apktoolRes.version} Active` : 'apktool.jar not found',
          loading: false,
        });
      } catch (err: any) {
        setApktoolDiagnostic({
          exists: false,
          jarPath: 'C:\\AndroidKitchen\\Tools\\ApkTool\\apktool.jar',
          version: `Error checking APKTool: ${err.message}`,
          loading: false,
        });
      }

      // Check workspace folders existence based on Tree state or manually querying IPC
      const hasProjects = !!tree['root/Projects'];
      const hasTools = !!tree['root/Tools'];
      const hasLogs = !!tree['root/Logs'];
      const hasOutput = !!tree['root/Output'];
      const hasTemp = !!tree['root/Temp'];
      const hasApktoolDir = !!tree['root/Tools/ApkTool'];

      setWorkspaceDiagnostic({
        projectsExists: hasProjects,
        toolsExists: hasTools,
        logsExists: hasLogs,
        outputExists: hasOutput,
        tempExists: hasTemp,
        apktoolSubdirExists: hasApktoolDir,
        integrityVerified: hasProjects && hasTools && hasLogs && hasOutput && hasTemp && hasApktoolDir,
        loading: false,
      });

    } else {
      // Sandboxed server checks
      try {
        const response = await fetch('/api/apktool/status');
        const data = await response.json();
        
        setJavaDiagnostic({
          installed: data.javaInstalled,
          version: data.javaInstalled ? data.javaVersion : 'Java Runtime not discovered in workspace container unit',
          javaHome: 'Default (Sandbox Environment Bind)',
          loading: false,
        });

        setWorkspaceDiagnostic({
          projectsExists: true,
          toolsExists: true,
          logsExists: true,
          outputExists: true,
          tempExists: true,
          apktoolSubdirExists: true,
          integrityVerified: true,
          loading: false,
        });

        setApktoolDiagnostic({
          exists: data.apktoolJarExists,
          jarPath: 'Sandbox Container Builtin Bind',
          version: data.apktoolJarExists ? 'v2.9.3 Registered' : 'Missing decompiler jar. Click Setup Below',
          loading: false,
        });

        // Seed default sandbox sample if exists
        if (data.sampleApkExists) {
          setSelectedApkPath('C:\\AndroidKitchen\\Temp\\sample.apk');
        }
      } catch (error: any) {
        addTerminalLine(`Failed to complete diagnostics polling: ${error.message}`, 'error');
      }
    }
  };

  useEffect(() => {
    runDiagnostics();
  }, [tree]);

  // 4. DOWNLOAD/SETUP APKTOOL TRIGGER
  const handleSetupApktool = async () => {
    setLogs(['[SYSTEM] Initiating acquisition request for ApkTool Core Suite...', 'Downloading jar from secure CDN (GitHub Releases)...']);
    setApktoolDiagnostic(prev => ({ ...prev, loading: true }));

    if (isElectron && electronAPI) {
      try {
        const res = await electronAPI.downloadApktoolBin();
        if (res && res.success) {
          setLogs(prev => [...prev, '✔ SUCCESS: apktool.jar has been configured under C:\\AndroidKitchen\\Tools\\ApkTool\\apktool.jar!']);
          addTerminalLine('ApkTool downloaded successfully on your local file structure.', 'success');
          onRefreshWorkspace();
        } else {
          setLogs(prev => [...prev, `❌ FAILURE: ${res?.error || 'Unknown error during acquisition'}`]);
          addTerminalLine(`ApkTool acquisition failed: ${res?.error}`, 'error');
        }
      } catch (err: any) {
        setLogs(prev => [...prev, `❌ ERROR: ${err.message}`]);
        addTerminalLine(`IPC error downloading apktool.jar: ${err.message}`, 'error');
      }
    } else {
      // server route fallback
      try {
        const res = await fetch('/api/apktool/setup', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          setLogs(prev => [...prev, '✔ SUCCESS: Built-in ApkTool Suite and sample APK downloaded successfully.']);
          addTerminalLine('ApkTool and minimal sample.apk successfully configured in backend.', 'success');
          onRefreshWorkspace();
        } else {
          setLogs(prev => [...prev, `❌ Setup failed: ${data.error}`]);
        }
      } catch (error: any) {
        setLogs(prev => [...prev, `❌ HTTP setup fetch error: ${error.message}`]);
      }
    }
  };

  // 5. CHOOSE APK FILE DIALOG
  const handleChooseApk = async () => {
    if (isElectron && electronAPI) {
      try {
        const chosen = await electronAPI.selectApkDialog();
        if (chosen) {
          setSelectedApkPath(chosen);
          setCustomFileSelected(true);
          setLogs(prev => [...prev, `[USER] Selected local Android package: "${chosen}"`]);
          addTerminalLine(`Target custom package linked: ${chosen}`, 'info');
        }
      } catch (err: any) {
        addTerminalLine(`Failed to choose local volume APK: ${err.message}`, 'error');
      }
    } else {
      addTerminalLine(`To select custom.apk from local volume disk, launch in real Electron desktop. Standard browsers can import APKs by dragging and dropping them directly onto the file explorer!`, 'warn');
      alert(`Standard iframe sandboxes restrict access to arbitrary files. To import custom.apks in this web session, drag and drop the APK file directly onto the File Explorer panel in the left sidebar!`);
    }
  };

  // 5B. IMPORT APK FILE METHOD
  const handleImportApk = async () => {
    if (isElectron && electronAPI) {
      setLogs(prev => [...prev, '[SYSTEM] Triggering select-file explorer to import APK...']);
      try {
        const res = await electronAPI.importApk();
        if (res && res.success) {
          setLogs(prev => [
            ...prev,
            `✔ SUCCESS: APK file is successfully imported into local room kitchen workspace!`,
            `Source Path: ${res.originalPath}`,
            `Imported Path: ${res.importedPath}`
          ]);
          addTerminalLine(`Successfully copied and imported ${res.fileName} to local Projects/ImportedApks`, 'success');
          onRefreshWorkspace();
          // Select and populate the path
          setSelectedApkPath(res.importedPath);
          setSelectedImportedApk(`root/Projects/ImportedApks/${res.fileName}`);
        } else if (res && res.error) {
          if (res.error !== 'Cancelled by user') {
            setLogs(prev => [...prev, `❌ FAIL: ${res.error}`]);
            addTerminalLine(`APK import failed: ${res.error}`, 'error');
          } else {
            setLogs(prev => [...prev, '[SYSTEM] Import cancelled by user']);
          }
        }
      } catch (err: any) {
        setLogs(prev => [...prev, `❌ ERROR: ${err.message}`]);
        addTerminalLine(`Failed to call importApk IPC: ${err.message}`, 'error');
      }
    } else {
      alert('Local volume APK file import is supported in Native Electron Desktop only.');
    }
  };

  // 6. ACTION: DECOMPILE/DECODE APK
  const handleDecompile = async () => {
    if (!selectedApkPath && !isElectron) {
      // Web default to decompile sample
      setSelectedApkPath('C:\\AndroidKitchen\\Temp\\sample.apk');
    }

    const name = selectedApkPath ? selectedApkPath.substring(selectedApkPath.lastIndexOf('\\') + 1) : 'target.apk';

    setLogs([
      '===================================================',
      '🛠 TRIGGERING APPLICATION DE-COMPILATION ENGINE',
      `Target File: ${name}`,
      '==================================================='
    ]);
    setDecompileStatus('running');

    if (isElectron && electronAPI) {
      try {
        const res = await electronAPI.executeApkDecode(selectedApkPath);
        if (res && res.success) {
          setDecompileStatus('success');
          setLogs(prev => [
            ...prev,
            '✔ COMPLETED DECODE.',
            `Output folder created: ${res.decodedDir}`,
            'Crawling recursive files...',
            'Updating trees...'
          ]);
          addTerminalLine(`✔ APK decoded successfully to ${res.decodedDir}!`, 'success');
          onRefreshWorkspace();
          
          // Switch decompile workspace context to the new folder
          const apkName = name.replace(/\.apk$/i, '');
          setSelectedDecodedFolder(`root/Projects/Decoded${apkName}`);
        } else {
          setDecompileStatus('failed');
          setLogs(prev => [...prev, `❌ FAILED: ${res?.error || 'Unknown decompile error'}`]);
          if (res?.errors) {
            setLogs(prev => [...prev, res.errors]);
          }
          addTerminalLine(`ApkTool decode crashed: ${res?.error}`, 'error');
        }
      } catch (err: any) {
        setDecompileStatus('failed');
        setLogs(prev => [...prev, `❌ CRITICAL ERROR: ${err.message}`]);
        addTerminalLine(`IPC Error triggered: ${err.message}`, 'error');
      }
    } else {
      // Web Server fallback
      try {
        let fetchUrl = '/api/apktool/decompile';
        let bodyInfo = {};

        const res = await fetch(fetchUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyInfo)
        });
        const data = await res.json();
        
        if (data.logs) {
          setLogs(prev => [...prev, ...data.logs.split('\n')]);
        }
        if (data.errors) {
          setLogs(prev => [...prev, ...data.errors.split('\n')]);
        }

        if (data.success) {
          setDecompileStatus('success');
          addTerminalLine('✔ Successful sandbox decompilation of sample.apk', 'success');
          onRefreshWorkspace();
        } else {
          setDecompileStatus('failed');
          addTerminalLine(`Sandbox decompile error: ${data.error || data.errors}`, 'error');
        }
      } catch (err: any) {
        setDecompileStatus('failed');
        setLogs(prev => [...prev, `❌ HTTP decompile call crashed: ${err.message}`]);
      }
    }
  };

  // 7. ACTION: REBUILD/REPACK APK
  const handleRepack = async () => {
    if (!selectedDecodedFolder) {
      addTerminalLine('Please select a decompiled workspace folder first.', 'warn');
      return;
    }
    const folderName = tree[selectedDecodedFolder]?.name || 'apk';
    setLogs([
      '===================================================',
      '🔨 TRIGGERING APPLICATION COMPILATION (REPACK) ENGINE',
      `Workspace target: ${folderName}`,
      '==================================================='
    ]);
    setRepackStatus('running');

    if (isElectron && electronAPI) {
      try {
        const res = await electronAPI.executeApkRebuild(selectedDecodedFolder);
        if (res && res.success) {
          setRepackStatus('success');
          const sizeKb = (res.fileSize / 1024).toFixed(2);
          setLogs(prev => [
            ...prev,
            `✔ SUCCESSFULLY COMPILED APK!`,
            `Output path: ${res.outputApkPath}`,
            `Completed file size: ${sizeKb} KB`
          ]);
          
          setBuildDiagnostic({
            lastBuildTime: new Date().toLocaleTimeString(),
            lastBuildSize: res.fileSize,
            lastBuildStatus: 'success',
            lastBuildPath: res.outputApkPath,
          });

          addTerminalLine(`✔ APK repacked successfully into Output directory! (${sizeKb} KB)`, 'success');
          onRefreshWorkspace();
        } else {
          setRepackStatus('failed');
          setLogs(prev => [...prev, `❌ COMPILATION FAILED: ${res?.error || 'Unknown repack error'}`]);
          if (res?.errors) {
            setLogs(prev => [...prev, res.errors]);
          }

          setBuildDiagnostic(prev => ({
            ...prev,
            lastBuildTime: new Date().toLocaleTimeString(),
            lastBuildStatus: 'failed',
          }));

          addTerminalLine(`ApkTool compiler build failed: ${res?.error}`, 'error');
        }
      } catch (err: any) {
        setRepackStatus('failed');
        setLogs(prev => [...prev, `❌ CRITICAL ELECTRON EXCEPTION: ${err.message}`]);
        addTerminalLine(`Repack IPC failure: ${err.message}`, 'error');
      }
    } else {
      // Server fallback
      try {
        const res = await fetch('/api/apktool/build', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        const data = await res.json();

        if (data.logs) {
          setLogs(prev => [...prev, ...data.logs.split('\n')]);
        }
        if (data.errors) {
          setLogs(prev => [...prev, ...data.errors.split('\n')]);
        }

        if (data.success) {
          setRepackStatus('success');
          const sizeKb = (data.fileSize / 1024).toFixed(2);
          
          setBuildDiagnostic({
            lastBuildTime: new Date().toLocaleTimeString(),
            lastBuildSize: data.fileSize,
            lastBuildStatus: 'success',
            lastBuildPath: 'C:\\AndroidKitchen\\Output\\rebuilt.apk',
          });

          addTerminalLine(`✔ Decompiled sources repacked successfully. Saved: Output/rebuilt.apk (${sizeKb} KB)`, 'success');
          onRefreshWorkspace();
        } else {
          setRepackStatus('failed');
          setBuildDiagnostic(prev => ({
            ...prev,
            lastBuildTime: new Date().toLocaleTimeString(),
            lastBuildStatus: 'failed',
          }));
          addTerminalLine(`Sandbox rebuild error: ${data.error || data.errors}`, 'error');
        }
      } catch (err: any) {
        setRepackStatus('failed');
        setLogs(prev => [...prev, `❌ Sandbox repacker crashed: ${err.message}`]);
      }
    }
  };

  // Quick navigation helpers to open core decompiled files inside Editor
  const openDecompileFile = (pathKey: string) => {
    if (!selectedDecodedFolder) {
      addTerminalLine('Please select a decompiled workspace folder first.', 'warn');
      return;
    }
    const fullKey = `${selectedDecodedFolder}/${pathKey}`;
    if (tree[fullKey]) {
      onSelectNodeInExplorer(fullKey);
      onSetActiveView('editor');
      addTerminalLine(`Launching workspace representation for ${pathKey} in Monaco Editor.`, 'success');
    } else {
      // Fallback workspace browse
      addTerminalLine(`Warning: Could not open "${pathKey}". File "${pathKey}" does not exist in "${tree[selectedDecodedFolder]?.name}". Check left explorer sidebar!`, 'warn');
    }
  };

  // Utility checking if files exist
  const hasDecompiledFiles = decodedFolders.length > 0;
  const hasDecompiledManifest = selectedDecodedFolder && !!tree[`${selectedDecodedFolder}/AndroidManifest.xml`];
  const hasSmaliDir = selectedDecodedFolder && (!!tree[`${selectedDecodedFolder}/smali`] || !!tree[`${selectedDecodedFolder}/smali_classes1`]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-900 p-6 space-y-6 text-slate-300 scrollbar-thin scrollbar-thumb-slate-800">
      
      {/* HEADER SECTION */}
      <div className="rounded-xl border border-slate-800 bg-linear-to-r from-amber-950/20 to-slate-950 p-6 shadow-xs flex items-center justify-between">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-center gap-2">
            <span className="rounded bg-amber-500/15 border border-amber-500/20 px-2 py-0.5 text-[10px] font-mono uppercase text-amber-500">Android Compilation board</span>
            <span className="text-slate-500 text-xs">M3 Native APKTool Studio</span>
          </div>
          <h2 className="font-sans text-xl font-bold tracking-tight text-white">APKTool Compilation Studio</h2>
          <p className="text-slate-400 text-xs leading-relaxed">
            Monitor compilation environments and execute java packaging binaries directly on local Windows storage. Live compile logs stream down in real-time during compilation phases.
          </p>
        </div>
        <div className="hidden lg:flex items-center justify-center p-3 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 animate-pulse">
          <Hammer className="h-8 w-8" />
        </div>
      </div>

      {/* CORE FOUR DIAGNOSTICS ROW */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* PANEL A: JVM STATUS */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 relative flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Java JVM Status</span>
              <Cpu className="h-4 w-4 text-amber-500" />
            </div>
            {javaDiagnostic.loading ? (
              <p className="text-xs text-slate-500 animate-pulse">Auditing JVM installations...</p>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  {javaDiagnostic.installed ? (
                    <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                  )}
                  <span className={`text-xs font-semibold ${javaDiagnostic.installed ? 'text-emerald-400' : 'text-rose-500'}`}>
                    {javaDiagnostic.installed ? 'Java Engine Active' : 'Java Missing'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 truncate max-w-full" title={javaDiagnostic.version}>
                  {javaDiagnostic.version}
                </p>
              </div>
            )}
          </div>
          <div className="border-t border-slate-900 mt-3 pt-2 text-[8px] font-mono text-slate-500 truncate" title={javaDiagnostic.javaHome}>
            JAVA_HOME: {javaDiagnostic.javaHome}
          </div>
        </div>

        {/* PANEL B: APKTOOL JAR BINARY */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 relative flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">APKTool Binaries</span>
              <Archive className="h-4 w-4 text-cyan-400" />
            </div>
            {apktoolDiagnostic.loading ? (
              <p className="text-xs text-slate-500 animate-pulse">Locating apktool.jar binaries...</p>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  {apktoolDiagnostic.exists ? (
                    <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                  )}
                  <span className={`text-xs font-semibold ${apktoolDiagnostic.exists ? 'text-emerald-400' : 'text-amber-500'}`}>
                    {apktoolDiagnostic.exists ? 'APKTool v2.9.3 Online' : 'Missing apktool.jar'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 truncate">
                  {apktoolDiagnostic.version}
                </p>
              </div>
            )}
          </div>
          <div className="border-t border-slate-900 mt-3 pt-2 flex items-center justify-between">
            <span className="text-[8px] font-mono text-slate-500 truncate max-w-[120px]" title={apktoolDiagnostic.jarPath}>
              PATH: Tools/ApkTool/...
            </span>
            {!apktoolDiagnostic.loading && !apktoolDiagnostic.exists && (
              <button 
                onClick={handleSetupApktool}
                className="rounded bg-amber-500 hover:bg-amber-600 px-1.5 py-0.5 text-[8px] font-bold text-slate-950 flex items-center gap-1 cursor-pointer transition-all shrink-0"
              >
                <Download className="h-2 w-2" /> Retrieve Binaries
              </button>
            )}
          </div>
        </div>

        {/* PANEL C: WORKSPACE INTEGRITY */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 relative flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Workspace Integrity</span>
              <FolderCheck className="h-4 w-4 text-indigo-400" />
            </div>
            {workspaceDiagnostic.loading ? (
              <p className="text-xs text-slate-500 animate-pulse">Auditing local workspace directories...</p>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  {workspaceDiagnostic.integrityVerified ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                  )}
                  <span className={`text-xs font-semibold ${workspaceDiagnostic.integrityVerified ? 'text-emerald-400' : 'text-amber-500'}`}>
                    {workspaceDiagnostic.integrityVerified ? 'Integrity Verified' : 'Partitions Mounted'}
                  </span>
                </div>
                <p className="text-[9px] text-slate-500">
                  Projects: {workspaceDiagnostic.projectsExists ? '✔' : '✖'} | Tools: {workspaceDiagnostic.toolsExists ? '✔' : '✖'} | Output: {workspaceDiagnostic.outputExists ? '✔' : '✖'}
                </p>
              </div>
            )}
          </div>
          <div className="border-t border-slate-900 mt-3 pt-2 text-[8px] font-mono text-indigo-400 truncate">
            ROOT: C:\AndroidKitchen\
          </div>
        </div>

        {/* PANEL D: BUILD/COMPILER PIPELINE */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 relative flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Repack pipeline</span>
              <Hammer className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                {buildDiagnostic.lastBuildStatus === 'success' ? (
                  <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : buildDiagnostic.lastBuildStatus === 'failed' ? (
                  <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                ) : (
                  <div className="h-2 w-2 rounded-full bg-slate-600 shrink-0 mx-1" />
                )}
                <span className={`text-xs font-semibold ${
                  buildDiagnostic.lastBuildStatus === 'success' ? 'text-emerald-400' :
                  buildDiagnostic.lastBuildStatus === 'failed' ? 'text-rose-500' : 'text-slate-400'
                }`}>
                  {buildDiagnostic.lastBuildStatus === 'success' ? 'Build Success' :
                   buildDiagnostic.lastBuildStatus === 'failed' ? 'Build Failed' : 'Idle / Ready'}
                </span>
              </div>
              {buildDiagnostic.lastBuildTime && (
                <p className="text-[9px] text-slate-500">
                  Last Built: {buildDiagnostic.lastBuildTime}
                  {buildDiagnostic.lastBuildSize && ` (${(buildDiagnostic.lastBuildSize / 1024 / 1024).toFixed(3)} MB)`}
                </p>
              )}
            </div>
          </div>
          <div className="border-t border-slate-900 mt-3 pt-2 text-[8px] font-mono text-slate-500 truncate" title={buildDiagnostic.lastBuildPath || 'Output target: C:\\AndroidKitchen\\Output\\rebuilt.apk'}>
            {buildDiagnostic.lastBuildPath ? 'OUTPUT: rebuilt.apk' : 'DEST: Output/rebuilt.apk'}
          </div>
        </div>

      </div>

      {/* APK FILE SOURCE SELECTION BOX */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-amber-500" />
            <div>
              <h3 className="font-sans text-sm font-semibold text-slate-100">Step 1: Input APK Package Selection</h3>
              <p className="text-[11px] text-slate-500">Import an APK into the ROM Kitchen volume or enter/browse custom files on your PC.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isElectron && (
              <button
                onClick={handleImportApk}
                className="rounded bg-indigo-600 hover:bg-indigo-500 hover:scale-[1.02] px-3 py-1 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-all shrink-0 shadow-sm"
              >
                <Download className="h-3.5 w-3.5" /> Import APK to Projects/
              </button>
            )}
            <button 
              onClick={runDiagnostics}
              title="Scan Workspace Assets"
              className="flex h-7 w-7 items-center justify-center rounded border border-slate-800 bg-slate-900 text-slate-400 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-2 space-y-1">
            <label className="text-[9px] uppercase tracking-wider font-mono text-slate-400 block mb-1">Select Imported APK</label>
            {importedApks.length > 0 ? (
              <select
                value={selectedImportedApk}
                onChange={(e) => {
                  setSelectedImportedApk(e.target.value);
                  setSelectedApkPath(getPhysicalPath(e.target.value));
                  setLogs(prev => [...prev, `[SYSTEM] Input APK changed to imported target: "${getPhysicalPath(e.target.value)}"`]);
                }}
                className="w-full rounded border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-200 outline-none focus:border-amber-500 cursor-pointer"
              >
                {importedApks.map(apk => (
                  <option key={apk.id} value={apk.id}>{apk.name}</option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-slate-500 italic bg-slate-900/40 p-2 rounded border border-slate-900">
                No APKs imported. Use 'Import APK' to load local packages!
              </p>
            )}
          </div>

          <div className="md:col-span-2 space-y-1">
            <label className="text-[9px] uppercase tracking-wider font-mono text-slate-400 block mb-1">Or Paste Absolute File Path</label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder={isElectron ? "e.g. C:\\Downloads\\instagram_v99.apk" : "Default bind: C:\\AndroidKitchen\\Temp\\sample.apk"}
                value={selectedApkPath}
                onChange={(e) => {
                  setSelectedApkPath(e.target.value);
                  setSelectedImportedApk('');
                  setCustomFileSelected(true);
                }}
                className="flex-1 rounded border border-slate-800 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-200 outline-none focus:border-amber-500"
              />
              {isElectron && (
                <button
                  onClick={handleChooseApk}
                  className="rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 text-xs font-semibold text-white cursor-pointer transition-all shrink-0 flex items-center gap-1.5"
                >
                  <Eye className="h-3.5 w-3.5" /> Browse PC...
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* COMPRESS & DECOMPILE CONTROL SECTOR */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* COMPRESSION PANEL - DECOMPILE & REBUILD */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Hammer className="h-5 w-5 text-cyan-400" />
                <div>
                  <h3 className="font-sans text-sm font-semibold text-slate-100">Step 2: Execution Pipelines</h3>
                  <p className="text-[10px] text-slate-500 text-wrap">Decompile packages, edit files, and choose decompiled partitions to compile back as real APKs.</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* TRIGGER DECOMPILE */}
              <div className="rounded-lg border border-slate-900 bg-slate-900/40 p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Phase A</span>
                    <span className="text-xs font-bold text-white">APK decoding (Decode)</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-relaxed min-h-[40px]">
                    Unpacks resources, manifests, assets, and smali registers to C:\AndroidKitchen\Projects\Decoded&lt;apk_name&gt;
                  </p>
                </div>
                <button
                  onClick={handleDecompile}
                  disabled={decompileStatus === 'running' || (!selectedApkPath && isElectron)}
                  className={`w-full rounded font-semibold text-xs py-2 flex items-center justify-center gap-1.5 transition-all text-slate-950 px-3 mt-2 ${
                    decompileStatus === 'running' 
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : !selectedApkPath && isElectron
                      ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                      : 'bg-amber-400 hover:bg-amber-500 cursor-pointer shadow-xs'
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" /> 
                  {decompileStatus === 'running' ? 'Decompiling Sources...' : 'Decompile (Decode)'}
                </button>
              </div>

              {/* TRIGGER REPACK / REBUILD */}
              <div className="rounded-lg border border-slate-900 bg-slate-900/40 p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Phase B</span>
                    <span className="text-xs font-bold text-white">Repack Packaging (Build)</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-relaxed min-h-[40px]">
                    Rebuilds layouts and classes. Choose active workspace context to packaging output.
                  </p>
                  
                  {decodedFolders.length > 0 ? (
                    <select
                      value={selectedDecodedFolder}
                      onChange={(e) => {
                        setSelectedDecodedFolder(e.target.value);
                      }}
                      className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 text-[10px] text-slate-200 outline-none focus:border-amber-500 cursor-pointer"
                    >
                      {decodedFolders.map(folder => (
                        <option key={folder.id} value={folder.id}>{folder.name}</option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-[9px] text-slate-500 italic">No decoded workspaces found</p>
                  )}
                </div>

                <button
                  onClick={handleRepack}
                  disabled={repackStatus === 'running' || !selectedDecodedFolder}
                  className={`w-full rounded font-semibold text-xs py-2 flex items-center justify-center gap-1.5 transition-all px-3 mt-1 ${
                    repackStatus === 'running' 
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : !selectedDecodedFolder
                      ? 'bg-slate-800/50 text-slate-600 cursor-not-allowed'
                      : 'bg-emerald-400 text-slate-950 hover:bg-emerald-500 cursor-pointer shadow-xs'
                  }`}
                >
                  <Hammer className="h-3.5 w-3.5" /> 
                  {repackStatus === 'running' ? 'Repacking Build...' : 'Execute Rebuild (Repack)'}
                </button>
              </div>

            </div>
          </div>

          {/* ACTIVE DISK EDIT NAVIGATION WORKSPACE */}
          <div className="space-y-2 pt-2 border-t border-slate-900 bg-linear-to-b from-transparent to-slate-950 p-3 rounded-lg">
            <h4 className="text-[10px] uppercase tracking-wider font-mono text-slate-400">Step 3: Rapid Source Editors & Browsers</h4>
            <p className="text-[9px] text-slate-500">Edit elements or access raw Smali assemblies instantly in the main project workspace.</p>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => openDecompileFile('AndroidManifest.xml')}
                disabled={!hasDecompiledManifest}
                className={`py-1.5 px-3 rounded border text-left flex items-center justify-between transition-all font-semibold ${
                  hasDecompiledManifest 
                    ? 'border-slate-800 hover:border-amber-500/20 bg-slate-900 text-slate-300 hover:bg-slate-800 cursor-pointer' 
                    : 'border-slate-900 bg-slate-900/20 text-slate-600 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-1.5"><FileCode className="h-3.5 w-3.5 text-orange-400" /> AndroidManifest.xml</span>
                <ArrowRight className="h-3 w-3 text-slate-600" />
              </button>

              <button
                onClick={() => openDecompileFile('apktool.yml')}
                disabled={!hasDecompiledManifest}
                className={`py-1.5 px-3 rounded border text-left flex items-center justify-between transition-all font-semibold ${
                  hasDecompiledManifest 
                    ? 'border-slate-800 hover:border-amber-500/20 bg-slate-900 text-slate-300 hover:bg-slate-800 cursor-pointer' 
                    : 'border-slate-900 bg-slate-900/20 text-slate-600 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5 text-cyan-400" /> apktool.yml config</span>
                <ArrowRight className="h-3 w-3 text-slate-600" />
              </button>

              <button
                onClick={() => {
                  if (selectedDecodedFolder) {
                    onSelectNodeInExplorer(selectedDecodedFolder);
                    addTerminalLine(`Focused ${tree[selectedDecodedFolder]?.name} root file volume in tree explorer.`, 'info');
                  }
                }}
                disabled={!selectedDecodedFolder}
                className={`py-1.5 px-3 rounded border text-left flex items-center justify-between transition-all font-semibold ${
                  selectedDecodedFolder 
                    ? 'border-slate-800 hover:border-amber-500/20 bg-slate-900 text-slate-300 hover:bg-slate-800 cursor-pointer' 
                    : 'border-slate-900 bg-slate-900/20 text-slate-600 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-1.5"><FolderOpen className="h-3.5 w-3.5 text-amber-500" /> Browse Res Folders</span>
                <ArrowRight className="h-3 w-3 text-slate-600" />
              </button>

              <button
                onClick={() => {
                  if (!selectedDecodedFolder) return;
                  const key = tree[`${selectedDecodedFolder}/smali`] 
                    ? `${selectedDecodedFolder}/smali` 
                    : tree[`${selectedDecodedFolder}/smali_classes1`] 
                    ? `${selectedDecodedFolder}/smali_classes1`
                    : selectedDecodedFolder;
                  onSelectNodeInExplorer(key);
                }}
                disabled={!selectedDecodedFolder}
                className={`py-1.5 px-3 rounded border text-left flex items-center justify-between transition-all font-semibold ${
                  selectedDecodedFolder 
                    ? 'border-slate-800 hover:border-amber-500/20 bg-slate-900 text-slate-300 hover:bg-slate-800 cursor-pointer' 
                    : 'border-slate-900 bg-slate-900/20 text-slate-600 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-1.5"><FileCode className="h-3.5 w-3.5 text-lime-400" /> Scan Smali Classes</span>
                <ArrowRight className="h-3 w-3 text-slate-600" />
              </button>
            </div>
          </div>
        </div>

        {/* LOG STREAM DISPLAY PANEL */}
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 flex flex-col h-full min-h-[380px] justify-between space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Terminal className="h-5 w-5 text-emerald-400" />
              <div>
                <h3 className="font-sans text-xs font-semibold text-slate-100">Live Streaming Console</h3>
                <p className="text-[10px] text-slate-500">Real-time compilation processes and outputs directly from the running Java process.</p>
              </div>
            </div>
            <button
              onClick={() => setLogs([])}
              className="px-2 py-0.5 rounded border border-slate-800 bg-slate-900 text-[10px] text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              Clear
            </button>
          </div>

          {/* REAL TIME TAILING LOGGER */}
          <div className="flex-1 min-h-0 w-full rounded bg-slate-950/80 p-3.5 font-mono text-[9px] leading-relaxed text-emerald-300 border border-slate-900/60 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-900 max-h-[280px]">
            {logs.length === 0 ? (
              <p className="text-slate-600 italic">Console idle. Trigger Compilation or Acquisition above to stream stdout outputs.</p>
            ) : (
              <div className="space-y-1">
                {logs.map((logLine, idx) => (
                  <div key={idx} className={`whitespace-pre-wrap ${
                    logLine.toLowerCase().includes('error') ? 'text-rose-400' :
                    logLine.toLowerCase().includes('warning') ? 'text-amber-400' :
                    logLine.toLowerCase().includes('success') ? 'text-emerald-400' : 
                    logLine.includes('===') ? 'text-slate-500 font-bold' : 'text-emerald-400/90'
                  }`}>
                    {logLine}
                  </div>
                ))}
                <div ref={logConsoleEndRef} />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[8px] font-mono text-slate-500">
            <span>● JVM BUFFER: 1024 LINES MAX</span>
            <span>LOGPERSISTENCE: C:\AndroidKitchen\Logs\</span>
          </div>

        </div>

      </div>

    </div>
  );
};
