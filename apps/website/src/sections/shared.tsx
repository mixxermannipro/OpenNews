import { site } from '../content/site.ts';

export const webAppHref = site.webAppUrl ?? 'https://opennews-app.pages.dev/app/';
export const repoUrl = site.sourceUrl;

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
        <img src="/icon-512.png" alt={alt} className="w-full h-full object-cover" />
      </span>
      <span className="block dark:hidden w-full h-full">
        <img src="/favicon.svg" alt={alt} className="w-full h-full object-cover" />
      </span>
    </span>
  );
}
