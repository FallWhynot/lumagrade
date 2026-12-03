/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: 'var(--studio-bg)',
          topbar: 'var(--studio-topbar)',
          surface: 'var(--studio-surface)',
          subtle: 'var(--studio-subtle)',
          pill: 'var(--studio-pill)',
          border: 'var(--studio-border)',
          borderStrong: 'var(--studio-border-strong)',
          ink: 'var(--studio-ink)',
          muted: 'var(--studio-muted)',
          faint: 'var(--studio-faint)',
          orange: '#F26B27',
          orangeHover: '#E05A17',
          sky: '#38BDF8',
          indigo: '#6366F1',
          cyanPill: '#9CEBF2',
          goldPill: '#F3D670',
        },
        darkroom: {
          stage: 'var(--studio-subtle)',
          canvas: 'var(--studio-subtle)',
          panel: 'var(--studio-surface)',
          surface: 'var(--studio-subtle)',
          elevated: 'var(--studio-pill)',
          hover: 'var(--studio-pill)',
          hairline: 'var(--studio-border)',
          stroke: 'var(--studio-border-strong)',
        },
        ink: {
          primary: 'var(--studio-ink)',
          secondary: 'var(--studio-muted)',
          muted: 'var(--studio-faint)',
        },
        amber: {
          accent: '#F26B27',
          bright: '#FB8245',
          ink: '#FFFFFF',
        },
        teal: {
          accent: '#0EA5E9',
          bright: '#0284C7',
          ink: '#FFFFFF',
        },
      },
      fontFamily: {
        sans: [
          '"Geist Variable"',
          'Geist',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'sans-serif',
        ],
        mono: [
          '"Geist Mono Variable"',
          '"Geist Mono"',
          'Consolas',
          'ui-monospace',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
