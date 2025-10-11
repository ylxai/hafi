import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  entry: [
    'src/app/**/*.tsx',
    'src/app/**/*.ts',
    'src/pages/**/*.tsx',
    'src/pages/**/*.ts',
    'next.config.js',
    'tailwind.config.js',
    'ecosystem.config.js',
    'ecosystem.production.config.js',
    'socketio-server.js',
  ],
  project: [
    'src/**/*.ts',
    'src/**/*.tsx',
    '!src/**/*.test.ts',
    '!src/**/*.test.tsx',
    '!src/**/*.stories.ts',
    '!src/**/*.stories.tsx',
  ],
  ignore: [
    'src/styles/**',
    'public/**',
    'scripts/**',
    '.next/**',
    'node_modules/**',
  ],
  ignoreBinaries: ['pm2', 'vercel'],
  ignoreDependencies: [
    '@types/node',
    '@types/react',
    '@types/react-dom',
    'typescript',
    'eslint',
    'tailwindcss',
  ],
};

export default config;