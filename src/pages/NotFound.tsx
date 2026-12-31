import React from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../shared/components/SEO/SEO';

/** Shown for every address that no page has. */
const NotFound: React.FC = () => (
  <>
    <SEO
      title="Page not found"
      description="There is no page at this address on Code Executives."
      robots="noindex"
    />
    <section className="space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Page not found</h1>
      <p className="text-gray-700">
        There is no page at this address. It may have a typing mistake in it, or the page may have
        moved.
      </p>
      <Link
        to="/"
        className="inline-block rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white transition-colors hover:bg-indigo-700"
      >
        Go to the home page
      </Link>
    </section>
  </>
);

export default NotFound;
