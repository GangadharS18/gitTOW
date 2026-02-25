import type { 
  Commit, 
  GitState, 
  CommandResult, 
  Ref, 
  StashEntry,
  ResetMode 
} from '../types/git.types';

// Utility to generate SHA-1 like hashes
export function generateHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(7, '0').substring(0, 7);
}

// Initialize repository
export function initRepository(): GitState {
  const initialCommit: Commit = {
    hash: generateHash('initial' + Date.now()),
    parentHashes: [],
    message: 'Initial commit',
    author: 'System',
    timestamp: Date.now(),
    tree: {},
  };

  const masterRef: Ref = {
    name: 'master',
    commitHash: initialCommit.hash,
    type: 'branch',
  };

  return {
    commits: new Map([[initialCommit.hash, initialCommit]]),
    refs: new Map([['master', masterRef]]),
    HEAD: 'master',
    index: [],
    workingDir: [],
    stash: [],
    initialized: true,
  };
}

// Get current branch name or null if detached
export function getCurrentBranch(state: GitState): string | null {
  if (!state.HEAD) return null;
  // Check if HEAD points to a branch
  const ref = state.refs.get(state.HEAD);
  return ref?.type === 'branch' ? state.HEAD : null;
}

// Get current commit hash
export function getCurrentCommitHash(state: GitState): string | null {
  if (!state.HEAD) return null;
  
  const ref = state.refs.get(state.HEAD);
  if (ref) {
    return ref.commitHash;
  }
  
  // Detached HEAD - HEAD is the commit hash
  return state.commits.has(state.HEAD) ? state.HEAD : null;
}

// Get current commit
export function getCurrentCommit(state: GitState): Commit | null {
  const hash = getCurrentCommitHash(state);
  return hash ? state.commits.get(hash) || null : null;
}

// Create a new commit
export function createCommit(
  state: GitState,
  message: string
): { state: GitState; result: CommandResult } {
  if (state.index.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'nothing to commit, working tree clean',
      },
    };
  }

  const currentCommitHash = getCurrentCommitHash(state);
  const currentCommit = currentCommitHash ? state.commits.get(currentCommitHash) : null;
  
  // Build new tree from current commit tree + staged changes
  const newTree = currentCommit ? { ...currentCommit.tree } : {};
  
  state.index.forEach((change) => {
    if (change.status === 'deleted') {
      delete newTree[change.path];
    } else {
      newTree[change.path] = change.content;
    }
  });

  const newCommit: Commit = {
    hash: generateHash(message + Date.now() + Math.random()),
    parentHashes: currentCommitHash ? [currentCommitHash] : [],
    message,
    author: 'User',
    timestamp: Date.now(),
    tree: newTree,
  };

  const newCommits = new Map(state.commits);
  newCommits.set(newCommit.hash, newCommit);

  // Update the current branch or HEAD
  const newRefs = new Map(state.refs);
  const currentBranch = getCurrentBranch(state);
  
  if (currentBranch) {
    newRefs.set(currentBranch, {
      name: currentBranch,
      commitHash: newCommit.hash,
      type: 'branch',
    });
  }

  return {
    state: {
      ...state,
      commits: newCommits,
      refs: newRefs,
      HEAD: currentBranch || newCommit.hash, // Update HEAD if detached
      index: [], // Clear staging area
    },
    result: {
      success: true,
      output: `[${currentBranch || 'detached'} ${newCommit.hash}] ${message}`,
    },
  };
}

// Add files to staging area
export function addFiles(
  state: GitState,
  patterns: string[]
): { state: GitState; result: CommandResult } {
  if (!state.initialized) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: not a git repository',
      },
    };
  }

  const newIndex = [...state.index];
  let addedCount = 0;

  if (patterns.includes('.') || patterns.includes('*')) {
    // Add all working directory changes
    state.workingDir.forEach((change) => {
      const existingIndex = newIndex.findIndex((c) => c.path === change.path);
      if (existingIndex >= 0) {
        newIndex[existingIndex] = change;
      } else {
        newIndex.push(change);
      }
      addedCount++;
    });

    return {
      state: { ...state, index: newIndex, workingDir: [] },
      result: {
        success: true,
        output: `${addedCount} file(s) staged`,
      },
    };
  }

  // Add specific files
  patterns.forEach((pattern) => {
    const change = state.workingDir.find((c) => c.path === pattern);
    if (change) {
      const existingIndex = newIndex.findIndex((c) => c.path === pattern);
      if (existingIndex >= 0) {
        newIndex[existingIndex] = change;
      } else {
        newIndex.push(change);
      }
      addedCount++;
    }
  });

  const newWorkingDir = state.workingDir.filter(
    (c) => !patterns.includes(c.path)
  );

  return {
    state: { ...state, index: newIndex, workingDir: newWorkingDir },
    result: {
      success: true,
      output: `${addedCount} file(s) staged`,
    },
  };
}

// Get status
export function getStatus(state: GitState): CommandResult {
  if (!state.initialized) {
    return {
      success: false,
      output: '',
      error: 'fatal: not a git repository',
    };
  }

  const currentBranch = getCurrentBranch(state);
  const lines: string[] = [];

  if (currentBranch) {
    lines.push(`On branch ${currentBranch}`);
  } else {
    lines.push(`HEAD detached at ${state.HEAD?.substring(0, 7)}`);
  }

  if (state.index.length > 0) {
    lines.push('\nChanges to be committed:');
    state.index.forEach((change) => {
      lines.push(`  ${change.status}: ${change.path}`);
    });
  }

  if (state.workingDir.length > 0) {
    lines.push('\nChanges not staged for commit:');
    state.workingDir.forEach((change) => {
      lines.push(`  ${change.status}: ${change.path}`);
    });
  }

  if (state.index.length === 0 && state.workingDir.length === 0) {
    lines.push('nothing to commit, working tree clean');
  }

  return {
    success: true,
    output: lines.join('\n'),
  };
}

// Get commit history (log)
export function getLog(state: GitState, limit: number = 10): CommandResult {
  if (!state.initialized) {
    return {
      success: false,
      output: '',
      error: 'fatal: not a git repository',
    };
  }

  const currentHash = getCurrentCommitHash(state);
  if (!currentHash) {
    return {
      success: false,
      output: '',
      error: 'fatal: your current branch does not have any commits yet',
    };
  }

  const history: Commit[] = [];
  const visited = new Set<string>();
  const queue: string[] = [currentHash];

  while (queue.length > 0 && history.length < limit) {
    const hash = queue.shift()!;
    if (visited.has(hash)) continue;
    
    visited.add(hash);
    const commit = state.commits.get(hash);
    
    if (commit) {
      history.push(commit);
      queue.push(...commit.parentHashes);
    }
  }

  const lines = history.map((commit) => {
    const refs: string[] = [];
    state.refs.forEach((ref) => {
      if (ref.commitHash === commit.hash) {
        refs.push(ref.name);
      }
    });

    const refStr = refs.length > 0 ? ` (${refs.join(', ')})` : '';
    return `${commit.hash}${refStr} ${commit.message}`;
  });

  return {
    success: true,
    output: lines.join('\n'),
  };
}

// Create a new branch
export function createBranch(
  state: GitState,
  branchName: string,
  startPoint?: string
): { state: GitState; result: CommandResult } {
  if (!state.initialized) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: not a git repository',
      },
    };
  }

  if (state.refs.has(branchName)) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `fatal: a branch named '${branchName}' already exists`,
      },
    };
  }

  const targetHash = startPoint || getCurrentCommitHash(state);
  if (!targetHash) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: not a valid object name',
      },
    };
  }

  const newRefs = new Map(state.refs);
  newRefs.set(branchName, {
    name: branchName,
    commitHash: targetHash,
    type: 'branch',
  });

  return {
    state: { ...state, refs: newRefs },
    result: {
      success: true,
      output: `Created branch ${branchName}`,
    },
  };
}

// Delete a branch
export function deleteBranch(
  state: GitState,
  branchName: string
): { state: GitState; result: CommandResult } {
  const currentBranch = getCurrentBranch(state);
  
  if (branchName === currentBranch) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `error: cannot delete branch '${branchName}' checked out`,
      },
    };
  }

  const ref = state.refs.get(branchName);
  if (!ref || ref.type !== 'branch') {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `error: branch '${branchName}' not found`,
      },
    };
  }

  const newRefs = new Map(state.refs);
  newRefs.delete(branchName);

  return {
    state: { ...state, refs: newRefs },
    result: {
      success: true,
      output: `Deleted branch ${branchName}`,
    },
  };
}

// Checkout branch or commit
export function checkout(
  state: GitState,
  target: string
): { state: GitState; result: CommandResult } {
  if (!state.initialized) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: not a git repository',
      },
    };
  }

  // Check if it's a branch
  const ref = state.refs.get(target);
  if (ref && ref.type === 'branch') {
    return {
      state: {
        ...state,
        HEAD: target,
        index: [],
        workingDir: [],
      },
      result: {
        success: true,
        output: `Switched to branch '${target}'`,
      },
    };
  }

  // Check if it's a commit hash
  if (state.commits.has(target)) {
    return {
      state: {
        ...state,
        HEAD: target, // Detached HEAD
        index: [],
        workingDir: [],
      },
      result: {
        success: true,
        output: `Note: switching to '${target}'.\nYou are in 'detached HEAD' state.`,
      },
    };
  }

  return {
    state,
    result: {
      success: false,
      output: '',
      error: `error: pathspec '${target}' did not match any file(s) known to git`,
    },
  };
}

// Reset (soft, mixed, hard)
export function reset(
  state: GitState,
  mode: ResetMode,
  target: string
): { state: GitState; result: CommandResult } {
  if (!state.initialized) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: not a git repository',
      },
    };
  }

  let targetHash: string | null = null;

  // Parse target (HEAD~1, HEAD~2, commit hash, etc.)
  if (target.startsWith('HEAD~')) {
    const stepsBack = parseInt(target.substring(5)) || 1;
    let current = getCurrentCommitHash(state);
    
    for (let i = 0; i < stepsBack && current; i++) {
      const commit = state.commits.get(current);
      current = commit?.parentHashes[0] || null;
    }
    
    targetHash = current;
  } else if (target === 'HEAD') {
    targetHash = getCurrentCommitHash(state);
  } else {
    targetHash = state.commits.has(target) ? target : null;
  }

  if (!targetHash) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `fatal: ambiguous argument '${target}': unknown revision`,
      },
    };
  }

  const currentBranch = getCurrentBranch(state);
  const newRefs = new Map(state.refs);

  // Update branch pointer
  if (currentBranch) {
    newRefs.set(currentBranch, {
      name: currentBranch,
      commitHash: targetHash,
      type: 'branch',
    });
  }

  let newIndex = state.index;
  let newWorkingDir = state.workingDir;

  if (mode === 'soft') {
    // Keep index and working dir
  } else if (mode === 'mixed') {
    // Keep working dir, clear index
    newIndex = [];
  } else if (mode === 'hard') {
    // Clear both
    newIndex = [];
    newWorkingDir = [];
  }

  return {
    state: {
      ...state,
      refs: newRefs,
      HEAD: currentBranch || targetHash,
      index: newIndex,
      workingDir: newWorkingDir,
    },
    result: {
      success: true,
      output: `HEAD is now at ${targetHash.substring(0, 7)}`,
    },
  };
}

// Merge branches
export function merge(
  state: GitState,
  branchName: string
): { state: GitState; result: CommandResult } {
  if (!state.initialized) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: not a git repository',
      },
    };
  }

  const currentBranch = getCurrentBranch(state);
  if (!currentBranch) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: cannot merge in detached HEAD state',
      },
    };
  }

  const targetRef = state.refs.get(branchName);
  if (!targetRef) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `fatal: '${branchName}' does not appear to be a git object`,
      },
    };
  }

  const currentHash = getCurrentCommitHash(state)!;
  const targetHash = targetRef.commitHash;

  if (currentHash === targetHash) {
    return {
      state,
      result: {
        success: true,
        output: 'Already up to date.',
      },
    };
  }

  // Create merge commit
  const currentCommit = state.commits.get(currentHash)!;
  const targetCommit = state.commits.get(targetHash)!;

  const mergedTree = { ...currentCommit.tree, ...targetCommit.tree };

  const mergeCommit: Commit = {
    hash: generateHash(`merge-${branchName}-${Date.now()}`),
    parentHashes: [currentHash, targetHash],
    message: `Merge branch '${branchName}'`,
    author: 'User',
    timestamp: Date.now(),
    tree: mergedTree,
  };

  const newCommits = new Map(state.commits);
  newCommits.set(mergeCommit.hash, mergeCommit);

  const newRefs = new Map(state.refs);
  newRefs.set(currentBranch, {
    name: currentBranch,
    commitHash: mergeCommit.hash,
    type: 'branch',
  });

  return {
    state: {
      ...state,
      commits: newCommits,
      refs: newRefs,
    },
    result: {
      success: true,
      output: `Merge made by the 'ort' strategy.`,
    },
  };
}

// Rebase
export function rebase(
  state: GitState,
  targetBranch: string
): { state: GitState; result: CommandResult } {
  if (!state.initialized) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: not a git repository',
      },
    };
  }

  const currentBranch = getCurrentBranch(state);
  if (!currentBranch) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: cannot rebase in detached HEAD state',
      },
    };
  }

  const targetRef = state.refs.get(targetBranch);
  if (!targetRef) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `fatal: invalid upstream '${targetBranch}'`,
      },
    };
  }

  const currentHash = getCurrentCommitHash(state)!;
  const targetHash = targetRef.commitHash;

  // Find commits to replay
  const toReplay: Commit[] = [];
  let current: string | null = currentHash;
  const visited = new Set<string>();

  while (current && current !== targetHash) {
    if (visited.has(current)) break;
    visited.add(current);

    const commit = state.commits.get(current);
    if (!commit) break;

    toReplay.unshift(commit);
    current = commit.parentHashes[0] || null;
  }

  if (toReplay.length === 0) {
    return {
      state,
      result: {
        success: true,
        output: `Current branch ${currentBranch} is up to date.`,
      },
    };
  }

  // Replay commits on top of target
  let newBase = targetHash;
  const newCommits = new Map(state.commits);

  toReplay.forEach((oldCommit) => {
    const newCommit: Commit = {
      ...oldCommit,
      hash: generateHash(oldCommit.message + newBase + Date.now()),
      parentHashes: [newBase],
    };

    newCommits.set(newCommit.hash, newCommit);
    newBase = newCommit.hash;
  });

  const newRefs = new Map(state.refs);
  newRefs.set(currentBranch, {
    name: currentBranch,
    commitHash: newBase,
    type: 'branch',
  });

  return {
    state: {
      ...state,
      commits: newCommits,
      refs: newRefs,
    },
    result: {
      success: true,
      output: `Successfully rebased ${currentBranch} onto ${targetBranch}`,
    },
  };
}

// Stash changes
export function stashChanges(
  state: GitState,
  message?: string
): { state: GitState; result: CommandResult } {
  if (state.workingDir.length === 0 && state.index.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'No local changes to save',
      },
    };
  }

  const stashEntry: StashEntry = {
    id: generateHash('stash' + Date.now()),
    message: message || 'WIP on ' + (getCurrentBranch(state) || 'detached'),
    changes: [...state.workingDir, ...state.index],
    timestamp: Date.now(),
  };

  return {
    state: {
      ...state,
      stash: [stashEntry, ...state.stash],
      workingDir: [],
      index: [],
    },
    result: {
      success: true,
      output: `Saved working directory and index state: ${stashEntry.message}`,
    },
  };
}

// Pop stash
export function popStash(
  state: GitState
): { state: GitState; result: CommandResult } {
  if (state.stash.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'No stash entries found',
      },
    };
  }

  const [stashEntry, ...remainingStash] = state.stash;

  return {
    state: {
      ...state,
      stash: remainingStash,
      workingDir: [...state.workingDir, ...stashEntry.changes],
    },
    result: {
      success: true,
      output: `Applied stash: ${stashEntry.message}`,
    },
  };
}
