export interface DirectoryEntry { readonly name: string; readonly kind: 'DIR' | 'FILE' | 'LINK' | 'OTHER'; }
export interface DirectoryAccess {
  currentDirectory(): string;
  list(path: string): readonly DirectoryEntry[];
}
