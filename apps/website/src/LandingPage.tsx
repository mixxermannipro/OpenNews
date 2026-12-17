import { LandingHeader } from './sections/LandingHeader.tsx';
import { HeroShowcaseSection } from './sections/HeroShowcaseSection.tsx';
import { ProductTourSection } from './sections/ProductTourSection.tsx';
import { FeaturesSection } from './sections/FeaturesSection.tsx';
import { PrivacySection } from './sections/PrivacySection.tsx';
import { InstallSection } from './sections/InstallSection.tsx';
import { FaqAndFooterSection } from './sections/FaqAndFooterSection.tsx';
import type { Locale } from './sections/shared.tsx';

export function LandingPage({ locale = 'de' }: { locale?: Locale }) {
  return (
    <>
      <LandingHeader locale={locale} />
      <main id="inhalt" tabIndex={-1}>
        <HeroShowcaseSection locale={locale} />
        <ProductTourSection locale={locale} />
        <FeaturesSection locale={locale} />
        <PrivacySection locale={locale} />
        <InstallSection locale={locale} />
        <FaqAndFooterSection locale={locale} />
      </main>
    </>
  );
}
