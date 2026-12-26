import * as Tabs from '@radix-ui/react-tabs';
import { motion } from 'motion/react';

const TABS = { impact: 'Impact', services: 'Services', links: 'Links', summary: 'Summary' };

// The panel next to the graph. `children` has the content of each tab:
// { impact, services, links, summary }.
export function Inspector({ tab, onTabChange, children }) {
  return (
    <Tabs.Root className="inspector" value={tab} onValueChange={onTabChange}>
      <Tabs.List className="tabs" aria-label="Project details">
        {Object.entries(TABS).map(([value, label]) => (
          <Tabs.Trigger key={value} value={value} className="tab">
            {label}
            {/* The same layoutId makes the line slide from tab to tab. */}
            {value === tab && <motion.span layoutId="tab-line" className="tab-line" />}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {Object.keys(TABS).map((value) => (
        <Tabs.Content key={value} value={value} className="tab-content">
          {children[value]}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
