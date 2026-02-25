import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGitStore } from '../../store/gitStore';

export default function StateInspector() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'staging' | 'working' | 'stash'>('staging');
  
  const { gitState } = useGitStore();

  if (!gitState.initialized) {
    return null;
  }

  const tabClass = (tab: typeof activeTab) =>
    `px-4 py-2 text-sm font-mono transition-colors ${
      activeTab === tab
        ? 'text-cyber-primary border-b-2 border-cyber-primary'
        : 'text-cyber-muted hover:text-cyber-text'
    }`;

  return (
    <>
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="fixed bg-cyber-surface border border-cyber-primary/30 
                   text-cyber-primary text-sm rounded-l-lg hover:bg-cyber-primary/10 transition-all z-50 px-2 py-4"
        style={{ 
          top: '5rem',
          right: isCollapsed ? '0' : '20rem',
          transition: 'right 0.3s ease-in-out'
        }}
      >
        {isCollapsed ? '◀' : '▶'}
      </button>

      <AnimatePresence mode="wait">
        {!isCollapsed && (
          <motion.div
            key="panel"
            initial={{ x: 320 }}
            animate={{ x: 0 }}
            exit={{ x: 320 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="fixed right-0 top-0 bottom-0 h-full w-80 bg-cyber-surface/95 border-l-2 border-cyber-primary/30 flex flex-col z-40"
          >
            <div className="p-4 border-b border-cyber-primary/20">
              <h2 className="text-lg font-bold text-cyber-primary glow-text">
                State Inspector
              </h2>
            </div>

            <div className="flex border-b border-cyber-primary/20">
              <button onClick={() => setActiveTab('staging')} className={tabClass('staging')}>
                Staging ({gitState.index.length})
              </button>
              <button onClick={() => setActiveTab('working')} className={tabClass('working')}>
                Working ({gitState.workingDir.length})
              </button>
              <button onClick={() => setActiveTab('stash')} className={tabClass('stash')}>
                Stash ({gitState.stash.length})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {activeTab === 'staging' && (
                <div className="space-y-2">
                  {gitState.index.length === 0 ? (
                    <p className="text-cyber-muted text-sm italic">No staged changes</p>
                  ) : (
                    gitState.index.map((change, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="p-2 bg-cyber-bg rounded border border-cyber-primary/20"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-cyber-text font-mono text-sm truncate">
                            {change.path}
                          </span>
                          <span
                            className={`text-xs px-2 py-1 rounded ${
                              change.status === 'added'
                                ? 'bg-cyber-primary/20 text-cyber-primary'
                                : change.status === 'modified'
                                ? 'bg-cyber-secondary/20 text-cyber-secondary'
                                : 'bg-cyber-accent/20 text-cyber-accent'
                            }`}
                          >
                            {change.status}
                          </span>
                        </div>
                        {change.content && (
                          <div className="mt-1 text-xs text-cyber-muted font-mono truncate">
                            {change.content.substring(0, 40)}...
                          </div>
                        )}
                      </motion.div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'working' && (
                <div className="space-y-2">
                  {gitState.workingDir.length === 0 ? (
                    <p className="text-cyber-muted text-sm italic">No unstaged changes</p>
                  ) : (
                    gitState.workingDir.map((change, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="p-2 bg-cyber-bg rounded border border-cyber-secondary/20"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-cyber-text font-mono text-sm truncate">
                            {change.path}
                          </span>
                          <span
                            className={`text-xs px-2 py-1 rounded ${
                              change.status === 'added'
                                ? 'bg-cyber-primary/20 text-cyber-primary'
                                : change.status === 'modified'
                                ? 'bg-cyber-secondary/20 text-cyber-secondary'
                                : 'bg-cyber-accent/20 text-cyber-accent'
                            }`}
                          >
                            {change.status}
                          </span>
                        </div>
                        {change.content && (
                          <div className="mt-1 text-xs text-cyber-muted font-mono truncate">
                            {change.content.substring(0, 40)}...
                          </div>
                        )}
                      </motion.div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'stash' && (
                <div className="space-y-2">
                  {gitState.stash.length === 0 ? (
                    <p className="text-cyber-muted text-sm italic">No stashed changes</p>
                  ) : (
                    gitState.stash.map((entry, i) => (
                      <motion.div
                        key={entry.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="p-3 bg-cyber-bg rounded border border-cyber-accent/20"
                      >
                        <div className="text-cyber-accent text-xs font-mono mb-1">
                          stash@{'{' + i + '}'}
                        </div>
                        <div className="text-cyber-text text-sm font-mono mb-2">
                          {entry.message}
                        </div>
                        <div className="text-cyber-muted text-xs">
                          {entry.changes.length} change(s)
                        </div>
                        <div className="text-cyber-muted text-xs mt-1">
                          {new Date(entry.timestamp).toLocaleString()}
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
