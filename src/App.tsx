import GitGraph from './components/Graph/GitGraph';
import Terminal from './components/Terminal/Terminal';
import StateInspector from './components/StateInspector/StateInspector';

function App() {
  return (
    <div className="h-screen w-screen overflow-hidden bg-cyber-bg text-cyber-text font-mono">
      <header className="h-16 bg-cyber-surface border-b-2 border-cyber-primary/50 flex items-center justify-between px-6">
        <div className="flex items-center space-x-4">
          <div className="text-2xl font-bold text-cyber-primary glow-text">◇</div>
          <h1 className="text-xl font-bold text-cyber-primary">
            gitTOW
          </h1>
        </div>
        <div className="text-sm text-cyber-muted">
          Interactive Git DAG Explorer
        </div>
      </header>
      <div className="h-[calc(100vh-8rem)] flex">
        <div className="flex-1 relative">
          <GitGraph />
        </div>
        <StateInspector />
      </div>
      <Terminal />
      
      <footer className="h-16 bg-cyber-surface border-t-2 border-cyber-primary/50 flex items-center justify-center px-6 relative z-30">
        <div className="flex items-center space-x-4 text-sm">
          <span className="text-cyber-muted">Created by</span>
          <a 
            href="https://github.com/Shreyas8905" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-cyber-primary hover:text-cyber-secondary transition-colors glow-text font-semibold"
          >
            Shreyas
          </a>
          <span className="text-cyber-muted">•</span>
          <a 
            href="https://github.com/Shreyas8905/gitTOW" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-cyber-secondary hover:text-cyber-primary transition-colors flex items-center space-x-1"
          >
            <span>⭐</span>
            <span>Star on GitHub</span>
          </a>
        </div>
      </footer>
    </div>
  );
}

export default App;
