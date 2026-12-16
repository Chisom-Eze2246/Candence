import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

/** A theme color backed by a CSS variable (an "R G B" triplet), so it can switch with dark mode. */
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/*
 * Apple-style theme. The token names are the app's original ones, so every component picks up the
 * new look; the values (and their light/dark versions) live in src/index.css:
 *   parchment = grouped background   paper = cell / card     ink = label
 *   stone = secondary label          mist = separator / fill
 *   wine = accent (system blue)      violet = indigo          lilac = accent tint
 *   lagoon = dark feature band
 */
/** @type {import('tailwindcss').Config} */
export default {
  content: [here('./index.html'), here('./src/**/*.{ts,tsx}')],
  theme: {
    extend: {
      colors: {
        parchment: v('parchment'),
        paper: v('paper'),
        ink: v('ink'),
        stone: v('stone'),
        wine: v('wine'),
        violet: v('violet'),
        lilac: v('lilac'),
        lagoon: v('lagoon'),
        mist: v('mist'),
        success: v('green'),
        danger: v('red'),
      },
      // Blue and indigo text need slightly different shades than fills to keep 4.5:1 contrast.
      textColor: {
        wine: v('wine-text'),
        violet: v('violet-text'),
      },
      borderColor: {
        wine: v('accent'),
        mist: v('sep'),
      },
      ringColor: {
        wine: v('accent'),
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      // Apple's iOS text styles (default Dynamic Type size): footnote, subhead, body, title 3...
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.125rem' }],
        sm: ['0.9375rem', { lineHeight: '1.25rem' }],
        base: ['1.0625rem', { lineHeight: '1.375rem' }],
        lg: ['1.25rem', { lineHeight: '1.5625rem' }],
        xl: ['1.375rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.75rem', { lineHeight: '2.125rem' }],
        '3xl': ['2.125rem', { lineHeight: '2.5625rem' }],
      },
      borderRadius: {
        pill: '999px',
        xl: '0.75rem',
        '2xl': '0.875rem',
        '3xl': '1.375rem',
      },
      boxShadow: {
        '2xs': '0 1px 0 0 rgb(0 0 0 / 0.04)',
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        sheet: '0 10px 40px rgb(0 0 0 / 0.18)',
      },
      transitionTimingFunction: {
        sheet: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
    },
  },
  plugins: [],
};
