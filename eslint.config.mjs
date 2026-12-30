import eslint from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      eslintPluginPrettierRecommended,
    ],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-floating-promises': 'warn',
      'prettier/prettier': ['error', { endOfLine: 'auto' }],
    },
  },
  {
    // Reglas de arquitectura hexagonal: la capa de dominio es pura.
    files: ['src/modules/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', 'mongoose'],
              message:
                'La capa domain no puede depender de NestJS ni de Mongoose.',
            },
            {
              group: [
                '@/modules/*/application/*',
                '@/modules/*/infrastructure/*',
              ],
              message:
                'La capa domain no puede importar application ni infrastructure.',
            },
          ],
        },
      ],
    },
  },
  {
    // Reglas de arquitectura hexagonal: los casos de uso dependen de puertos, no de infrastructure ni Mongoose.
    files: ['src/modules/*/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['mongoose'],
              message:
                'La capa application no puede importar Mongoose; usa un puerto de repositorio.',
            },
            {
              group: ['@/modules/*/infrastructure/*'],
              message:
                'La capa application no puede importar infrastructure; depende de puertos en domain/.',
            },
          ],
        },
      ],
    },
  },
);
