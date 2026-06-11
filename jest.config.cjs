module.exports = {
  testEnvironment: 'node',
  transform: {},
  collectCoverageFrom: ['main/**/*.js', 'renderer/src/**/*.jsx'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1'
  }
};
