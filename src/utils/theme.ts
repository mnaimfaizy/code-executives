// src/utils/theme.ts
// Shared theme system for consistent design across all sections

export const theme = {
  // Color schemes for different sections
  colors: {
    rxjs: {
      primary: 'purple',
      secondary: 'violet',
      accent: 'indigo',
      gradient: 'from-purple-50 via-white to-violet-50',
      border: 'purple-100',
      shadow: 'purple-200',
    },
    git: {
      primary: 'orange',
      secondary: 'red',
      accent: 'pink',
      gradient: 'from-orange-50 via-red-50 to-pink-50',
      border: 'orange-200',
      shadow: 'orange-200',
    },
    javascript: {
      primary: 'indigo',
      secondary: 'purple',
      accent: 'blue',
      gradient: 'from-indigo-50 via-white to-purple-50',
      border: 'indigo-100',
      shadow: 'indigo-200',
    },
    datastructures: {
      primary: 'blue',
      secondary: 'indigo',
      accent: 'purple',
      gradient: 'from-blue-50 via-indigo-50 to-purple-50',
      border: 'blue-200',
      shadow: 'blue-200',
    },
    react: {
      primary: 'blue',
      secondary: 'indigo',
      accent: 'cyan',
      gradient: 'from-blue-50 via-white to-indigo-50',
      border: 'blue-100',
      shadow: 'blue-200',
    },
    nextjs: {
      primary: 'blue',
      secondary: 'indigo',
      accent: 'cyan',
      gradient: 'from-blue-50 via-white to-indigo-50',
      border: 'blue-100',
      shadow: 'blue-200',
    },
    bigo: {
      primary: 'emerald',
      secondary: 'teal',
      accent: 'cyan',
      gradient: 'from-emerald-50 via-white to-teal-50',
      border: 'emerald-100',
      shadow: 'emerald-200',
    },
    python: {
      primary: 'blue',
      secondary: 'indigo',
      accent: 'cyan',
      gradient: 'from-blue-50 via-indigo-50 to-cyan-50',
      border: 'blue-100',
      shadow: 'blue-200',
    },
    systemdesign: {
      primary: 'blue',
      secondary: 'indigo',
      accent: 'purple',
      gradient: 'from-blue-50 via-indigo-50 to-purple-50',
      border: 'blue-100',
      shadow: 'blue-200',
    },
    typescript: {
      primary: 'indigo',
      secondary: 'purple',
      accent: 'blue',
      gradient: 'from-indigo-50 via-white to-purple-50',
      border: 'indigo-100',
      shadow: 'indigo-200',
    },
    ai: {
      primary: 'rose',
      secondary: 'fuchsia',
      accent: 'violet',
      gradient: 'from-rose-50 via-fuchsia-50 to-violet-50',
      border: 'rose-200',
      shadow: 'rose-200',
    },
    nodejs: {
      primary: 'green',
      secondary: 'emerald',
      accent: 'lime',
      gradient: 'from-green-50 via-white to-emerald-50',
      border: 'green-100',
      shadow: 'green-200',
    },
    devops: {
      primary: 'sky',
      secondary: 'cyan',
      accent: 'teal',
      gradient: 'from-sky-50 via-white to-cyan-50',
      border: 'sky-100',
      shadow: 'sky-200',
    },
    auth: {
      primary: 'amber',
      secondary: 'orange',
      accent: 'yellow',
      gradient: 'from-amber-50 via-white to-orange-50',
      border: 'amber-100',
      shadow: 'amber-200',
    },
    backend: {
      primary: 'slate',
      secondary: 'zinc',
      accent: 'stone',
      gradient: 'from-slate-50 via-white to-zinc-50',
      border: 'slate-200',
      shadow: 'slate-200',
    },
    database: {
      primary: 'teal',
      secondary: 'cyan',
      accent: 'emerald',
      gradient: 'from-teal-50 via-white to-cyan-50',
      border: 'teal-100',
      shadow: 'teal-200',
    },
  },
  layout: {
    // Standard section layout with hero + content grid
    section: 'mb-8',
    hero: 'bg-gradient-to-br rounded-2xl p-8 mb-8 border shadow-lg',
    contentGrid: 'grid grid-cols-1 lg:grid-cols-3 gap-8',
    mainContent: 'lg:col-span-2 space-y-6',
    sidebar: 'space-y-6',
  },

  // Component patterns
  components: {
    // Card styles
    card: {
      base: 'bg-white rounded-xl border shadow-sm',
      padding: 'p-6',
      hover: 'hover:shadow-md transition-shadow',
    },

    // Button styles
    button: {
      base: 'px-4 py-2 rounded-lg font-medium transition-colors',
      primary: 'bg-blue-600 hover:bg-blue-700 text-white',
      secondary: 'bg-gray-200 hover:bg-gray-300 text-gray-900',
      outline: 'border border-gray-300 text-gray-700 hover:bg-gray-50',
    },

    // Navigation styles
    nav: {
      card: 'p-4 rounded-lg border hover:bg-gray-50 transition-colors group',
      title: 'font-semibold group-hover:text-blue-600 transition-colors',
      description: 'text-xs text-gray-600 mt-1',
      icon: 'w-8 h-8 rounded-lg flex items-center justify-center',
    },

    // Stats card
    stats: {
      container: 'grid grid-cols-1 md:grid-cols-3 gap-6 mb-8',
      card: 'text-center p-4 bg-white rounded-xl border shadow-sm',
      number: 'text-3xl font-bold mb-2',
      label: 'text-sm text-gray-600',
    },

    // Call-to-action section
    cta: {
      container: 'mt-8 bg-gradient-to-r rounded-2xl p-8 text-white',
      title: 'text-2xl font-bold mb-4',
      description: 'mb-6 max-w-2xl mx-auto',
      button:
        'bg-white px-8 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors inline-flex items-center space-x-2',
    },
  },

  // Typography
  typography: {
    h1: 'text-4xl font-bold mb-4',
    h2: 'text-3xl font-bold mb-6',
    h3: 'text-2xl font-bold mb-4',
    h4: 'text-xl font-bold mb-4',
    body: 'text-gray-700 leading-relaxed',
    caption: 'text-sm text-gray-600',
  },

  // Spacing utilities
  spacing: {
    section: 'mb-8',
    card: 'mb-6',
    element: 'mb-4',
  },
};

// Helper functions for theme application
export const getSectionTheme = (section: keyof typeof theme.colors) => theme.colors[section];

export const createCardClass = (variant: 'base' | 'hover' = 'base') =>
  `${theme.components.card.base} ${theme.components.card.padding} ${variant === 'hover' ? theme.components.card.hover : ''}`;

export const createButtonClass = (variant: 'primary' | 'secondary' | 'outline' = 'primary') =>
  `${theme.components.button.base} ${theme.components.button[variant]}`;

interface SchemeClasses {
  navCard: string;
  navIcon: string;
  statsCard: string;
  cta: string;
  text: string;
}

/**
 * The classes of each colour, written out: Tailwind can't see a class name built at runtime, and
 * a class it can't see gets no CSS.
 */
const schemeClasses: Record<string, SchemeClasses> = {
  amber: {
    navCard: 'border-amber-200 bg-amber-50 hover:bg-amber-100',
    navIcon: 'bg-amber-200',
    statsCard: 'border-amber-100',
    cta: 'from-amber-600 to-indigo-600',
    text: 'text-amber-600',
  },
  blue: {
    navCard: 'border-blue-200 bg-blue-50 hover:bg-blue-100',
    navIcon: 'bg-blue-200',
    statsCard: 'border-blue-100',
    cta: 'from-blue-600 to-indigo-600',
    text: 'text-blue-600',
  },
  cyan: {
    navCard: 'border-cyan-200 bg-cyan-50 hover:bg-cyan-100',
    navIcon: 'bg-cyan-200',
    statsCard: 'border-cyan-100',
    cta: 'from-cyan-600 to-indigo-600',
    text: 'text-cyan-600',
  },
  emerald: {
    navCard: 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100',
    navIcon: 'bg-emerald-200',
    statsCard: 'border-emerald-100',
    cta: 'from-emerald-600 to-indigo-600',
    text: 'text-emerald-600',
  },
  green: {
    navCard: 'border-green-200 bg-green-50 hover:bg-green-100',
    navIcon: 'bg-green-200',
    statsCard: 'border-green-100',
    cta: 'from-green-600 to-indigo-600',
    text: 'text-green-600',
  },
  indigo: {
    navCard: 'border-indigo-200 bg-indigo-50 hover:bg-indigo-100',
    navIcon: 'bg-indigo-200',
    statsCard: 'border-indigo-100',
    cta: 'from-indigo-600 to-purple-600',
    text: 'text-indigo-600',
  },
  orange: {
    navCard: 'border-orange-200 bg-orange-50 hover:bg-orange-100',
    navIcon: 'bg-orange-200',
    statsCard: 'border-orange-100',
    cta: 'from-orange-600 to-red-600',
    text: 'text-orange-600',
  },
  purple: {
    navCard: 'border-purple-200 bg-purple-50 hover:bg-purple-100',
    navIcon: 'bg-purple-200',
    statsCard: 'border-purple-100',
    cta: 'from-purple-600 to-violet-600',
    text: 'text-purple-600',
  },
  red: {
    navCard: 'border-red-200 bg-red-50 hover:bg-red-100',
    navIcon: 'bg-red-200',
    statsCard: 'border-red-100',
    cta: 'from-red-600 to-indigo-600',
    text: 'text-red-600',
  },
  rose: {
    navCard: 'border-rose-200 bg-rose-50 hover:bg-rose-100',
    navIcon: 'bg-rose-200',
    statsCard: 'border-rose-100',
    cta: 'from-rose-600 to-indigo-600',
    text: 'text-rose-600',
  },
  sky: {
    navCard: 'border-sky-200 bg-sky-50 hover:bg-sky-100',
    navIcon: 'bg-sky-200',
    statsCard: 'border-sky-100',
    cta: 'from-sky-600 to-indigo-600',
    text: 'text-sky-600',
  },
  slate: {
    navCard: 'border-slate-200 bg-slate-50 hover:bg-slate-100',
    navIcon: 'bg-slate-200',
    statsCard: 'border-slate-100',
    cta: 'from-slate-600 to-indigo-600',
    text: 'text-slate-600',
  },
  teal: {
    navCard: 'border-teal-200 bg-teal-50 hover:bg-teal-100',
    navIcon: 'bg-teal-200',
    statsCard: 'border-teal-100',
    cta: 'from-teal-600 to-indigo-600',
    text: 'text-teal-600',
  },
};

/**
 * The classes for a `colorScheme`: a Tailwind colour ('teal'), or a module id ('datastructures'),
 * which stands for that module's primary colour. Anything else gets blue, so that no card or
 * button ends up without a colour.
 */
export const getSchemeClasses = (colorScheme: string): SchemeClasses => {
  const moduleColors = theme.colors[colorScheme as keyof typeof theme.colors];
  return schemeClasses[moduleColors?.primary ?? colorScheme] ?? schemeClasses.blue;
};

export const createNavCardClass = (colorScheme: string) =>
  `${theme.components.nav.card} ${getSchemeClasses(colorScheme).navCard}`;

export const createStatsCardClass = (colorScheme: string) =>
  `${theme.components.stats.card} ${getSchemeClasses(colorScheme).statsCard}`;

export const createCTAClass = (colorScheme: string) =>
  `${theme.components.cta.container} ${getSchemeClasses(colorScheme).cta}`;

// Pre-built component classes for common patterns
export const sectionClasses = {
  container: theme.layout.section,
  hero: theme.layout.hero,
  contentGrid: theme.layout.contentGrid,
  mainContent: theme.layout.mainContent,
  sidebar: theme.layout.sidebar,
};

export const componentClasses = {
  card: createCardClass(),
  cardHover: createCardClass('hover'),
  buttonPrimary: createButtonClass('primary'),
  buttonSecondary: createButtonClass('secondary'),
  buttonOutline: createButtonClass('outline'),
};
