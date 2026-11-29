import { afterEach, describe, expect, it, vi } from 'vitest';
import { appOrigin } from '../_assistant-homework-sheet';
import { CLOUD_RUN_APP_ORIGIN, resolveBrowserAppOrigin } from '../../src/config/appOrigin';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Cloud Run app origin', () => {
  it('uses Cloud Run when the server has no APP_ORIGIN override', () => {
    vi.stubEnv('APP_ORIGIN', '');
    expect(appOrigin()).toBe(CLOUD_RUN_APP_ORIGIN);
  });

  it('preserves the configured production origin', () => {
    vi.stubEnv('APP_ORIGIN', 'https://custom.example.test///');
    expect(appOrigin()).toBe('https://custom.example.test');
  });

  it('uses Cloud Run for local browser links', () => {
    vi.stubGlobal('window', { location: { hostname: 'localhost', origin: 'http://localhost:3000' } });
    expect(resolveBrowserAppOrigin()).toBe(CLOUD_RUN_APP_ORIGIN);
  });

  it('uses the current deployed browser origin', () => {
    vi.stubGlobal('window', { location: { hostname: 'giaoandewey-kzlwaer35a-de.a.run.app', origin: `https://${CLOUD_RUN_APP_ORIGIN.slice(8)}/` } });
    expect(resolveBrowserAppOrigin()).toBe(CLOUD_RUN_APP_ORIGIN);
  });
});
