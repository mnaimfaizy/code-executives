import React from 'react';
import { useLocation } from 'react-router-dom';
import { pageSeo } from '../../constants/pageSeo';
import { SEO } from './SEO';

/** The title and description of the pages listed in `pageSeo`. Other pages bring their own. */
export const PageSEO: React.FC = () => {
  const path = useLocation().pathname.replace(/\/+$/, '');
  const seo = pageSeo[path];
  if (!seo) return null;

  return <SEO title={seo.title} description={seo.description} canonicalPath={path} />;
};
