/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface FileNode {
  id: string; // Unique absolute path, e.g. "root/system/build.prop"
  name: string;
  type: 'file' | 'folder';
  parentId: string | null;
  children: string[]; // List of child IDs
  content?: string;   // Defined only for 'file'
}

export interface ProjectTree {
  [id: string]: FileNode;
}

export interface Tab {
  fileId: string;
}

export interface RomPreferences {
  deviceName: string;
  brand: string;
  androidVersion: string;
  density: number;
  rooted: boolean;
  heapSize: string;
  compressionLevel: number;
}

export interface TerminalLine {
  text: string;
  type: 'info' | 'success' | 'warn' | 'error' | 'input';
  timestamp: string;
}

// ----------------------------------------------------
// PHASE 3: PLUGIN SYSTEM INTERFACES
// ----------------------------------------------------

export interface PluginMetadata {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
}

export type PluginStatus = 'active' | 'inactive' | 'error';

export interface Plugin {
  metadata: PluginMetadata;
  status: PluginStatus;
  onEnable(): Promise<void> | void;
  onDisable(): Promise<void> | void;
}

export interface ToolPlugin extends Plugin {
  toolType: 'ApkTool' | 'BootImage' | 'Kernel' | 'Payload' | 'SuperImage' | 'AVB';
  execute(args?: any): Promise<any>;
}

// PluginManager interface
export interface PluginManager {
  plugins: Plugin[];
  registerPlugin(plugin: Plugin): void;
  loadPlugin(id: string): Promise<void>;
  unloadPlugin(id: string): Promise<void>;
  enablePlugin(id: string): Promise<void>;
  disablePlugin(id: string): Promise<void>;
  getPlugin(id: string): Plugin | undefined;
}

// ----------------------------------------------------
// SERVICE CONTRACTS
// ----------------------------------------------------

export interface ApkToolService {
  decompileApk(apkPath: string, outputDir: string): Promise<boolean>;
  compileApk(srcDir: string, outApkPath: string): Promise<boolean>;
  signApk(apkPath: string): Promise<boolean>;
}

export interface BootImageService {
  unpackBoot(bootImgPath: string, outputDir: string): Promise<boolean>;
  repackBoot(srcDir: string, outBootImgPath: string): Promise<boolean>;
}

export interface KernelService {
  extractKernel(bootImgPath: string): Promise<string | null>;
  replaceKernel(bootImgPath: string, newKernelPath: string): Promise<boolean>;
}

export interface PayloadService {
  extractPayloadOnPartition(payloadBinPath: string, partitionName: string, outputDir: string): Promise<boolean>;
  listPayloadPartitions(payloadBinPath: string): Promise<string[]>;
}

export interface SuperImageService {
  unpackSuper(superImgPath: string, outputDir: string): Promise<boolean>;
  repackSuper(partitionsMap: Record<string, string>, outSuperImgPath: string): Promise<any>;
}

export interface AVBService {
  verifySignature(imagePath: string): Promise<boolean>;
  resignImage(imagePath: string, keyPath: string): Promise<boolean>;
}
