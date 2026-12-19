import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  tutorialSidebar: [
    {
      type: 'category',
      label: 'Grands écrans',
      collapsed: false,
      items: [
        'bienvenue',
        'decouvrir/comment-ca-marche',
      ],
    },
    {
      type: 'category',
      label: 'Découvrir',
      collapsed: false,
      items: [
        'decouvrir/fil-et-publications',
        'decouvrir/communautes',
        'decouvrir/abonnements',
        'decouvrir/recherche-explorer',
        'decouvrir/stories',
        'decouvrir/lieux-evenements-carte',
      ],
    },
    {
      type: 'category',
      label: 'La communauté en profondeur',
      collapsed: false,
      items: [
        'communaute/roles',
        'communaute/creer-gerer',
        'communaute/regles-moderation',
        'communaute/signaler-contester',
        'communaute/qualite-securite',
      ],
    },
    {
      type: 'category',
      label: 'Mon compte',
      collapsed: false,
      items: [
        'compte/creer-compte',
        'compte/mon-profil',
        'compte/parametres',
      ],
    },
    {
      type: 'category',
      label: 'Échanger',
      collapsed: false,
      items: [
        'echanger/love',
        'echanger/messagerie',
        'echanger/souvenirs-partages',
        'echanger/notifications',
      ],
    },
    {
      type: 'category',
      label: 'Nos algorithmes',
      collapsed: false,
      items: [
        'algorithmes/presentation',
        'algorithmes/fil-abonnements',
        'algorithmes/fil',
        'algorithmes/vecteurs-culturels',
        'algorithmes/recommandations',
        'algorithmes/suggestions-personnes',
        'algorithmes/love',
        'algorithmes/love-reglages',
        'algorithmes/recherche',
        'algorithmes/personnes-a-proximite',
        'algorithmes/notifications',
        'algorithmes/moderation',
        'algorithmes/stories',
      ],
    },
    {
      type: 'category',
      label: 'Sécurité et confidentialité',
      collapsed: false,
      items: [
        'securite/securite',
        'securite/confidentialite',
      ],
    },
    {
      type: 'category',
      label: 'Ressources',
      collapsed: false,
      items: [
        'ressources/apropos',
        'ressources/publicite',
        'ressources/plateforme-developpeurs',
        'ressources/pro-beta',
        'ressources/aide',
        'ressources/blog',
        'ressources/carrieres',
        'ressources/presse',
        'ressources/best-of-myculturematch',
        'ressources/best-of-popular',
        'ressources/best-of-culture',
        'ressources/regles',
        'ressources/politique-confidentialite',
      ],
    },
    {
      type: 'category',
      label: 'Aide',
      collapsed: false,
      items: [
        'aide/aide',
        'aide/faq',
      ],
    },
  ],
};

export default sidebars;
