import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        sand: {
          50: '#FDFBF8',
          100: '#F8F4EC',
          200: '#EFE7DA',
          300: '#E2D4BF',
          400: '#CBB69A',
        },
        terracotta: {
          50: '#FCF3F0',
          100: '#F7E2DA',
          500: '#C05A37',
          600: '#A64829',
          700: '#8A3A20',
        },
        olive: {
          50: '#F3F5F0',
          100: '#E3E8DC',
          600: '#556343',
          700: '#424E34',
          800: '#323C27',
        },
        charcoal: {
          700: '#403B36',
          800: '#2E2A26',
          900: '#1F1C19',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-playfair)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
