export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.3.1';

export const APP_VERSION_CODE: number =
  typeof __APP_VERSION_CODE__ !== 'undefined' ? __APP_VERSION_CODE__ : 12;

export const APP_COMMIT: string =
  typeof __APP_COMMIT__ !== 'undefined' ? __APP_COMMIT__ : 'dev';

export const APP_BUILT_AT: string =
  typeof __APP_BUILT_AT__ !== 'undefined' ? __APP_BUILT_AT__ : '';

export function formatBuildInfo(): string {
  const datePart = APP_BUILT_AT ? APP_BUILT_AT.slice(0, 10) : '';
  const parts = [`Version ${APP_VERSION}`, `Build ${APP_COMMIT}`];
  if (datePart) parts.push(datePart);
  return parts.join(' · ');
}
