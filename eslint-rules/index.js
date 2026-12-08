// @ts-check
// The project's local ESLint plugin, registered as `local` in eslint.config.js.
module.exports = {
  meta: { name: 'local' },
  rules: {
    'no-raw-template-strings': require('./no-raw-template-strings'),
    'track-by-id': require('./track-by-id'),
  },
};
