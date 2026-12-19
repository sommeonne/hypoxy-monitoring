import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// jsdom has no matchMedia, ResizeObserver or scrollTo; components use them.
function createMediaQueryList(query: string): MediaQueryList {
  const list = new EventTarget() as MediaQueryList;
  Object.defineProperties(list, {
    matches: { value: false },
    media: { value: query },
    onchange: { value: null, writable: true },
  });
  return list;
}

Object.defineProperty(window, 'matchMedia', { writable: true, value: createMediaQueryList });

class ResizeObserverStub {
  observe(): void {
    /* no-op */
  }
  unobserve(): void {
    /* no-op */
  }
  disconnect(): void {
    /* no-op */
  }
}
if (!('ResizeObserver' in window)) {
  Object.defineProperty(window, 'ResizeObserver', { writable: true, value: ResizeObserverStub });
}
window.scrollTo = () => undefined;
