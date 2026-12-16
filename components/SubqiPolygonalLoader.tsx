import React from 'react';

interface SubqiPolygonalLoaderProps {
  label?: string;
  compact?: boolean;
}

/**
 * Architectural polygonal beating-heart wireframe loader matching Subqi Studio's
 * geometric dot-and-line background DNA.
 */
export const SubqiPolygonalLoader: React.FC<SubqiPolygonalLoaderProps> = ({
  label = 'Loading',
  compact = false,
}) => {
  // Geometric low-poly heart vertices (viewBox 0 0 120 110)
  const nodes: Array<[number, number]> = [
    [60, 32], // 0: center top notch
    [36, 16], // 1: left upper lobe
    [84, 16], // 2: right upper lobe
    [16, 36], // 3: far left
    [104, 36], // 4: far right
    [60, 56], // 5: core center
    [34, 62], // 6: mid left
    [86, 62], // 7: mid right
    [60, 96], // 8: bottom apex
  ];

  const edges: Array<[number, number]> = [
    // Outer polygonal heart contour
    [0, 1], [1, 3], [3, 6], [6, 8],
    [0, 2], [2, 4], [4, 7], [7, 8],
    // Internal triangulation facets
    [0, 5], [1, 5], [2, 5], [3, 5], [4, 5],
    [6, 5], [7, 5], [5, 8],
    [1, 6], [2, 7],
  ];

  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 select-none ${
        compact ? 'py-10' : 'min-h-[42vh] py-20'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="subqi-poly-heart relative flex items-center justify-center">
        <svg
          width={compact ? 56 : 76}
          height={compact ? 52 : 70}
          viewBox="0 0 120 110"
          fill="none"
          aria-hidden="true"
          className="overflow-visible"
        >
          {/* Polygonal wireframe edges */}
          <g stroke="currentColor" strokeWidth="1" className="text-[var(--ink)]/30">
            {edges.map(([a, b], idx) => (
              <line
                key={idx}
                x1={nodes[a][0]}
                y1={nodes[a][1]}
                x2={nodes[b][0]}
                y2={nodes[b][1]}
                className={a === 5 || b === 5 ? 'text-[var(--accent)]/55' : undefined}
                stroke="currentColor"
              />
            ))}
          </g>

          {/* Vertex dots */}
          {nodes.map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={idx === 5 ? 3 : 2.1}
              fill="currentColor"
              className={
                idx === 5 || idx === 0 || idx === 8
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--ink)]/75'
              }
            />
          ))}
        </svg>
      </div>

      {label && (
        <span className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-[var(--ink-muted)]">
          {label}
        </span>
      )}
    </div>
  );
};

export default SubqiPolygonalLoader;
