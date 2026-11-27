import { readdirSync } from 'node:fs';
import type { DirectoryAccess, DirectoryEntry } from './DirectoryAccess.js';

export class NodeDirectoryAdapter implements DirectoryAccess {
  currentDirectory(): string { return process.cwd(); }
  list(path: string): DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true }).map(entry => ({ name: entry.name,
      kind: entry.isDirectory() ? 'DIR' : entry.isFile() ? 'FILE' : entry.isSymbolicLink() ? 'LINK' : 'OTHER' }));
  }
}
