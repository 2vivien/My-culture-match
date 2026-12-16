import React from 'react';
import { openDocsSection, type PublicDocSection } from '@/src/lib/router';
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
 * Markdown versionnées (src/content/legal/, rendues par MarkdownLegal) ;
 * les trois autres sections restent des composants JSX ci-dessous.
 */

export const DOCS_TITLES: Record<PublicDocSection, string> = {
  confidentialite: 'Politique de confidentialité',
  conditions: 'Conditions générales d’utilisation',
  regles: 'Règles de la communauté',
  donnees: 'Vos données personnelles',
  consentement: 'Consentement et confidentialité',
  aide: 'Aide',
};

export const DOCS_VERSION_LINE = 'Version 1.0';

const H2: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="text-base font-black text-app-black dark:text-zinc-100 mt-7 mb-2">{children}</h2>
);
const P: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{children}</p>
);
const UL: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="list-disc pl-5 space-y-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{children}</ul>
);
const ConfidentialiteSection: React.FC = () => <MarkdownLegal source={privacyPolicyMd} />;

const ConditionsSection: React.FC = () => <MarkdownLegal source={conditionsMd} />;

const ReglesSection: React.FC = () => <MarkdownLegal source={communityGuidelinesMd} />;

const DonneesSection: React.FC = () => (
  <div className="space-y-2">
    <P>Cette page résume, en langage simple, quelles données MyCultureMatch traite et qui peut les voir. Le détail juridique est dans la <a className="underline font-semibold" href="/confidentialite" onClick={(e) => { e.preventDefault(); openDocsSection('confidentialite'); }}>politique de confidentialité</a>.</P>
    <H2>Ce que nous recueillons</H2>
    <UL>
      <li><strong>Pour créer votre compte</strong> : email, nom, pseudonyme, avatar, date de naissance, genre.</li>
      <li><strong>Pour personnaliser le service</strong> : origines culturelles, pays de résidence, langues, intention déclarée, situation éventuelle, uniquement ce que vous remplissez à l’inscription ou dans votre profil.</li>
      <li><strong>Ce que vous publiez</strong> : posts, photos, médias, tribus, événements, sondages.</li>
      <li><strong>Vos échanges</strong> : conversations, messages, réactions, épingles, accusés de lecture, abonnements, blocages et signalements.</li>
      <li><strong>Position</strong> : seulement si vous activez le partage dans la carte ; vous choisissez la précision, l’audience et l’expiration, et pouvez passer en mode fantôme.</li>
      <li><strong>Technique</strong> : session de connexion (7 jours), codes email temporaires (5 minutes), présence en ligne (2 minutes), erreurs techniques journalisées pour corriger les bugs.</li>
    </UL>
    <H2>Qui peut voir quoi</H2>
    <P>Par défaut, votre profil, votre découverte, les demandes de suivi, les likes Love, votre pays et votre situation amoureuse sont visibles par tous les utilisateurs connectés, tandis que seuls vos amis peuvent initier un nouveau contact avec vous et que vos photos suivent votre réglage dédié. Vous pouvez tout resserrer dans Paramètres → Confidentialité : personne, amis, amis d’amis, personnes à proximité ou tout le monde, réglage par réglage. Un blocage ou un réglage restrictif l’emporte toujours sur les autorisations des autres.</P>
    <H2>Combien de temps</H2>
    <P>Les messages et contenus sont conservés tant que votre compte existe ; la suppression du compte les purge avec vos médias et votre index de recherche.</P>
    <H2>Vos leviers dans l’application</H2>
    <UL>
      <li>Exporter vos données (JSON) et supprimer votre compte : Paramètres → Compte → Données.</li>
      <li>Régler chaque visibilité : Paramètres → Confidentialité.</li>
      <li>Bloquer et signaler : depuis les profils, messages et contenus concernés.</li>
    </UL>
  </div>
);

const ConsentementSection: React.FC = () => (
  <div className="space-y-2">
    <P>MyCultureMatch sépare le <strong>suivi</strong> (relations sociales) du <strong>Love</strong> (matching amoureux) : activer l’un ne crée jamais l’autre. Chaque interaction possède son propre réglage, appliqué côté serveur : l’interface n’est qu’un panneau de contrôle, pas la frontière de sécurité. Le blocage l’emporte toujours sur toutes les autorisations.</P>
    <H2>Les huit réglages</H2>
    <UL>
      <li><strong>Découverte</strong> : qui peut vous trouver dans les suggestions. <em>Défaut : tout le monde.</em></li>
      <li><strong>Demandes de suivi</strong> : qui peut vous suivre. Un profil public est suivi immédiatement, un profil privé demande une approbation. <em>Défaut : tout le monde.</em></li>
      <li><strong>Likes Love</strong> : qui peut vous aimer dans Love (en plus de Love activé des deux côtés). <em>Défaut : tout le monde.</em></li>
      <li><strong>Contact</strong> : qui peut démarrer une nouvelle conversation avec vous. <em>Défaut : vos amis uniquement.</em></li>
      <li><strong>Profil, pays, situation amoureuse</strong> : qui peut voir ces informations. <em>Défauts : tout le monde.</em></li>
      <li><strong>Photos</strong> : qui peut voir vos photos. <em>Défaut : tout le monde côté serveur.</em></li>
    </UL>
    <H2>Love</H2>
    <P>Love exige votre activation explicite et celle de l’autre personne, est réservé aux 18 ans et plus, et accepte séparément les propositions que vous recevez. Un match Love crée une conversation dédiée, jamais une relation de suivi.</P>
    <H2>Localisation</H2>
    <P>Le partage de position de la carte est indépendant de ces réglages : activation volontaire, précision ajustable, audience choisie, expiration possible et mode fantôme. Une position n’est considérée fraîche que pendant 5 minutes.</P>
    <H2>Changer d’avis</H2>
    <P>Modifiez vos choix à tout moment dans Paramètres → Confidentialité de l’application connectée ; les nouveaux réglages s’appliquent immédiatement aux interactions futures.</P>
  </div>
);

const AideSection: React.FC = () => (
  <div className="space-y-2">
    <H2>Comment exporter mes données ?</H2>
    <P>Connecté, ouvrez Paramètres → Compte → Données : l’export de vos données personnelles au format JSON y est disponible.</P>
    <H2>Comment supprimer mon compte ?</H2>
    <P>Dans la même section, la suppression de compte demande une confirmation par code envoyé sur votre email et la saisie de la phrase de confirmation demandée. Vos données, médias et entrées de recherche associés sont alors purgés. La suppression est définitive.</P>
    <H2>Qui peut me contacter ou me suivre ?</H2>
    <P>Chaque réglage est dans Paramètres → Confidentialité. Par défaut, seuls vos amis peuvent initier une nouvelle conversation avec vous ; vous pouvez ouvrir ou fermer chaque porte séparément. Voir <a className="underline font-semibold" href="/consentement" onClick={(e) => { e.preventDefault(); openDocsSection('consentement'); }}>Consentement et confidentialité</a>.</P>
    <H2>Comment bloquer ou signaler quelqu’un ?</H2>
    <P>Bloquez un utilisateur depuis son profil ou une conversation : le blocage révoque immédiatement l’accès à vos conversations en tête-à-tête et l’emporte sur tous les réglages. Signalez les contenus ou messages depuis leurs menus d’actions ; la modération et l’anti-spam s’appliquent aussi côté serveur.</P>
    <H2>Ma position sur la carte est-elle toujours partagée ?</H2>
    <P>Non : le partage est volontaire et réglable (précision, audience, expiration, mode fantôme), et une position devient périmée après 5 minutes sans signal. Ouvrez la carte pour ajuster votre présence.</P>
    <H2>Je n’arrive pas à me connecter par email</H2>
    <P>La connexion par email fonctionne par code temporaire reçu sur votre boîte (valable 5 minutes). Vérifiez vos spams, puis réessayez depuis l’écran de connexion. Vous pouvez aussi utiliser « Continuer avec Google ».</P>
  </div>
);

export const DOCS_SECTIONS: Record<PublicDocSection, React.FC> = {
  confidentialite: ConfidentialiteSection,
  conditions: ConditionsSection,
  regles: ReglesSection,
  donnees: DonneesSection,
  consentement: ConsentementSection,
  aide: AideSection,
};

/** Sources Markdown des sections rendues en Markdown — alimentent le sommaire de DocsPage. */
export const DOCS_MARKDOWN_SOURCES: Partial<Record<PublicDocSection, string>> = {
  confidentialite: privacyPolicyMd,
  conditions: conditionsMd,
  regles: communityGuidelinesMd,
};
