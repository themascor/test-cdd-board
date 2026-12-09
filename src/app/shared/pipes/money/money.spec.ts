import { Money } from './money';

describe('Money', () => {
  const pipe = new Money();

  it('DEC-13 shows whole dollars with thousands separators and no cents', () => {
    expect(pipe.transform(625_000)).toBe('$625,000');
    expect(pipe.transform(1_234_567)).toBe('$1,234,567');
    expect(pipe.transform(0)).toBe('$0');
  });

  it('DEC-13 shows cents when the amount is not whole', () => {
    expect(pipe.transform(64_829.83)).toBe('$64,829.83');
  });

  it('DEC-13 shows two digits of cents, never one', () => {
    expect(pipe.transform(64_829.5)).toBe('$64,829.50');
  });

  it('DEC-13 treats an amount that is whole to the cent as whole (a float sum)', () => {
    expect(pipe.transform(0.1 + 0.2 + 99_999.7)).toBe('$100,000');
  });

  it('DEC-13 returns an empty string for a missing amount', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});
