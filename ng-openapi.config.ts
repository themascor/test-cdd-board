/// <reference types="node" />
import type { GeneratorConfig } from 'ng-openapi';

// AD-08: `openapi.yaml` is the single source of the HTTP client. `npm run generate:api` writes it
// to `src/app/api/generated/`; the output is never edited by hand (AC-DATA-03). The client's base
// path, `/api`, is provided in `src/app/app.config.ts`.
const config: GeneratorConfig = {
  input: './openapi.yaml',
  // `npm run check:api` generates somewhere else, to compare with the committed folder.
  output: process.env['NG_OPENAPI_OUTPUT'] ?? './src/app/api/generated',
  options: {
    // Dates stay ISO strings, as the Mock API sends them (the Spec's Data contract).
    dateType: 'string',
    enumStyle: 'union',
    generateServices: true,
  },
};

export default config;
