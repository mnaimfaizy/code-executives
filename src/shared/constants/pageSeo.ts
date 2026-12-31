interface PageSeo {
  title: string;
  description: string;
}

/**
 * The browser title and the description, for search results and shared links, of each page that
 * doesn't render an `SEO` component of its own. Keyed by path.
 */
export const pageSeo: Record<string, PageSeo> = {
  '/about': {
    title: 'About',
    description:
      'What Code Executives is, what its modules cover, and how to use the drawings, the Playground and the quizzes.',
  },
  '/progress': {
    title: 'Your Progress',
    description:
      'The exercises, quizzes and milestones you have reached on Code Executives, kept in this browser.',
  },
  '/rxjs': {
    title: 'RxJS & Reactive Programming',
    description:
      'Learn RxJS with interactive marble diagrams: observables, operators, subjects, error handling and real-world examples.',
  },
  '/react': {
    title: 'React Internals',
    description:
      'See how React works inside: JSX, the virtual DOM, reconciliation, state and props, hooks and the React Compiler, in interactive drawings.',
  },
  '/nextjs': {
    title: 'Next.js Architecture',
    description:
      'Explore Next.js with interactive drawings: routing, rendering strategies, server and client components, data fetching, middleware and performance.',
  },
  '/bigo': {
    title: 'Big-O Notation',
    description:
      'Understand algorithm complexity with interactive charts: common complexities, algorithm analysis, real-world cases and coding challenges.',
  },
  '/python': {
    title: 'Python Internals',
    description:
      'See how Python runs your code: the execution model, memory management, the GIL, generators, decorators and Python for machine learning.',
  },
  '/systemdesign': {
    title: 'System Design',
    description:
      'Learn system design with interactive drawings: architecture patterns, distributed systems, the CAP theorem, scaling strategies and case studies.',
  },
  '/typescript': {
    title: 'TypeScript & Its Type System',
    description:
      'Learn TypeScript step by step: the type system, classes and inheritance, generics, decorators, type guards and advanced types.',
  },
  '/ai': {
    title: 'AI Fundamentals',
    description:
      'Learn machine learning from scratch: neural networks, loss functions, gradient descent, backpropagation, word embeddings and RAG pipelines.',
  },
  '/nodejs': {
    title: 'Node.js Internals',
    description:
      'See how Node.js works inside: the event loop, streams and buffers, scaling, memory management, module systems and frameworks.',
  },
  '/devops': {
    title: 'DevOps & Cloud',
    description:
      'Explore CI/CD pipelines, cloud service models, containers, infrastructure and observability with interactive drawings.',
  },
  '/backend': {
    title: 'Backend Architecture',
    description:
      'Learn backend architecture: the request lifecycle, API design, database theory, real-time communication, resilience and observability.',
  },
};
