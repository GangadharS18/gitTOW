import { useMemo, useState, useRef, type WheelEvent, type MouseEvent } from 'react';
import { motion } from 'framer-motion';
import { useGitStore } from '../../store/gitStore';
import type { GraphNode as GraphNodeType } from '../../types/git.types';
import GraphNode from './GraphNode';

export default function GitGraph() {
  const { getGraphData } = useGitStore();
  const { nodes, edges } = getGraphData();

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const layoutedNodes = useMemo(() => {
    if (nodes.length === 0) return [];

    const depths = new Map<string, number>();
    const childrenMap = new Map<string, Set<string>>();

    nodes.forEach((node) => {
      childrenMap.set(node.commit.hash, new Set());
    });

    edges.forEach((edge) => {
      const children = childrenMap.get(edge.to);
      if (children) {
        children.add(edge.from);
      }
    });

    const queue: { hash:string; depth: number }[] = [];
    
    nodes.forEach((node) => {
      if (node.commit.parentHashes.length === 0) {
        queue.push({ hash: node.commit.hash, depth:  0 });
        depths.set(node.commit.hash, 0);
      }
    });

    while (queue.length > 0) {
      const { hash, depth } = queue.shift()!;
      const children = childrenMap.get(hash);

      children?.forEach((childHash) => {
        const currentDepth = depths.get(childHash) ?? Infinity;
        const newDepth = depth + 1;

        if (newDepth < currentDepth) {
          depths.set(childHash, newDepth);
          queue.push({ hash: childHash, depth: newDepth });
        }
      });
    }

    const layers = new Map<number, GraphNodeType[]>();
    nodes.forEach((node) => {
      const depth = depths.get(node.commit.hash) ?? 0;
      if (!layers.has(depth)) {
        layers.set(depth, []);
      }
      layers.get(depth)!.push(node);
    });

    const LAYER_HEIGHT = 120;
    const NODE_SPACING = 200;
    const positioned: (GraphNodeType & { x: number; y: number })[] = [];

    const maxDepth = Math.max(...Array.from(depths.values()));

    layers.forEach((layerNodes, depth) => {
      const y = (maxDepth - depth) * LAYER_HEIGHT + 100;
      const startX = 800;

      layerNodes.forEach((node, index) => {
        positioned.push({
          ...node,
          x: startX + index * NODE_SPACING,
          y,
        });
      });
    });

    return positioned;
  }, [nodes, edges]);

  const edgePaths = useMemo(() => {
    return edges.map((edge) => {
      const fromNode = layoutedNodes.find((n) => n.commit.hash === edge.from);
      const toNode = layoutedNodes.find((n) => n.commit.hash === edge.to);

      if (!fromNode || !toNode) return null;

      const x1 = fromNode.x;
      const y1 = fromNode.y;
      const x2 = toNode.x;
      const y2 = toNode.y;

      const midY = (y1 + y2) / 2;

      return {
        id: `${edge.from}-${edge.to}`,
        path: `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`,
        isMerge: edge.isMerge,
      };
    }).filter(Boolean);
  }, [edges, layoutedNodes]);

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.min(Math.max(0.3, zoom * delta), 3);
    setZoom(newZoom);
  };

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  if (layoutedNodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-cyber-primary text-6xl mb-4 glow-text">◇</div>
          <p className="text-cyber-text text-lg">No commits yet</p>
          <p className="text-cyber-muted text-sm mt-2">Initialize a repository to get started</p>
        </div>
      </div>
    );
  }

  const maxX = Math.max(...layoutedNodes.map((n) => n.x));
  const maxY = Math.max(...layoutedNodes.map((n) => n.y));
  const minX = Math.min(...layoutedNodes.map((n) => n.x));
  const minY = Math.min(...layoutedNodes.map((n) => n.y));

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-gradient-to-br from-cyber-bg via-cyber-bg to-cyber-surface"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
    >
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 bg-cyber-surface/90 p-2 rounded-lg border border-cyber-primary/30">
        <button
          onClick={() => setZoom(Math.min(zoom * 1.2, 3))}
          className="px-3 py-1 bg-cyber-primary/20 text-cyber-primary rounded hover:bg-cyber-primary/30 transition-colors font-mono text-sm"
          title="Zoom In"
        >
          +
        </button>
        <div className="text-cyber-text text-xs text-center font-mono">
          {Math.round(zoom * 100)}%
        </div>
        <button
          onClick={() => setZoom(Math.max(zoom * 0.8, 0.3))}
          className="px-3 py-1 bg-cyber-primary/20 text-cyber-primary rounded hover:bg-cyber-primary/30 transition-colors font-mono text-sm"
          title="Zoom Out"
        >
          −
        </button>
        <button
          onClick={handleReset}
          className="px-3 py-1 bg-cyber-accent/20 text-cyber-accent rounded hover:bg-cyber-accent/30 transition-colors font-mono text-xs"
          title="Reset View"
        >
          ⟲
        </button>
      </div>

      <div className="absolute top-4 right-4 z-10 bg-cyber-surface/90 px-3 py-2 rounded-lg border border-cyber-primary/30 text-cyber-muted text-xs font-mono">
        <div>🖱️ Drag to pan</div>
        <div>🔍 Scroll to zoom</div>
      </div>

      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          transition: isDragging ? 'none' : 'transform 0.1s ease-out',
        }}
      >
        <svg
          width={Math.max(maxX - minX + 800, 2000)}
          height={Math.max(maxY - minY + 400, 1000)}
          className="pointer-events-none"
        >
          <defs>
            <pattern
              id="grid"
              width="40"
              height="40"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="rgba(0, 255, 159, 0.05)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />

          <g>
            {edgePaths.map((edge) => (
              <motion.path
                key={edge!.id}
                d={edge!.path}
                stroke={edge!.isMerge ? '#00D9FF' : '#00FF9F'}
                strokeWidth={edge!.isMerge ? 3 : 2}
                fill="none"
                strokeOpacity={0.6}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.6 }}
                transition={{ duration: 0.5 }}
              />
            ))}
          </g>

          <g className="pointer-events-auto">
            {layoutedNodes.map((node) => (
              <GraphNode key={node.commit.hash} node={node} />
            ))}
          </g>
        </svg>
      </div>
    </div>
  );
}
