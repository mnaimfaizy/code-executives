import { describe, expect, it } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { learningModuleConfigs } from '../../constants/moduleNavigation';
import { pageSeo } from '../../constants/pageSeo';
import { PageSEO } from './PageSEO';

/** The modules whose page renders an SEO component itself */
const OWN_SEO = ['/javascript', '/git', '/datastructures', '/auth', '/database'];

describe('PageSEO', () => {
  it('has a title and a description for every module without an SEO component of its own', () => {
    const paths = Object.values(learningModuleConfigs).map((module) => module.path);
    for (const path of paths) {
      expect(path in pageSeo, path).toBe(!OWN_SEO.includes(path));
    }
  });

  it('sets the browser title, also for an address that ends in a slash', async () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/rxjs/?section=Subjects']}>
          <PageSEO />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => expect(document.title).toBe(`${pageSeo['/rxjs'].title} | Code Executives`));
  });
});
