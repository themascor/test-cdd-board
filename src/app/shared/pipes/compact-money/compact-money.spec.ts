import { CompactMoney } from './compact-money';

describe('CompactMoney', () => {
  const pipe = new CompactMoney();

  it('DEC-13 formats millions with at most one decimal', () => {
    expect(pipe.transform(2_300_000)).toBe('$2.3M');
    expect(pipe.transform(1_700_000)).toBe('$1.7M');
    expect(pipe.transform(322_000_000)).toBe('$322M');
  });

  it('DEC-13 drops the decimal of a whole number of millions', () => {
    expect(pipe.transform(1_000_000)).toBe('$1M');
  });

  it('DEC-13 formats thousands as K', () => {
    expect(pipe.transform(875_000)).toBe('$875K');
    expect(pipe.transform(410_000)).toBe('$410K');
  });

  it('DEC-13 shows an amount under a thousand as it is', () => {
    expect(pipe.transform(950)).toBe('$950');
    expect(pipe.transform(0)).toBe('$0');
  });

  it('DEC-13 returns an empty string for a missing amount', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});
