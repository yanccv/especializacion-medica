/**
 * Configuración de Jest para pruebas del backend Medical-System
 */

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.test.ts',
    '!src/index.ts',
  ],
  coverageDirectory: './coverage',
  coverageReporters: ['text', 'lcov'],
  verbose: true,
  testTimeout: 30000,
  // setupFilesAfterEnv carga el arnés DESPUÉS de instalar beforeAll/afterAll/etc.
  setupFilesAfterEnv: ['./jest.setup.js'],
};