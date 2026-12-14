import { Capacitor, registerPlugin } from '@capacitor/core';
import type { NewsArticle } from '../../types/news';
import { cleanShareUrl } from './cleanShareUrl';

const ArticleShare = registerPlugin<{ share(options: { title: string; url: string }): Promise<void> }>('ArticleShare');

export async function shareArticle(article: NewsArticle, url = article.link): Promise<boolean> {
  const cleanUrl = cleanShareUrl(url);
  if (Capacitor.getPlatform() === 'android') {
    await ArticleShare.share({ title: article.title, url: cleanUrl });
  } else if (navigator.share) {
    await navigator.share({ title: article.title, text: article.summary, url: cleanUrl });
  } else {
    await navigator.clipboard.writeText(cleanUrl);
    return true;
  }
  return false;
}
