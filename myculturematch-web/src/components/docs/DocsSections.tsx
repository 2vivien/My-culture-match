import React from 'react';
import type { PublicDocSection } from '@/src/lib/router';
import { MarkdownLegal } from './MarkdownLegal';
import privacyPolicyMd from '@/src/content/legal/privacy-policy.md?raw';
import conditionsMd from '@/src/content/legal/conditions.md?raw';
import communityGuidelinesMd from '@/src/content/legal/community-guidelines.md?raw';

/**
 * Contenus documentaires publics (DOC-002), rédigés à partir du code réel et des
 * documents internes du dépôt (docs/LEGAL_PRIVACY_GOVERNANCE.md, docs/CONSENT_TRUST_SAFETY.md).
 * Tout point non établi par le code ou non validé juridiquement est marqué
 * explicitement [À CONFIRMER PAR L'ÉQUIPE] — ne pas publier comme validé sans relecture juridique.
 *
 * Confidentialité, Conditions et Règles de la communauté sont des sources
 * Markdown versionnées (src/content/legal/, rendues par MarkdownLegal).
 */

export const DOCS_TITLES: Record<PublicDocSection, string> = {
  confidentialite: 'Politique de confidentialité',
  conditions: 'Conditions générales d’utilisation',
  regles: 'Règles de la communauté',
};

export const DOCS_VERSION_LINE = 'Version 1.0';

const ConfidentialiteSection: React.FC = () => <MarkdownLegal source={privacyPolicyMd} />;

const ConditionsSection: React.FC = () => <MarkdownLegal source={conditionsMd} />;

const ReglesSection: React.FC = () => <MarkdownLegal source={communityGuidelinesMd} />;

export const DOCS_SECTIONS: Record<PublicDocSection, React.FC> = {
  confidentialite: ConfidentialiteSection,
  conditions: ConditionsSection,
  regles: ReglesSection,
};

/** Sources Markdown des sections rendues en Markdown — alimentent le sommaire de DocsPage. */
export const DOCS_MARKDOWN_SOURCES: Partial<Record<PublicDocSection, string>> = {
  confidentialite: privacyPolicyMd,
  conditions: conditionsMd,
  regles: communityGuidelinesMd,
};
