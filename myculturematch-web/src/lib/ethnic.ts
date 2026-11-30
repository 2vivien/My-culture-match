import ethnicData from '@/query-ethnic.json';

interface EthnicEntry {
  countryCode: string;
  countryLabel: string;
  ethnieLabel: string;
  aliases?: string;
}

/** Ethnies du référentiel JSON, filtrées par code ISO2 du pays choisi. */
export function getEthnicities(countryCode: string | null): string[] {
  if (!countryCode) return [];
  const code = countryCode.toUpperCase();
  const labels = new Set(
    (ethnicData as EthnicEntry[])
      .filter((entry) => entry.countryCode === code)
      .map((entry) => entry.ethnieLabel),
  );
  return [...labels].sort((a, b) => a.localeCompare(b, 'fr'));
}
