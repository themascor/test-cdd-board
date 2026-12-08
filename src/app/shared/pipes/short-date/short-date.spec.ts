import { ShortDate } from './short-date';

describe('ShortDate', () => {
  const pipe = new ShortDate();

  it('DEC-13 formats an ISO date as M/D/YYYY without leading zeros', () => {
    expect(pipe.transform('2026-06-30')).toBe('6/30/2026');
    expect(pipe.transform('2026-03-05')).toBe('3/5/2026');
  });

  it('DEC-13 reads the date part of an ISO timestamp without a time-zone shift', () => {
    expect(pipe.transform('2025-12-31T23:30:00-08:00')).toBe('12/31/2025');
  });

  it('DEC-13 returns an empty string for a missing or unreadable date', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform('soon')).toBe('');
  });
});
