import { site } from '../content/site.ts';

export type Locale = 'de' | 'en';

export const webAppHref = site.webAppUrl ?? 'https://opennews-app.pages.dev/app/';
export const repoUrl = site.sourceUrl;
export const licenseUrl = `${site.sourceUrl}/blob/main/LICENSE`;
export const TESTER_GROUP_URL = 'https://groups.google.com/g/mixxermannipro-testers';
export const PLAY_TEST_URL = 'https://play.google.com/apps/testing/io.opennews.app';

export function BrandMark({
  className,
  alt,
}: {
  className: string;
  alt: string;
}) {
  return (
    <span className={className}>
      <span className="hidden dark:block w-full h-full">
        <img src="/icon-512.png" alt={alt} width="192" height="192" className="w-full h-full object-cover" />
      </span>
      <span className="block dark:hidden w-full h-full">
        <img src="/favicon.svg" alt={alt} width="192" height="192" className="w-full h-full object-cover" />
      </span>
    </span>
  );
}
