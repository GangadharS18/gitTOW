import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { useGitStore } from '../../store/gitStore';
import { motion, AnimatePresence } from 'framer-motion';

export default function Terminal() {
  const [input, setInput] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);

  const { terminal, executeCommand, navigateHistory, gitState } = useGitStore();

  // Auto-scroll to bottom when new output appears
  useEffect(() => {
    if (terminalRef.current && !isCollapsed) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [terminal, isCollapsed]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (input.trim()) {
        executeCommand(input);
        setInput('');
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const historyCommand = navigateHistory('up');
      setInput(historyCommand);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const historyCommand = navigateHistory('down');
      setInput(historyCommand);
    }
  };

  const currentBranch = gitState.HEAD && gitState.refs.get(gitState.HEAD)?.type === 'branch' 
    ? gitState.HEAD 
    : null;

  const prompt = gitState.initialized 
    ? `git:(${currentBranch || `detached@${gitState.HEAD?.substring(0, 7)}`})` 
    : 'git:(uninitialized)';

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed bottom-0 left-0 right-0 z-50"
    >
      {/* Toggle Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -top-8 right-4 px-4 py-1 bg-cyber-surface border border-cyber-primary/30 
                   text-cyber-primary text-sm rounded-t-lg hover:bg-cyber-primary/10 transition-colors"
      >
        {isCollapsed ? '▲ Terminal' : '▼ Terminal'}
      </button>

      <AnimatePresence>
        {!isCollapsed && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: '300px' }}
            exit={{ height: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-cyber-bg border-t-2 border-cyber-primary/50 terminal-shadow overflow-hidden"
          >
            {/* Terminal Output */}
            <div
              ref={terminalRef}
              className="h-[250px] overflow-y-auto overflow-x-hidden p-4 space-y-1"
            >
              {terminal.map((line) => (
                <div key={line.id} className="font-mono text-sm">
                  {line.type === 'command' && (
                    <div className="flex items-center space-x-2">
                      <span className="text-cyber-primary">{prompt}</span>
                      <span className="text-cyber-secondary">$</span>
                      <span className="text-cyber-text">{line.content}</span>
                    </div>
                  )}
                  {line.type === 'output' && (
                    <div className="text-cyber-text/90 whitespace-pre-wrap pl-4">
                      {line.content}
                    </div>
                  )}
                  {line.type === 'error' && (
                    <div className="text-cyber-accent whitespace-pre-wrap pl-4">
                      {line.content}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Input Area */}
            <div className="h-[50px] border-t border-cyber-primary/20 bg-cyber-surface px-4 flex items-center space-x-2">
              <span className="text-cyber-primary font-mono text-sm">{prompt}</span>
              <span className="text-cyber-secondary font-mono text-sm">$</span>
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                className="flex-1 bg-transparent border-none outline-none text-cyber-text 
                           font-mono text-sm placeholder-cyber-muted"
                placeholder="Type 'help' for available commands..."
                autoFocus
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
