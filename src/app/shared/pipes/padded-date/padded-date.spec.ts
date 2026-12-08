import { PaddedDate } from './padded-date';

describe('PaddedDate', () => {
  const pipe = new PaddedDate();

  it('DEC-13 formats an ISO date as MM/DD/YYYY', () => {
    expect(pipe.transform('2025-04-16')).toBe('04/16/2025');
  });

  it('DEC-13 keeps the leading zeros of a single-digit month and day', () => {
    expect(pipe.transform('2026-03-05')).toBe('03/05/2026');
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
