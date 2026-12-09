import { TestBed } from '@angular/core/testing';

import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC-UI-08 show adds a toast with its translation key and kind', () => {
    service.show('common.toast.notAvailable', 'success');

    expect(service.toasts()).toEqual([
      expect.objectContaining({ messageKey: 'common.toast.notAvailable', kind: 'success' }),
    ]);
  });

  it('AC-UI-08 the kind defaults to info', () => {
    service.show('common.toast.notAvailable');

    expect(service.toasts()[0]?.kind).toBe('info');
  });

  it('AC-UI-08 toasts keep the order they were shown in, each with its own id', () => {
    const first = service.show('a');
    const second = service.show('b', 'error');

    expect(first).not.toBe(second);
    expect(service.toasts().map((toast) => toast.messageKey)).toEqual(['a', 'b']);
  });

  it('AC-UI-08 a toast dismisses itself after 5 s and not before', () => {
    service.show('a');

    vi.advanceTimersByTime(4999);
    expect(service.toasts()).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(service.toasts()).toHaveLength(0);
  });

  it('AC-UI-08 each toast counts its own 5 s', () => {
    service.show('a');
    vi.advanceTimersByTime(3000);
    service.show('b');

    vi.advanceTimersByTime(2000);
    expect(service.toasts().map((toast) => toast.messageKey)).toEqual(['b']);

    vi.advanceTimersByTime(3000);
    expect(service.toasts()).toHaveLength(0);
  });

  it('AC-UI-08 dismiss removes only that toast', () => {
    const first = service.show('a');
    service.show('b');

    service.dismiss(first);

    expect(service.toasts().map((toast) => toast.messageKey)).toEqual(['b']);
  });

  it('AC-UI-08 a dismissed toast leaves no timer that could remove a later toast', () => {
    const first = service.show('a');
    service.dismiss(first);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('AC-UI-08 dismissing an unknown id changes nothing', () => {
    service.show('a');

    service.dismiss(999);

    expect(service.toasts()).toHaveLength(1);
  });
});
