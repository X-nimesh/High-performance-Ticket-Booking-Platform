/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testRegex: 'test/.*\\.integration\\.spec\\.ts$',
  moduleFileExtensions: ['js', 'json', 'ts'],
  testTimeout: 30000,
  maxWorkers: 1,
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: 'tsconfig.json', diagnostics: false }],
  },
  // path-to-regexp v9 and cookie v2 are ESM-only and are pulled in by Fastify internals.
  transformIgnorePatterns: ['/node_modules/(?!.*(path-to-regexp|cookie))'],
};
