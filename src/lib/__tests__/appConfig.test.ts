import { describe, expect, it } from 'vitest';
import { getAppUrl } from '../appConfig';

describe('getAppUrl', () => {
  it('prefers the configured VITE_APP_URL and normalizes it to an origin with a trailing slash', () => {
    expect(getAppUrl('https://guess-osophy.test/some/path?x=1', 'http://localhost:5173')).toBe(
      'https://guess-osophy.test/',
    );
  });

  it('falls back to the current origin when no URL is configured', () => {
    expect(getAppUrl('', 'http://localhost:5173')).toBe('http://localhost:5173/');
    expect(getAppUrl('   ', 'https://example.pages.dev')).toBe('https://example.pages.dev/');
  });

  it('rejects non-http(s) or malformed values', () => {
    expect(getAppUrl('javascript:alert(1)', '')).toBe('');
    expect(getAppUrl('not a url', '')).toBe('');
    expect(getAppUrl('', '')).toBe('');
  });
});
