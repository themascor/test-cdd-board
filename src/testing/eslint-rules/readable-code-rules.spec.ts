import { reportedRules } from './project-lint';

const COMPONENT_FILE = 'src/app/fixture/fixture.component.ts';
const STORE_FILE = 'src/app/fixture/fixture.store.ts';
const SERVICE_FILE = 'src/app/fixture/fixture.service.ts';
const PLAIN_FILE = 'src/app/fixture/fixture.utils.ts';
const SPEC_FILE = 'src/app/fixture/fixture.utils.spec.ts';
const LINT_TIMEOUT_MS = 60_000;

function lines(count: number, line: (index: number) => string): string {
  return Array.from({ length: count }, (_, index) => line(index)).join('\n');
}

interface RuleCase {
  readonly name: string;
  readonly rule: string;
  readonly file: string;
  readonly breaking: string;
  readonly clean: string;
}

function checkRule({ name, rule, file, breaking, clean }: RuleCase): void {
  it(
    `${name}: ${rule} reports the breaking case`,
    async () => {
      expect(await reportedRules(file, breaking)).toContain(rule);
    },
    LINT_TIMEOUT_MS,
  );
  it(
    `${name}: ${rule} passes the clean case`,
    async () => {
      expect(await reportedRules(file, clean)).not.toContain(rule);
    },
    LINT_TIMEOUT_MS,
  );
}

describe('AC-CODE-01 the lint limits', () => {
  checkRule({
    name: 'AC-CODE-01',
    rule: 'max-lines',
    file: PLAIN_FILE,
    breaking:
      lines(251, (index) => `export const VALUE_${String(index)} = ${String(index)};`) + '\n',
    clean: lines(250, (index) => `export const VALUE_${String(index)} = ${String(index)};`) + '\n',
  });
  checkRule({
    name: 'AC-CODE-01',
    rule: 'max-lines-per-function',
    file: PLAIN_FILE,
    breaking: `export function total(): number {\n${lines(40, () => '  noop();')}\n  return 1;\n}\nfunction noop(): void {}\n`,
    clean: `export function total(): number {\n${lines(36, () => '  noop();')}\n  return 1;\n}\nfunction noop(): void {}\n`,
  });
  checkRule({
    name: 'AC-CODE-01',
    rule: 'complexity',
    file: PLAIN_FILE,
    breaking: `export function pick(n: number): number {\n${lines(10, (i) => `  if (n === ${String(i)}) return ${String(i)};`)}\n  return -1;\n}\n`,
    clean: `export function pick(n: number): number {\n${lines(5, (i) => `  if (n === ${String(i)}) return ${String(i)};`)}\n  return -1;\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-01',
    rule: 'max-depth',
    file: PLAIN_FILE,
    breaking: `export function deep(a: boolean): number {\n  if (a) { if (a) { if (a) { if (a) { return 1; } } } }\n  return 0;\n}\n`,
    clean: `export function deep(a: boolean): number {\n  if (a) { if (a) { if (a) { return 1; } } }\n  return 0;\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-01',
    rule: 'max-params',
    file: PLAIN_FILE,
    breaking: `export function sum(a: number, b: number, c: number, d: number, e: number): number {\n  return a + b + c + d + e;\n}\n`,
    clean: `export function sum(a: number, b: number, c: number, d: number): number {\n  return a + b + c + d;\n}\n`,
  });
});

describe('AC-CODE-02 nested ternaries and return types', () => {
  checkRule({
    name: 'AC-CODE-02',
    rule: 'no-nested-ternary',
    file: PLAIN_FILE,
    breaking: `export function size(n: number): string {\n  return n > 10 ? 'big' : n > 5 ? 'medium' : 'small';\n}\n`,
    clean: `export function size(n: number): string {\n  return n > 10 ? 'big' : 'small';\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-02',
    rule: '@typescript-eslint/explicit-module-boundary-types',
    file: PLAIN_FILE,
    breaking: `export function double(n: number) {\n  return n * 2;\n}\n`,
    clean: `export function double(n: number): number {\n  return n * 2;\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-02',
    rule: '@typescript-eslint/explicit-module-boundary-types',
    file: SERVICE_FILE,
    breaking: `export class Fixture {\n  total(n: number) {\n    return n * 2;\n  }\n}\n`,
    clean: `export class Fixture {\n  total(n: number): number {\n    return n * 2;\n  }\n}\n`,
  });
});

describe('AC-CODE-03 class member order', () => {
  checkRule({
    name: 'AC-CODE-03',
    rule: '@typescript-eslint/member-ordering',
    file: SERVICE_FILE,
    breaking: `export class Fixture {\n  open(): void {}\n  readonly count = 1;\n}\n`,
    clean: `export class Fixture {\n  readonly count = 1;\n  open(): void {}\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-03',
    rule: '@typescript-eslint/member-ordering',
    file: SERVICE_FILE,
    breaking: `export class Fixture {\n  private reset(): void {}\n  open(): void {}\n}\n`,
    clean: `export class Fixture {\n  open(): void {}\n  private reset(): void {}\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-03',
    rule: '@typescript-eslint/member-ordering',
    file: SERVICE_FILE,
    breaking: `export class Fixture {\n  open(): void {}\n  protected show(): void {}\n  constructor() {}\n}\n`,
    clean: `export class Fixture {\n  constructor() {}\n  open(): void {}\n  protected show(): void {}\n  private reset(): void {}\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-03',
    rule: 'local/member-kind-order',
    file: SERVICE_FILE,
    breaking: `export class Fixture {\n  readonly double = computed(() => 2);\n  readonly count = signal(0);\n}\n`,
    clean: `export class Fixture {\n  private readonly http = inject(HttpClient);\n  readonly count = signal(0);\n  readonly double = computed(() => 2);\n}\n`,
  });
});

describe('AC-CODE-04 naming', () => {
  checkRule({
    name: 'AC-CODE-04',
    rule: '@typescript-eslint/naming-convention',
    file: PLAIN_FILE,
    breaking: `export function Load_rows(): number {\n  return 1;\n}\n`,
    clean: `export function loadRows(): number {\n  return 1;\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-04',
    rule: '@typescript-eslint/naming-convention',
    file: PLAIN_FILE,
    breaking: `export function total(): number {\n  const Row_count = 1;\n  return Row_count;\n}\n`,
    clean: `export function total(): number {\n  const rowCount = 1;\n  return rowCount;\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-04',
    rule: '@typescript-eslint/naming-convention',
    file: PLAIN_FILE,
    breaking: `export const rowLimit = 3;\n`,
    clean: `export const ROW_LIMIT = 3;\n`,
  });
  checkRule({
    name: 'AC-CODE-04',
    rule: '@typescript-eslint/naming-convention',
    file: PLAIN_FILE,
    breaking: `export const LOAD_ROWS = (): number => 1;\n`,
    clean: `export const loadRows = (): number => 1;\n`,
  });
  checkRule({
    name: 'AC-CODE-04',
    rule: '@typescript-eslint/naming-convention',
    file: PLAIN_FILE,
    breaking: `export interface row_data {\n  id: number;\n}\n`,
    clean: `export interface RowData {\n  id: number;\n}\n`,
  });
  checkRule({
    name: 'AC-CODE-04',
    rule: '@typescript-eslint/naming-convention',
    file: SERVICE_FILE,
    breaking: `export class fixtureService {}\n`,
    clean: `export class FixtureService {}\n`,
  });
  checkRule({
    name: 'AC-CODE-04',
    rule: '@typescript-eslint/naming-convention',
    file: PLAIN_FILE,
    breaking: `import type { CanActivateFn } from '@angular/router';\nexport const ACCOUNT_GUARD: CanActivateFn = () => true;\n`,
    clean: `import type { CanActivateFn } from '@angular/router';\nexport const accountGuard: CanActivateFn = () => true;\n`,
  });
});

describe('AC-CODE-05 one class per file, nothing between functions', () => {
  const RESTRICTED = 'no-restricted-syntax';
  for (const file of [COMPONENT_FILE, SERVICE_FILE, STORE_FILE]) {
    const kind = file.split('.').at(-2) ?? '';
    checkRule({
      name: `AC-CODE-05 (${kind} file, interface)`,
      rule: RESTRICTED,
      file,
      breaking: `export interface Row {\n  id: number;\n}\nexport class Fixture {}\n`,
      clean: `export class Fixture {}\n`,
    });
    checkRule({
      name: `AC-CODE-05 (${kind} file, type)`,
      rule: RESTRICTED,
      file,
      breaking: `export type Id = number;\nexport class Fixture {}\n`,
      clean: `export class Fixture {}\n`,
    });
    checkRule({
      name: `AC-CODE-05 (${kind} file, function)`,
      rule: RESTRICTED,
      file,
      breaking: `function helper(): number {\n  return 1;\n}\nexport class Fixture {}\n`,
      clean: `import { helper } from './fixture.utils';\nexport class Fixture {}\n`,
    });
    checkRule({
      name: `AC-CODE-05 (${kind} file, constant)`,
      rule: RESTRICTED,
      file,
      breaking: `export const LIMIT = 3;\nexport class Fixture {}\n`,
      clean: `import { LIMIT } from './fixture.constants';\nexport class Fixture {}\n`,
    });
  }
  checkRule({
    name: 'AC-CODE-05 (nothing declared between functions)',
    rule: 'local/no-declaration-between-functions',
    file: PLAIN_FILE,
    breaking: `export function a(): number {\n  return 1;\n}\nconst LIMIT = 3;\nexport function b(): number {\n  return LIMIT;\n}\n`,
    clean: `const LIMIT = 3;\nexport function a(): number {\n  return LIMIT;\n}\nexport function b(): number {\n  return 2;\n}\n`,
  });
});

describe('AC-CODE-01 spec files and generated code are outside the rules', () => {
  it(
    'AC-CODE-01 DEC-56: a spec file may break the limits',
    async () => {
      const breaking =
        lines(251, (index) => `export const value${String(index)} = ${String(index)};`) + '\n';
      expect(await reportedRules(SPEC_FILE, breaking)).not.toContain('max-lines');
    },
    LINT_TIMEOUT_MS,
  );
});
