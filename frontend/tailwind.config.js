/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#C8802E',
          hover: '#B36E22',
          light: '#FAF3EA',
          50: '#FDFBF7',
          100: '#FAF3EA',
          200: '#F5E4CE',
          300: '#ECCDA9',
          400: '#DC9D55',
          500: '#C8802E',
          600: '#B36E22',
          700: '#9B5B1B',
          800: '#7F4816',
          900: '#643811',
        },
        brand: {
          DEFAULT: '#C8802E',
          hover: '#B36E22',
          light: '#FAF3EA',
        },
        surface: '#FFFFFF',
        'bg-main': '#F7F7F7',
        'text-primary': '#111111',
        'text-secondary': '#999999',
        'border-divider': '#E8E8E8',
        success: {
          DEFAULT: '#34A853',
          light: '#EAF7ED',
        },
      },
      fontFamily: {
        cairo: ['Cairo', 'sans-serif'],
      },
      boxShadow: {
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.04)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.02)',
      },
    },
  },
  plugins: [],
};
