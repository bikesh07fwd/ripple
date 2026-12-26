import { useMemo } from 'react';
import { layoutGraph, NODE_HEIGHT, NODE_WIDTH } from '../utils/layoutGraph.js';
import { buildLinkPath } from '../utils/linkPath.js';
import { ServiceIcon } from './ServiceIcon.jsx';

const MARGIN = 24;

/**
 * A graph as a picture, without zoom or clicks. Used on the project cards, in
 * the import preview and on the login page.
 *
 * `compact` shows only the logos, for very small pictures.
 * `statuses` is optional: { serviceId: { status, hop } }. See the CSS for `--hop`.
 */
export function MiniGraph({ services, dependencies, statuses = {}, compact, label }) {
  const { positions, bends } = useMemo(
    () => layoutGraph(services, dependencies),
    [services, dependencies],
  );

  const all = Object.values(positions);
  const left = Math.min(...all.map(({ x }) => x)) - MARGIN;
  const top = Math.min(...all.map(({ y }) => y)) - MARGIN;
  const width = Math.max(...all.map(({ x }) => x)) + NODE_WIDTH + MARGIN - left;
  const height = Math.max(...all.map(({ y }) => y)) + NODE_HEIGHT + MARGIN - top;

  const stateOf = (id) => ({
    className: statuses[id] ? `is-${statuses[id].status}` : '',
    style: { '--hop': statuses[id]?.hop ?? 0 },
  });

  return (
    <svg className="mini" viewBox={`${left} ${top} ${width} ${height}`} role="img" aria-label={label}>
      {dependencies.map(({ id, source, target, type }) => {
        const start = { x: positions[source].x + NODE_WIDTH, y: positions[source].y + NODE_HEIGHT / 2 };
        const end = { x: positions[target].x, y: positions[target].y + NODE_HEIGHT / 2 };
        // The failure came through this link if both ends are affected.
        const { className, style } = statuses[target] ? stateOf(source) : { className: '' };
        return (
          <path
            key={id}
            d={buildLinkPath([start, ...bends[id], end])}
            className={`mini-link ${type === 'soft' ? 'mini-link-soft' : ''} ${className}`}
            style={style}
          />
        );
      })}
      {services.map(({ id, name }) => {
        const { className, style } = stateOf(id);
        return (
          <g
            key={id}
            transform={`translate(${positions[id].x} ${positions[id].y})`}
            className={`mini-node ${className}`}
            style={style}
          >
            <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="12" />
            {compact ? (
              <ServiceIcon name={name} size={36} x={(NODE_WIDTH - 36) / 2} y={(NODE_HEIGHT - 36) / 2} />
            ) : (
              <>
                <ServiceIcon name={name} size={24} x={14} y={16} />
                <text x="48" y="34">{name.length > 14 ? `${name.slice(0, 13)}…` : name}</text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
