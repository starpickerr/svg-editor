import type { Command, Arguments } from '../../src/api.js';
import type { DirectoryAccess, DirectoryEntry } from './DirectoryAccess.js';

export class DirCommand implements Command {
  readonly name = 'dir';
  readonly syntax = 'dir';
  readonly requiresDocument = false;
  constructor(private readonly directory: DirectoryAccess) {}

  run(args: Arguments): string[] {
    args.expect(0);
    const path = this.directory.currentDirectory();
    let entries: DirectoryEntry[];
    try { entries = this.directory.list(path).filter(entry => entry.name !== '.' && entry.name !== '..'); }
    catch { throw new Error(`cannot read directory: ${path}`); }
    const order = { DIR: 0, FILE: 1, LINK: 2, OTHER: 3 };
    entries.sort((left, right) => order[left.kind] - order[right.kind]
      || (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
    return entries.length ? entries.map(entry => `[${entry.kind}]  ${entry.name}`) : ['(empty directory)'];
  }
}
