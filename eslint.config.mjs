// @ts-check
import eslint from '@eslint/js';
import tsESLint from 'typescript-eslint';
import angular from 'angular-eslint';
import pluginNoOnlyTests from 'eslint-plugin-no-only-tests';
import pluginMocha from 'eslint-plugin-mocha';
import pluginCypress from 'eslint-plugin-cypress';

export default tsESLint.config(
    // Frontend Typescript
    {
        files: ['frontend/**/*.ts'],
        ignores: ['frontend/generated-api/**'],
        extends: [
            eslint.configs.recommended,
            ...tsESLint.configs.recommended,
            ...tsESLint.configs.stylistic,
            ...angular.configs.tsRecommended,
        ],
        processor: angular.processInlineTemplates,
        plugins: {
            pluginMocha,
            pluginNoOnlyTests,
        },
        rules: {
            '@angular-eslint/component-selector': [
                'error',
                {
                    type: 'element',
                    prefix: 'app',
                    style: 'kebab-case',
                },
            ],
            '@angular-eslint/directive-selector': [
                'error',
                {
                    type: 'attribute',
                    prefix: 'app',
                    style: 'camelCase',
                },
            ],
            '@angular-eslint/prefer-on-push-component-change-detection': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            'brace-style': 'error',
            'pluginNoOnlyTests/no-only-tests': ['error', {functions: ['fdescribe', 'xdescribe', 'fit', 'xit']}],
            curly: ['error', 'all'],
            quotes: ['error', 'single'],
            semi: ['error', 'always'],
        },
    },

    // Frontend HTML templates
    {
        files: ['frontend/**/*.html'],
        extends: [
            ...angular.configs.templateRecommended,
            ...angular.configs.templateAccessibility,
        ],
    },

    // Embed typescript
    {
        files: ['embed/**/*.ts'],
        extends: [
            eslint.configs.recommended,
            ...tsESLint.configs.recommended,
            ...tsESLint.configs.stylistic,
        ],
        plugins: {
            pluginNoOnlyTests,
        },
        rules: {
            '@typescript-eslint/no-explicit-any': 'off',
            'brace-style': 'error',
            'pluginNoOnlyTests/no-only-tests': ['error', {functions: ['fdescribe', 'xdescribe', 'fit', 'xit']}],
            curly: ['error', 'all'],
            quotes: ['error', 'single'],
            semi: ['error', 'always'],
        },
    },

    // Cypress Typescript
    {
        files: ['cypress/**/*.ts'],
        extends: [
            eslint.configs.recommended,
            ...tsESLint.configs.recommended,
            ...tsESLint.configs.stylistic,
        ],
        plugins: {
            pluginMocha,
            pluginCypress,
            pluginNoOnlyTests,
        },
        rules: {
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-unused-expressions': 'off',
            'no-empty-pattern': 'off',
            'pluginNoOnlyTests/no-only-tests': ['error', {focus: ['only', 'skip']}],
            quotes: ['error', 'single'],
            semi: ['error', 'always'],
        },
    },
);
