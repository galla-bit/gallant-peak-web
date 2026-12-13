import {describe, expect, it} from 'vitest';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import App from './App';

describe('Phase 1 public contact', () => {
  it('renders the confirmed business email and a usable mailto link', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/contact']}><App /></MemoryRouter>,
    );
    expect(html).toContain('gallantpeak26@gmail.com');
    expect(html).toContain('href="mailto:gallantpeak26@gmail.com?subject=Gallant%20Peak%20enquiry"');
    expect(html).toContain('EMAIL GALLANT PEAK');
    expect(html).toContain('Online checkout is not available yet.');
    expect(html).not.toContain('CONTACT ENDPOINT');
  });
});

describe('Phase 1 collectibles catalogue', () => {
  it('shows owner stock as enquiry-only, without live checkout claims', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/shop']}><App /></MemoryRouter>,
    );
    expect(html).toContain('Pokémon 30th Celebrations Elite Trainer Box');
    expect(html).toContain('Pokémon Delta Reign Booster Bundle');
    expect(html).toContain('Santa Cruz × Pokémon Skateboard');
    expect(html).toContain('NZ$650 each');
    expect(html).toContain('Listed quantity: 6');
    expect(html).toContain('NO ONLINE CHECKOUT OR LIVE STOCK CONFIRMATION');
    expect(html).toContain('mailto:gallantpeak26@gmail.com?subject=');
    expect(html).not.toContain('REVIEW BUILD · COMMERCE CONNECTION IN PROGRESS');
  });
});
