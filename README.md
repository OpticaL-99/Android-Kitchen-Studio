# OpticaL Android Kitchen

Professional Android ROM Kitchen — **Phase 2** adds project management on top of the Phase 1 VS Code–style shell. ROM tooling (APKTool, MagiskBoot, Android Image Kitchen, AVBTool, Payload Dumper, Dynamic Partition) is registered but not executed yet.

## Stack

- React 19 + TypeScript
- Vite 6
- Monaco Editor (`@monaco-editor/react`)
- Zustand (layout, filesystem, editor, terminal, logs)
- `react-resizable-panels` (responsive split layout)

## Requirements
1. Node.js version 22.x
2. type ```npx electron --version``` the output must be in the form of a version
3. Node modules required, run ```npm install``` to install nodes


## Quick start

```bash
cd C:\Users\Username\Projects\Android-Kitchen-Studio
>npm install
>npm run electron:dev
```

Build for production:

```bash
npm run build
```

## Project layout

```
src/
  app/           Shell layout (title bar, panels, status bar)
  components/    Explorer, editor tabs, Monaco, terminal, logs
  stores/        Zustand state
  data/          Mock partition tree + build.prop
  tools/         ROM tool registry + executor stub
  types/         Filesystem and tool contracts
  monaco/        Workers + properties syntax theme
```

## Features

- **Open Project** — folder picker (File System Access API) with automatic workspace scaffolding
- **Recent Projects** — persisted in `localStorage` + directory handles in IndexedDB
- **Workspace structure** — `Projects/`, `Tools/`, `Plugins/`, `Logs/`, `Output/`, `Temp/`
- **Project tree** — explorer with Name, SELinux, Permission columns
- **File metadata** — sidebar panel + status bar (path, permissions, SELinux context, size)
- Multi-tab Monaco editor, terminal, output logs, resizable layout

## Services (Phase 2)

| Service | Role |
|---------|------|
| `projectService` | Open/close/refresh projects |
| `workspaceService` | Validate and create workspace folders |
| `projectTreeService` | Build tree from disk or samples |
| `metadataService` | Infer SELinux, permissions, languages |
| `recentProjectsService` | Recent list persistence |

## Phase 3 hooks

- `src/tools/executor.ts` — host/native CLI bridge
- Terminal — stream real tool stdout/stderr into `Logs/` and `Output/`
