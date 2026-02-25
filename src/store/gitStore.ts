import { create } from 'zustand';
import type { GitState, TerminalLine, GraphNode, GraphEdge } from '../types/git.types';
import { parseAndExecute } from '../engine/commands';
import { getCurrentBranch, getCurrentCommitHash } from '../engine/gitEngine';

interface GitStore {
  // State
  gitState: GitState;
  terminal: TerminalLine[];
  commandHistory: string[];
  historyIndex: number;

  // Actions
  executeCommand: (command: string) => void;
  navigateHistory: (direction: 'up' | 'down') => string;
  clearTerminal: () => void;
  
  // Getters
  getGraphData: () => { nodes: GraphNode[]; edges: GraphEdge[] };
}

const initialGitState: GitState = {
  commits: new Map(),
  refs: new Map(),
  HEAD: null,
  index: [],
  workingDir: [],
  stash: [],
  initialized: false,
};

export const useGitStore = create<GitStore>((set, get) => ({
  gitState: initialGitState,
  terminal: [
    {
      id: '0',
      type: 'output',
      content: 'Welcome to gitTOW. Type "git init" to begin.',
      timestamp: Date.now(),
    },
  ],
  commandHistory: [],
  historyIndex: -1,

  executeCommand: (command: string) => {
    const { gitState, terminal } = get();
    const trimmed = command.trim();

    if (!trimmed) return;

    // Add command to terminal
    const commandLine: TerminalLine = {
      id: Date.now().toString() + '-cmd',
      type: 'command',
      content: trimmed,
      timestamp: Date.now(),
    };

    // Special commands that don't go through git
    if (trimmed === 'clear') {
      set({
        terminal: [],
        commandHistory: [...get().commandHistory, trimmed],
        historyIndex: -1,
      });
      return;
    }

    if (trimmed === 'help') {
      const helpText = `Available commands:
git init              - Initialize repository
git status            - Show working tree status
git add <files>       - Stage files
git commit -m "msg"   - Create commit
git log               - Show commit history
git branch [name]     - List/create branches
git branch -d <name>  - Delete branch
git branch -m <new>   - Rename current branch
git checkout <ref>    - Switch branch/commit
git switch <branch>   - Switch branch
git tag <name>        - Create tag
git merge <branch>    - Merge branches
git rebase <branch>   - Rebase current branch
git cherry-pick <hash>- Cherry-pick commit
git reset [--soft|--mixed|--hard] <ref> - Reset HEAD
git revert <hash>     - Revert commit
git restore <file>    - Restore files
git stash [push|pop|list] - Stash changes
git clean -fd         - Remove untracked files

Helper commands:
touch <file>          - Create file
echo "text" > file    - Write to file
clear                 - Clear terminal`;

      set({
        terminal: [
          ...terminal,
          commandLine,
          {
            id: Date.now().toString() + '-out',
            type: 'output',
            content: helpText,
            timestamp: Date.now(),
          },
        ],
        commandHistory: [...get().commandHistory, trimmed],
        historyIndex: -1,
      });
      return;
    }

    // Execute git command
    const { state: newState, result } = parseAndExecute(gitState, trimmed);

    const outputLine: TerminalLine = {
      id: Date.now().toString() + '-out',
      type: result.success ? 'output' : 'error',
      content: result.error || result.output,
      timestamp: Date.now(),
    };

    set({
      gitState: newState,
      terminal: [...terminal, commandLine, outputLine],
      commandHistory: [...get().commandHistory, trimmed],
      historyIndex: -1,
    });
  },

  navigateHistory: (direction: 'up' | 'down') => {
    const { commandHistory, historyIndex } = get();

    if (commandHistory.length === 0) return '';

    let newIndex = historyIndex;

    if (direction === 'up') {
      newIndex = historyIndex < commandHistory.length - 1 ? historyIndex + 1 : historyIndex;
    } else {
      newIndex = historyIndex > -1 ? historyIndex - 1 : -1;
    }

    set({ historyIndex: newIndex });

    return newIndex === -1 ? '' : commandHistory[commandHistory.length - 1 - newIndex];
  },

  clearTerminal: () => {
    set({ terminal: [] });
  },

  getGraphData: () => {
    const { gitState } = get();
    
    if (!gitState.initialized) {
      return { nodes: [], edges: [] };
    }

    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const visited = new Set<string>();
    const currentHash = getCurrentCommitHash(gitState);
    const currentBranch = getCurrentBranch(gitState);

    // Build graph structure (BFS from all refs)
    const queue: string[] = [];
    gitState.refs.forEach((ref) => {
      queue.push(ref.commitHash);
    });

    while (queue.length > 0) {
      const hash = queue.shift()!;
      if (visited.has(hash)) continue;
      
      visited.add(hash);
      const commit = gitState.commits.get(hash);
      
      if (!commit) continue;

      // Find refs pointing to this commit
      const refs: string[] = [];
      gitState.refs.forEach((ref) => {
        if (ref.commitHash === hash) {
          refs.push(ref.name);
        }
      });

      nodes.push({
        commit,
        x: 0, // Will be calculated by layout algorithm
        y: 0,
        refs,
        isHead: hash === currentHash,
        isDetached: !currentBranch && hash === currentHash,
      });

      // Add edges to parents
      commit.parentHashes.forEach((parentHash) => {
        edges.push({
          from: hash,
          to: parentHash,
          isMerge: commit.parentHashes.length > 1,
        });
        queue.push(parentHash);
      });
    }

    return { nodes, edges };
  },
}));
