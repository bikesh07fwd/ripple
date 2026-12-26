import { CreditCard, Search } from 'lucide-react';
import { siRedis } from 'simple-icons';
import { describe, expect, it } from 'vitest';
import { getServiceIcon } from '../src/utils/serviceIcons.js';

describe('getServiceIcon', () => {
  it('finds the logo of a known product inside a longer name', () => {
    expect(getServiceIcon('Session-Redis').logo.path).toBe(siRedis.path);
  });

  it('uses a general icon for other services', () => {
    expect(getServiceIcon('payments').Icon).toBe(CreditCard);
    expect(getServiceIcon('catalog').Icon).toBe(Search); // not the "log" icon
  });

  it('makes a black logo light, because the page is dark', () => {
    expect(getServiceIcon('vercel').logo.color).toBe('#dfecf0');
  });
});
