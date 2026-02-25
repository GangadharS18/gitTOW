// Git data structures and types

export interface Commit {
  hash: string;
  parentHashes: string[];
  message: string;
  author: string;
  timestamp: number;
  tree: Record<string, string>; // filename -> content
}

export interface FileChange {
  path: string;
  status: 'added' | 'modified' | 'deleted';
  content: string;
}

export interface Ref {
  name: string;
  commitHash: string;
  type: 'branch' | 'tag';
}

export interface StashEntry {
  id: string;
  message: string;
  changes: FileChange[];
  timestamp: number;
}

export interface GitState {
  commits: Map<string, Commit>;
  refs: Map<string, Ref>;
  HEAD: string | null; // branch name or commit hash (detached)
  index: FileChange[]; // staged changes
  workingDir: FileChange[]; // unstaged changes
  stash: StashEntry[];
  initialized: boolean;
}

export interface CommandResult {
  success: boolean;
  output: string;
  error?: string;
}

export interface GraphNode {
  commit: Commit;
  x: number;
  y: number;
  refs: string[]; // branch/tag names pointing to this commit
  isHead: boolean;
  isDetached: boolean;
}

export interface GraphEdge {
  from: string; // commit hash
  to: string; // parent commit hash
  isMerge: boolean;
}

export type ResetMode = 'soft' | 'mixed' | 'hard';

export interface TerminalLine {
  id: string;
  type: 'command' | 'output' | 'error';
  content: string;
  timestamp: number;
}
