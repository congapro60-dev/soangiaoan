export const CLOUD_RUN_APP_ORIGIN = 'https://giaoandewey-kzlwaer35a-de.a.run.app';

export const resolveBrowserAppOrigin = (): string => {
  if (typeof window === 'undefined' || /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) {
    return CLOUD_RUN_APP_ORIGIN;
  }
  return window.location.origin.replace(/\/+$/, '');
};
