import type { GitState, CommandResult, FileChange } from '../types/git.types';
import * as GitEngine from './gitEngine';

export function parseAndExecute(
  state: GitState,
  commandLine: string
): { state: GitState; result: CommandResult } {
  const trimmed = commandLine.trim();
  
  if (!trimmed) {
    return {
      state,
      result: { success: true, output: '' },
    };
  }

  const parts = trimmed.split(/\s+/);
  const [firstWord, ...remainingArgs] = parts;

  // Check for helper commands first (no git prefix needed)
  if (firstWord === 'touch') {
    return executeTouchFile(state, remainingArgs);
  }
  
  if (firstWord === 'echo') {
    return executeEcho(state, remainingArgs);
  }

  // Now check if it's a git command
  if (firstWord !== 'git') {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `command not found: ${firstWord}`,
      },
    };
  }

  const [command, ...args] = remainingArgs;

  if (!command) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'usage: git <command> [<args>]',
      },
    };
  }

  switch (command) {
    case 'init':
      return executeInit(state);

    case 'status':
      return { state, result: GitEngine.getStatus(state) };

    case 'add':
      return GitEngine.addFiles(state, args.length > 0 ? args : ['.']);

    case 'commit':
      return executeCommit(state, args);

    case 'log':
      return executeLog(state, args);

    case 'branch':
      return executeBranch(state, args);

    case 'checkout':
    case 'switch':
      return executeCheckout(state, args);

    case 'tag':
      return executeTag(state, args);

    case 'merge':
      return executeMerge(state, args);

    case 'rebase':
      return executeRebase(state, args);

    case 'cherry-pick':
      return executeCherryPick(state, args);

    case 'reset':
      return executeReset(state, args);

    case 'revert':
      return executeRevert(state, args);

    case 'restore':
      return executeRestore(state, args);

    case 'stash':
      return executeStash(state, args);

    case 'clean':
      return executeClean(state, args);

    // Simulated file operations for demo
    case 'touch':
      return executeTouchFile(state, args);

    case 'echo':
      return executeEcho(state, args);

    default:
      return {
        state,
        result: {
          success: false,
          output: '',
          error: `git: '${command}' is not a git command. See 'git --help'.`,
        },
      };
  }
}

function executeInit(state: GitState): { state: GitState; result: CommandResult } {
  if (state.initialized) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'Reinitialized existing Git repository',
      },
    };
  }

  const newState = GitEngine.initRepository();
  return {
    state: newState,
    result: {
      success: true,
      output: 'Initialized empty Git repository',
    },
  };
}

function executeCommit(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  const mIndex = args.indexOf('-m');
  
  if (mIndex === -1 || mIndex === args.length - 1) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'error: switch `m\' requires a value',
      },
    };
  }

  const message = args.slice(mIndex + 1).join(' ').replace(/^["']|["']$/g, '');
  return GitEngine.createCommit(state, message);
}

function executeLog(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  const limit = args.includes('--oneline') ? 10 : 10;
  return { state, result: GitEngine.getLog(state, limit) };
}

function executeBranch(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    // List branches
    const currentBranch = GitEngine.getCurrentBranch(state);
    const branches: string[] = [];
    
    state.refs.forEach((ref) => {
      if (ref.type === 'branch') {
        const prefix = ref.name === currentBranch ? '* ' : '  ';
        branches.push(`${prefix}${ref.name}`);
      }
    });

    return {
      state,
      result: {
        success: true,
        output: branches.join('\n'),
      },
    };
  }

  if (args[0] === '-d') {
    // Delete branch
    return GitEngine.deleteBranch(state, args[1]);
  }

  if (args[0] === '-m') {
    // Rename branch (simplified - just rename current branch)
    const currentBranch = GitEngine.getCurrentBranch(state);
    const newName = args[1];
    
    if (!currentBranch) {
      return {
        state,
        result: {
          success: false,
          output: '',
          error: 'fatal: cannot rename detached HEAD',
        },
      };
    }

    const ref = state.refs.get(currentBranch);
    if (!ref) {
      return {
        state,
        result: {
          success: false,
          output: '',
          error: 'fatal: branch not found',
        },
      };
    }

    const newRefs = new Map(state.refs);
    newRefs.delete(currentBranch);
    newRefs.set(newName, { ...ref, name: newName });

    return {
      state: {
        ...state,
        refs: newRefs,
        HEAD: newName,
      },
      result: {
        success: true,
        output: `Branch '${currentBranch}' renamed to '${newName}'`,
      },
    };
  }

  // Create new branch
  return GitEngine.createBranch(state, args[0], args[1]);
}

function executeCheckout(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'error: switch branch argument required',
      },
    };
  }

  return GitEngine.checkout(state, args[0]);
}

function executeTag(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    // List tags
    const tags: string[] = [];
    state.refs.forEach((ref) => {
      if (ref.type === 'tag') {
        tags.push(ref.name);
      }
    });

    return {
      state,
      result: {
        success: true,
        output: tags.join('\n'),
      },
    };
  }

  const tagName = args[0];
  const targetHash = args[1] || GitEngine.getCurrentCommitHash(state);

  if (!targetHash) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: failed to resolve HEAD',
      },
    };
  }

  const newRefs = new Map(state.refs);
  newRefs.set(tagName, {
    name: tagName,
    commitHash: targetHash,
    type: 'tag',
  });

  return {
    state: { ...state, refs: newRefs },
    result: {
      success: true,
      output: `Created tag '${tagName}'`,
    },
  };
}

function executeMerge(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: no remote for the current branch',
      },
    };
  }

  return GitEngine.merge(state, args[0]);
}

function executeRebase(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: no upstream configured',
      },
    };
  }

  return GitEngine.rebase(state, args[0]);
}

function executeCherryPick(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: no commit specified',
      },
    };
  }

  const commitHash = args[0];
  const commit = state.commits.get(commitHash);

  if (!commit) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `fatal: bad revision '${commitHash}'`,
      },
    };
  }

  const currentHash = GitEngine.getCurrentCommitHash(state);
  if (!currentHash) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: cannot cherry-pick',
      },
    };
  }

  const newCommit = {
    ...commit,
    hash: GitEngine.generateHash(commit.message + 'cherry-pick' + Date.now()),
    parentHashes: [currentHash],
  };

  const newCommits = new Map(state.commits);
  newCommits.set(newCommit.hash, newCommit);

  const currentBranch = GitEngine.getCurrentBranch(state);
  const newRefs = new Map(state.refs);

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
      HEAD: currentBranch || newCommit.hash,
    },
    result: {
      success: true,
      output: `[${currentBranch || 'detached'} ${newCommit.hash}] ${commit.message}`,
    },
  };
}

function executeReset(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  let mode: 'soft' | 'mixed' | 'hard' = 'mixed';
  let target = 'HEAD';

  if (args.includes('--soft')) {
    mode = 'soft';
    target = args[args.indexOf('--soft') + 1] || 'HEAD';
  } else if (args.includes('--mixed')) {
    mode = 'mixed';
    target = args[args.indexOf('--mixed') + 1] || 'HEAD';
  } else if (args.includes('--hard')) {
    mode = 'hard';
    target = args[args.indexOf('--hard') + 1] || 'HEAD';
  } else if (args.length > 0 && !args[0].startsWith('--')) {
    target = args[0];
  }

  return GitEngine.reset(state, mode, target);
}

function executeRevert(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: no commit specified',
      },
    };
  }

  const commitHash = args[0];
  const commit = state.commits.get(commitHash);

  if (!commit) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: `fatal: bad revision '${commitHash}'`,
      },
    };
  }

  // Simplified revert - just create inverse commit
  const currentHash = GitEngine.getCurrentCommitHash(state);
  if (!currentHash) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: cannot revert',
      },
    };
  }

  const revertCommit = {
    hash: GitEngine.generateHash('revert-' + commitHash + Date.now()),
    parentHashes: [currentHash],
    message: `Revert "${commit.message}"`,
    author: 'User',
    timestamp: Date.now(),
    tree: state.commits.get(currentHash)!.tree, // Keep current tree (simplified)
  };

  const newCommits = new Map(state.commits);
  newCommits.set(revertCommit.hash, revertCommit);

  const currentBranch = GitEngine.getCurrentBranch(state);
  const newRefs = new Map(state.refs);

  if (currentBranch) {
    newRefs.set(currentBranch, {
      name: currentBranch,
      commitHash: revertCommit.hash,
      type: 'branch',
    });
  }

  return {
    state: {
      ...state,
      commits: newCommits,
      refs: newRefs,
    },
    result: {
      success: true,
      output: `[${currentBranch || 'detached'} ${revertCommit.hash}] ${revertCommit.message}`,
    },
  };
}

function executeRestore(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: you must specify path(s) to restore',
      },
    };
  }

  const staged = args.includes('--staged');
  const paths = args.filter((arg) => !arg.startsWith('--'));

  if (staged) {
    // Restore from index
    const newIndex = state.index.filter((change) => !paths.includes(change.path));
    const restoredChanges = state.index.filter((change) => paths.includes(change.path));

    return {
      state: {
        ...state,
        index: newIndex,
        workingDir: [...state.workingDir, ...restoredChanges],
      },
      result: {
        success: true,
        output: `Unstaged ${restoredChanges.length} file(s)`,
      },
    };
  } else {
    // Discard working directory changes
    const newWorkingDir = state.workingDir.filter((change) => !paths.includes(change.path));

    return {
      state: {
        ...state,
        workingDir: newWorkingDir,
      },
      result: {
        success: true,
        output: `Discarded changes in ${paths.length} file(s)`,
      },
    };
  }
}

function executeStash(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  const action = args[0] || 'push';

  if (action === 'push' || action === 'save') {
    const message = args.slice(1).join(' ');
    return GitEngine.stashChanges(state, message);
  } else if (action === 'pop') {
    return GitEngine.popStash(state);
  } else if (action === 'list') {
    const list = state.stash.map((entry, i) => {
      return `stash@{${i}}: ${entry.message}`;
    });

    return {
      state,
      result: {
        success: true,
        output: list.join('\n'),
      },
    };
  }

  return {
    state,
    result: {
      success: false,
      output: '',
      error: `error: unknown subcommand: ${action}`,
    },
  };
}

function executeClean(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  const force = args.includes('-f') || args.includes('-fd');

  if (!force) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'fatal: clean.requireForce defaults to true and neither -i, -n, nor -f given',
      },
    };
  }

  const untracked = state.workingDir.filter((change) => change.status === 'added');

  return {
    state: {
      ...state,
      workingDir: state.workingDir.filter((change) => change.status !== 'added'),
    },
    result: {
      success: true,
      output: `Removed ${untracked.length} untracked file(s)`,
    },
  };
}

// Helper commands for demo purposes
function executeTouchFile(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length === 0) {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'touch: missing file operand',
      },
    };
  }

  const fileName = args[0];
  const newChange: FileChange = {
    path: fileName,
    status: 'added',
    content: '',
  };

  return {
    state: {
      ...state,
      workingDir: [...state.workingDir, newChange],
    },
    result: {
      success: true,
      output: `Created ${fileName}`,
    },
  };
}

function executeEcho(
  state: GitState,
  args: string[]
): { state: GitState; result: CommandResult } {
  if (args.length < 3 || args[args.length - 2] !== '>') {
    return {
      state,
      result: {
        success: false,
        output: '',
        error: 'usage: echo "content" > filename',
      },
    };
  }

  const fileName = args[args.length - 1];
  const content = args.slice(0, args.length - 2).join(' ').replace(/^["']|["']$/g, '');

  const existingIndex = state.workingDir.findIndex((c) => c.path === fileName);
  let newWorkingDir = [...state.workingDir];

  if (existingIndex >= 0) {
    newWorkingDir[existingIndex] = {
      path: fileName,
      status: 'modified',
      content,
    };
  } else {
    newWorkingDir.push({
      path: fileName,
      status: 'added',
      content,
    });
  }

  return {
    state: {
      ...state,
      workingDir: newWorkingDir,
    },
    result: {
      success: true,
      output: '',
    },
  };
}
