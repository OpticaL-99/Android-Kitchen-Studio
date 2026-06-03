/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ProjectTree } from './types';

export const getInitialTree = (): ProjectTree => {
  return {
    'root': {
      id: 'root',
      name: 'C:\\AndroidKitchen',
      type: 'folder',
      parentId: null,
      children: ['root/Projects', 'root/Tools', 'root/Plugins', 'root/Logs', 'root/Output', 'root/Temp'],
    },
    'root/Projects': {
      id: 'root/Projects',
      name: 'Projects',
      type: 'folder',
      parentId: 'root',
      children: ['root/Projects/README.md', 'root/Projects/build.prop'],
    },
    'root/Projects/README.md': {
      id: 'root/Projects/README.md',
      name: 'README.md',
      type: 'file',
      parentId: 'root/Projects',
      children: [],
    },
    'root/Projects/build.prop': {
      id: 'root/Projects/build.prop',
      name: 'build.prop',
      type: 'file',
      parentId: 'root/Projects',
      children: [],
    },
    'root/Tools': {
      id: 'root/Tools',
      name: 'Tools',
      type: 'folder',
      parentId: 'root',
      children: [],
    },
    'root/Plugins': {
      id: 'root/Plugins',
      name: 'Plugins',
      type: 'folder',
      parentId: 'root',
      children: [],
    },
    'root/Logs': {
      id: 'root/Logs',
      name: 'Logs',
      type: 'folder',
      parentId: 'root',
      children: [],
    },
    'root/Output': {
      id: 'root/Output',
      name: 'Output',
      type: 'folder',
      parentId: 'root',
      children: [],
    },
    'root/Temp': {
      id: 'root/Temp',
      name: 'Temp',
      type: 'folder',
      parentId: 'root',
      children: [],
    },
  };
};
