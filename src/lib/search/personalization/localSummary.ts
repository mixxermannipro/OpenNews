import type { AISummaryResult, NewsArticle } from '../../../types/news';

function normalizeSentenceCompare(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function sentencesTooSimilar(a: string, b: string): boolean {
  const na = normalizeSentenceCompare(a);
  const nb = normalizeSentenceCompare(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 24 && nb.length >= 24 && (na.includes(nb) || nb.includes(na))) return true;
  const setA = new Set(na.split(' ').filter(w => w.length >= 4));
  const setB = new Set(nb.split(' ').filter(w => w.length >= 4));
  if (setA.size < 3 || setB.size < 3) return false;
  let shared = 0;
  for (const w of setA) if (setB.has(w)) shared++;
  return shared / Math.min(setA.size, setB.size) >= 0.72;
}

export function generateLocalExtractiveSummary(article: NewsArticle, lang: string = 'de'): AISummaryResult {
  const segmenter = new Intl.Segmenter(lang, { granularity: 'sentence' });
  const split = (text: string) =>
    [...segmenter.segment(text)]
      .map(item => item.segment.replace(/\s+/g, ' ').trim())
      .filter(s => s.length >= 28 && !/^(?:Foto|Bild|Stand|Quelle|Video|Audio)\s*:/i.test(s));

  const teaser = (article.summary ?? '').trim();
  const title = (article.title ?? '').trim();
  const bodyParagraphs = (article.paragraphs ?? [])
    .map(p => p.trim())
    .filter(p => p.length >= 28 && !sentencesTooSimilar(p, title));

  const bodySentences = bodyParagraphs.flatMap(p => split(p));
  const distinctBodySentences = bodySentences.filter(
    sentence => !sentencesTooSimilar(sentence, title) && (!teaser || !sentencesTooSimilar(sentence, teaser)),
  );

  const uniqueBody: string[] = [];
  for (const s of distinctBodySentences) {
    if (!uniqueBody.some(existing => sentencesTooSimilar(existing, s))) {
      uniqueBody.push(s);
    }
  }

  if (uniqueBody.length >= 2) {
    const titleTerms = new Set(
      normalizeSentenceCompare(title)
        .split(' ')
        .filter(w => w.length >= 4),
    );
    const freq = new Map<string, number>();
    for (const s of uniqueBody) {
      for (const w of new Set(normalizeSentenceCompare(s).split(' ').filter(t => t.length >= 5))) {
        freq.set(w, (freq.get(w) ?? 0) + 1);
      }
    }

    const scored = uniqueBody.map((sentence, idx) => {
      const words = normalizeSentenceCompare(sentence).split(' ').filter(Boolean);
      const uniqueWords = new Set(words.filter(w => w.length >= 4));
      let topicScore = 0;
      for (const w of uniqueWords) {
        if (titleTerms.has(w)) topicScore += 1.6;
        const f = freq.get(w) ?? 0;
        if (f >= 2) topicScore += Math.min(2, f * 0.45);
      }
      const hasFigures = /\b\d+(?:[.,]\d+)?\s*(?:%|Prozent|Euro|Millionen|Milliarden|Menschen|Jahre|Grad|Kilometer)?\b/i.test(sentence) ? 1.1 : 0;
      const lengthBonus = sentence.length >= 60 && sentence.length <= 210 ? 1.2 : sentence.length > 260 ? -0.8 : 0.2;
      const positionBonus = idx === 0 ? 0.6 : idx < 4 ? 0.4 : idx >= uniqueBody.length - 2 ? 0.35 : 0.1;
      const quotePenalty = /^[„"«]/.test(sentence) ? -0.4 : 0;
      return { sentence, idx, score: topicScore + hasFigures + lengthBonus + positionBonus + quotePenalty };
    });

    const picked = scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .sort((a, b) => a.idx - b.idx)
      .map(item => item.sentence);

    return {
      bullets: picked,
      mode: 'local',
      isPreviewOnly: false,
      providerLabel: 'Lokale Textanalyse',
      generatedAt: new Date().toISOString(),
    };
  }

  const fallbackText = bodyParagraphs.join(' ').trim() || teaser || title;
  const fallbackSentences = split(fallbackText);
  const bullets = [...new Set(fallbackSentences)].slice(0, 3);
  return {
    bullets: bullets.length ? bullets : [fallbackText || title],
    mode: 'local',
    isPreviewOnly: true,
    providerLabel: 'Lokale Vorschau',
    generatedAt: new Date().toISOString(),
  };
}
