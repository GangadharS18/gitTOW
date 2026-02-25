import { useState } from 'react';
import { motion } from 'framer-motion';
import type { GraphNode as GraphNodeType } from '../../types/git.types';

interface Props {
  node: GraphNodeType;
}

export default function GraphNode({ node }: Props) {
  const [showTooltip, setShowTooltip] = useState(false);

  const { commit, x, y, refs, isHead, isDetached } = node;

  // Determine node color
  const getNodeColor = () => {
    if (isDetached) return '#FF006E'; // Detached HEAD - red/pink
    if (isHead) return '#00FF9F'; // Current HEAD - primary green
    return '#00D9FF'; // Other commits - secondary blue
  };

  const nodeColor = getNodeColor();

  return (
    <g>
      {/* Commit Circle */}
      <motion.circle
        cx={x}
        cy={y}
        r={20}
        fill={nodeColor}
        stroke={nodeColor}
        strokeWidth={2}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0, opacity: 0 }}
        transition={{ duration: 0.3, type: 'spring' }}
        className="cursor-pointer"
        style={{
          filter: isHead ? 'drop-shadow(0 0 10px currentColor)' : 'none',
        }}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      />

      {/* Inner circle for contrast */}
      <motion.circle
        cx={x}
        cy={y}
        r={14}
        fill="#0F111A"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      />

      {/* Commit hash (short) */}
      <text
        x={x}
        y={y + 4}
        textAnchor="middle"
        fill={nodeColor}
        fontSize="10"
        fontFamily="monospace"
        fontWeight="bold"
      >
        {commit.hash.substring(0, 4)}
      </text>

      {/* Branch/Tag refs */}
      {refs.length > 0 && (
        <g>
          {refs.map((ref, index) => {
            const refY = y - 35 - index * 22;
            const refWidth = ref.length * 7 + 16;

            return (
              <g key={ref}>
                {/* Connector line */}
                <line
                  x1={x}
                  y1={y - 20}
                  x2={x}
                  y2={refY + 16}
                  stroke={nodeColor}
                  strokeWidth={1}
                  strokeOpacity={0.5}
                />

                {/* Ref box */}
                <motion.rect
                  x={x - refWidth / 2}
                  y={refY}
                  width={refWidth}
                  height={18}
                  rx={4}
                  fill="#1A1D2E"
                  stroke={nodeColor}
                  strokeWidth={1.5}
                  initial={{ scale: 0, y: y - 20 }}
                  animate={{ scale: 1, y: refY }}
                  transition={{ duration: 0.4, delay: 0.2 + index * 0.1 }}
                />

                {/* Ref text */}
                <text
                  x={x}
                  y={refY + 13}
                  textAnchor="middle"
                  fill={nodeColor}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  {ref}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* HEAD indicator (arrow) */}
      {isHead && (
        <motion.g
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.3 }}
        >
          <polygon
            points={`${x},${y + 30} ${x - 8},${y + 42} ${x + 8},${y + 42}`}
            fill={isDetached ? '#FF006E' : '#00FF9F'}
          />
          <text
            x={x}
            y={y + 58}
            textAnchor="middle"
            fill={isDetached ? '#FF006E' : '#00FF9F'}
            fontSize="10"
            fontFamily="monospace"
            fontWeight="bold"
          >
            HEAD
          </text>
        </motion.g>
      )}

      {/* Tooltip */}
      {showTooltip && (
        <motion.g
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          <rect
            x={x + 30}
            y={y - 40}
            width={250}
            height={80}
            rx={6}
            fill="#1A1D2E"
            stroke={nodeColor}
            strokeWidth={2}
            opacity={0.95}
          />
          <text
            x={x + 40}
            y={y - 20}
            fill="#00FF9F"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="bold"
          >
            {commit.hash}
          </text>
          <text
            x={x + 40}
            y={y - 5}
            fill="#E0E0E0"
            fontSize="11"
            fontFamily="monospace"
          >
            {commit.message.substring(0, 30)}
            {commit.message.length > 30 ? '...' : ''}
          </text>
          <text
            x={x + 40}
            y={y + 10}
            fill="#6B7280"
            fontSize="10"
            fontFamily="monospace"
          >
            {commit.author}
          </text>
          <text
            x={x + 40}
            y={y + 24}
            fill="#6B7280"
            fontSize="9"
            fontFamily="monospace"
          >
            {new Date(commit.timestamp).toLocaleString()}
          </text>
        </motion.g>
      )}
    </g>
  );
}
