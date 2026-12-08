// Shared CLI plumbing for the pipeline scripts.

/** A failure a script reports. `kind: 'env'` exits 2, which /build halts as `env`; anything else exits 1. */
export class PipelineError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

export const refuse = (message) => new PipelineError('refused', message);
export const envError = (message) => new PipelineError('env', message);

/** Run an async main; print `<name>: <kind>: <message>` on failure and exit 1 or 2. */
export async function runCli(name, main) {
  try {
    await main();
  } catch (e) {
    const kind = e instanceof PipelineError ? e.kind : 'error';
    process.stderr.write(`${name}: ${kind}: ${e.message}\n`);
    process.exit(kind === 'env' ? 2 : 1);
  }
}

export const printJson = (value) => process.stdout.write(JSON.stringify(value, null, 2) + '\n');
