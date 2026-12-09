import { describe, expect, test } from 'bun:test';
import { getDownloadSource } from '../modules/downloads/downloadSources';

describe('getDownloadSource', () => {
  test('maps known provider domains to their pricing key', () => {
    expect(getDownloadSource('https://www.freepik.com/free-photo/example')).toBe('freepik');
    expect(getDownloadSource('https://magnific.com/item/1')).toBe('freepik');
    expect(getDownloadSource('https://elements.envato.com/video/1')).toBe('envato');
    expect(getDownloadSource('https://images.shutterstock.com/photo.jpg')).toBe('shutterstock');
  });

  test('uses the site name for unknown domains', () => {
    expect(getDownloadSource('https://vecteezy.com/asset/1')).toBe('vecteezy');
    expect(getDownloadSource('https://www.creativefabrica.com/x')).toBe('creativefabrica');
  });

  test('rejects non-HTTPS URLs', () => {
    expect(() => getDownloadSource('http://freepik.com/x')).toThrow();
    expect(() => getDownloadSource('ftp://freepik.com/x')).toThrow();
  });

  test('rejects malformed input', () => {
    expect(() => getDownloadSource('not a url')).toThrow();
    expect(() => getDownloadSource('')).toThrow();
  });
});
