import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

export default [
  { ignores: ['.next/**', 'public/**', 'node_modules/**'] },
  ...compat.extends('next/core-web-vitals'),
  { rules: { '@next/next/no-img-element': 'off' } },
];
