import type { TranslateInput } from './translation.schemas';

export interface TranslateResult {
  original: string;
  translated: string;
  sourceLang: string;
  targetLang: string;
  provider: string;
}

/**
 * Traduction à la demande. Implémentation minimale : si TRANSLATION_API_KEY n'est pas définie,
 * renvoie le texte tel quel (pas de traduction) avec provider='none'. Sinon, appeler le fournisseur
 * configuré (TRANSLATION_PROVIDER, défaut 'libretranslate') et valider la réponse.
 */
export async function translateText(input: TranslateInput): Promise<TranslateResult> {
  const apiKey = process.env.TRANSLATION_API_KEY;
  const provider = process.env.TRANSLATION_PROVIDER ?? 'none';
  if (!apiKey || provider === 'none') {
    return { original: input.text, translated: input.text, sourceLang: input.sourceLang ?? 'auto', targetLang: input.targetLang, provider: 'none' };
  }
  // Appel au fournisseur (LibreTranslate-compatible) avec timeout.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const base = (process.env.TRANSLATION_BASE_URL ?? 'https://libretranslate.com').replace(/\/$/, '');
    const res = await fetch(`${base}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ q: input.text, source: input.sourceLang ?? 'auto', target: input.targetLang, api_key: apiKey }),
    });
    if (!res.ok) throw new Error(`translation HTTP ${res.status}`);
    const data = await res.json() as { translatedText?: string };
    const translated = data.translatedText ?? input.text;
    return { original: input.text, translated, sourceLang: input.sourceLang ?? 'auto', targetLang: input.targetLang, provider };
  } catch {
    return { original: input.text, translated: input.text, sourceLang: input.sourceLang ?? 'auto', targetLang: input.targetLang, provider: 'none' };
  } finally {
    clearTimeout(timeout);
  }
}
