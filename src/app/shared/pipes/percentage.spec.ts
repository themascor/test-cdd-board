import { Percentage } from './percentage';

describe('Percentage', () => {
  const pipe = new Percentage();

  it('DEC-13 shows a whole percentage without a decimal', () => {
    expect(pipe.transform(32)).toBe('32%');
    expect(pipe.transform(5)).toBe('5%');
    expect(pipe.transform(0)).toBe('0%');
  });

  it('DEC-13 shows one decimal when there is one', () => {
    expect(pipe.transform(5.7)).toBe('5.7%');
  });

  it('DEC-13 rounds to one decimal', () => {
    expect(pipe.transform(58.33)).toBe('58.3%');
    expect(pipe.transform(6.15)).toBe('6.2%');
  });

  it('DEC-13 drops a decimal that rounds to zero', () => {
    expect(pipe.transform(5.04)).toBe('5%');
  });

  it('DEC-13 keeps the sign of a negative value and never shows -0%', () => {
    expect(pipe.transform(-24)).toBe('-24%');
    expect(pipe.transform(-0.04)).toBe('0%');
  });

  it('DEC-13 rounds a half away from zero for negative values too', () => {
    expect(pipe.transform(5.75)).toBe('5.8%');
    expect(pipe.transform(-5.75)).toBe('-5.8%');
  });

  it('DEC-13 returns an empty string for a missing value', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});
