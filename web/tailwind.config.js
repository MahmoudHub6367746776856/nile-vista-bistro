/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F5F7',
        surface: '#FFFFFF',
        paper: '#FAFAFC',
        line: '#D6D6D6',
        steel: '#86868B',
        'control-gray': '#E6E6E8',
        primary: '#0059B5',
        'primary-fixed': '#D7E2FF',
        tertiary: '#9F3B00',
        'tertiary-container': '#C54E0E',
        'tertiary-fixed': '#FFDBCD',
        'surface-container': '#F0EDEF',
        'surface-container-low': '#F6F3F5',
        'surface-container-highest': '#E4E2E4',
        ink: {
          DEFAULT: '#1D1D1F',
          muted: '#6E6E73',
          faint: '#86868B',
        },
        azure: {
          DEFAULT: '#0071E3',
          hover: '#0077ED',
          soft: '#EAF3FF',
        },
        gold: {
          DEFAULT: '#D4AF37',
          soft: '#F4E8C8',
        },
        'hold-fill': '#FFF7ED',
        'hold-border': '#F97316',
        'occupied-fill': '#E6E6E8',
        'occupied-border': '#D8D8DC',
        'selected-fill': '#1D1D1F',
        'selected-border': '#D4AF37',
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'gold-gradient':
          'linear-gradient(135deg, #D4AF37 0%, #F0D98C 45%, #A8851F 75%, #D4AF37 100%)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'pulse-hold': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(249, 115, 22, 0.0)' },
          '50%': { boxShadow: '0 0 0 4px rgba(249, 115, 22, 0.5)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        shimmer: 'shimmer 2.4s linear infinite',
        'pulse-hold': 'pulse-hold 1.8s ease-in-out infinite',
        'float-slow': 'float-slow 7s ease-in-out infinite',
        'spin-slow': 'spin-slow 14s linear infinite',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(17,17,26,0.04), 0 10px 28px -16px rgba(17,17,26,0.10)',
        elevated: '0 2px 4px rgba(17,17,26,0.05), 0 18px 44px -16px rgba(17,17,26,0.18)',
        'hold-glow': '0 6px 24px -12px rgba(249, 115, 22, 0.5)',
        'gold-glow': '0 8px 30px -14px rgba(212, 175, 55, 0.6)',
      },
    },
  },
  plugins: [],
};