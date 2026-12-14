export function PrivacySection() {
  return (
    <section id="datenschutz" className="py-24 sm:py-32 px-5 sm:px-8 border-t border-[var(--border-subtle)] scroll-mt-16">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl reveal">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3">Datenschutz &amp; Prinzipien</p>
          <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08] tracking-tight">
            Deine Lesegewohnheiten <span className="italic text-[var(--text-secondary)]">gehören dir.</span>
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-[var(--border-subtle)] pt-10 reveal">
          <div>
            <h3 className="text-base font-semibold">Lokal auf deinem Gerät</h3>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              Quellenauswahl, gespeicherte Artikel und persönliche Einstellungen werden ausschließlich lokal gespeichert – keine zentrale Profilbildung.
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold">Kein Konto, kein Tracking</h3>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              OpenNews startet sofort ohne Registrierung. Keine Werbenetzwerke, keine Analytics-Skripte und keine versteckten Weiterleitungen.
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold">Transparenter Quellcode</h3>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              Jede Zeile Code, die Ranking-Logik und der Umgang mit Feeds sind im öffentlichen GitHub-Repository vollständig nachvollziehbar.
            </p>
          </div>
        </div>

        <div className="mt-16 reveal overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-strong)] text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-4 pr-6 font-medium">Kriterium</th>
                <th className="py-4 px-4 font-semibold text-[var(--text-primary)]">OpenNews</th>
                <th className="py-4 px-4 font-medium">Klassische News-Apps</th>
                <th className="py-4 pl-4 font-medium">Social Media</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
              <tr>
                <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Quellenkontrolle</td>
                <td className="py-4 px-4 text-[var(--text-primary)] font-medium">100 % selbst gewählt</td>
                <td className="py-4 px-4">Eingeschränkt</td>
                <td className="py-4 pl-4">Algorithmus-gesteuert</td>
              </tr>
              <tr>
                <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Tracking &amp; Konto-Zwang</td>
                <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Keines</td>
                <td className="py-4 px-4">Werbe- &amp; Nutzungsprofile</td>
                <td className="py-4 pl-4">Umfangreiches Tracking</td>
              </tr>
              <tr>
                <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Multi-Quellen-Vergleich</td>
                <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Integriert (6 Sprachen)</td>
                <td className="py-4 px-4">Teilweise</td>
                <td className="py-4 pl-4">Nein (Filterblasen)</td>
              </tr>
              <tr>
                <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Artikel, Radio &amp; Clips</td>
                <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Alles in einer App</td>
                <td className="py-4 px-4">Meist nur Text</td>
                <td className="py-4 pl-4">Fragmentiert</td>
              </tr>
              <tr>
                <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Open Source</td>
                <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Ja (GitHub)</td>
                <td className="py-4 px-4">Proprietär</td>
                <td className="py-4 pl-4">Proprietär</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
