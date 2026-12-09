// @ts-check
// The project's local ESLint plugin, registered as `local` in eslint.config.js.
module.exports = {
  meta: { name: 'local' },
  rules: {
    'member-kind-order': require('./member-kind-order'),
    'no-declaration-between-functions': require('./no-declaration-between-functions'),
    'no-raw-template-strings': require('./no-raw-template-strings'),
    'track-by-id': require('./track-by-id'),
  },
};
