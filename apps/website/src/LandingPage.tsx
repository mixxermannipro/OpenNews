import { LandingHeader } from './sections/LandingHeader.tsx';
import { HeroShowcaseSection } from './sections/HeroShowcaseSection.tsx';
import { FeaturesSection } from './sections/FeaturesSection.tsx';
import { PrivacySection } from './sections/PrivacySection.tsx';
import { InstallSection } from './sections/InstallSection.tsx';
import { FaqAndFooterSection } from './sections/FaqAndFooterSection.tsx';

export function LandingPage() {
  return (
    <>
      <LandingHeader />
      <main id="top">
        <HeroShowcaseSection />
        <FeaturesSection />
        <PrivacySection />
        <InstallSection />
        <FaqAndFooterSection />
      </main>
    </>
  );
}
