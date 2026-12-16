import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import { PUBLIC_DOC_SEGMENTS, openDocsSection, type PublicDocSection } from '@/src/lib/router';

/**
 * Rendu Markdown des documents juridiques (DOC-002), même grammaire visuelle que
 * les helpers H2/P/UL de DocsSections. Aucun dangerouslySetInnerHTML.
 * - Liens internes vers une section documentaire publique : navigation SPA
 *   (openDocsSection), jamais de rechargement complet.
 * - Marqueurs de brouillon [À CONFIRMER PAR L'ÉQUIPE …] : ambre, comme avant.
 * Le texte reste sélectionnable/copiable (aucun select-none).
 * Les titres de sections reçoivent un id stable (slug) pour le sommaire de DocsPage.
 */
function headingText(children: React.ReactNode): string {
  if (typeof children === 'string') return children;
  if (Array.isArray(children)) return children.map(headingText).join('');
  return '';
}

export function slugifyHeading(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface DocHeading {
  id: string;
  title: string;
}

/** Extrait les titres ## d'une source Markdown (sommaire), ids alignés sur le rendu. */
export function extractDocHeadings(source: string): DocHeading[] {
  const out: DocHeading[] = [];
  for (const line of source.split('\n')) {
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (!m) continue;
    const title = m[1]
      .replace(/\*\*/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/`/g, '')
      .trim();
    const id = slugifyHeading(title);
    if (id) out.push({ id, title });
  }
  return out;
}

const components: Components = {
  h1: ({ children }) => {
    const id = slugifyHeading(headingText(children));
    return (
      <h2 id={id || undefined} className="text-base font-black text-app-black dark:text-zinc-100 mt-7 mb-2">{children}</h2>
    );
  },
  h2: ({ children }) => {
    const id = slugifyHeading(headingText(children));
    return (
      <h2 id={id || undefined} className="text-base font-black text-app-black dark:text-zinc-100 mt-7 mb-2">{children}</h2>
    );
  },
  h3: ({ children }) => {
    const id = slugifyHeading(headingText(children));
    return (
      <h3 id={id || undefined} className="text-sm font-black text-app-black dark:text-zinc-100 mt-5 mb-1.5">{children}</h3>
    );
  },
  p: ({ children }) => (
    <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 space-y-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 space-y-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{children}</ol>
  ),
  li: ({ children }) => <li>{children}</li>,
  a: ({ href, children }) => {
    const seg = href?.replace(/^\//, '') as PublicDocSection | undefined;
    if (seg && (PUBLIC_DOC_SEGMENTS as readonly string[]).includes(seg)) {
      return (
        <a
          href={href}
          className="underline font-semibold"
          onClick={(e) => {
            e.preventDefault();
            openDocsSection(seg);
          }}
        >
          {children}
        </a>
      );
    }
    const external = href?.startsWith('http://') || href?.startsWith('https://');
    return (
      <a
        href={href}
        className="underline font-semibold"
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  },
  strong: ({ children }) => {
    const isTodo = typeof children === 'string' && children.startsWith('[À CONFIRMER');
    return (
      <strong className={isTodo ? 'font-bold text-amber-700 dark:text-amber-300' : 'font-bold'}>{children}</strong>
    );
  },
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-app-border dark:border-zinc-700 pl-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm text-zinc-600 dark:text-zinc-300">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-app-border dark:border-zinc-700 px-3 py-1.5 text-left font-bold text-app-black dark:text-zinc-100">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-app-border dark:border-zinc-700 px-3 py-1.5">{children}</td>
  ),
  hr: () => <hr className="border-app-border dark:border-zinc-800 my-4" />,
};

export const MarkdownLegal: React.FC<{ source: string }> = ({ source }) => (
  <div className="space-y-2">
    <ReactMarkdown components={components}>{source}</ReactMarkdown>
  </div>
);
