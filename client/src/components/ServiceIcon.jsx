import { getServiceIcon } from '../utils/serviceIcons.js';

// The logo or icon of a service. Decorative, because the name is always next to it.
export function ServiceIcon({ name, size = 20, ...position }) {
  const { logo, Icon } = getServiceIcon(name);
  if (Icon) return <Icon width={size} height={size} strokeWidth={1.75} aria-hidden="true" {...position} />;

  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" {...position}>
      <path d={logo.path} fill={logo.color} />
    </svg>
  );
}
