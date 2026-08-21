import type { Config } from 'jest';

const config: Config = {
    verbose: true,
    transform: {
        '^.+\\.ts$': 'ts-jest',
    },
    testEnvironment: 'jsdom',
    moduleNameMapper: {
        // Popper's lib/ only comes as ES modules, which Jest can't consume: substitute its CommonJS build
        '^@popperjs/core(/lib/.*)?$': '<rootDir>/../node_modules/@popperjs/core/dist/cjs/popper.js',
    },
};

export default config;
