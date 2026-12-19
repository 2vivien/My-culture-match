import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  tutorialSidebar: [
    {
      type: 'category',
      label: 'Bienvenue',
      collapsed: false,
      items: ['intro', 'demarrage/quickstart'],
    },
    {
      type: 'category',
      label: 'Démarrage',
      collapsed: false,
      items: [
        'demarrage/quickstart',
        'demarrage/prerequis',
        'demarrage/installation',
        'demarrage/docker',
        'demarrage/verification',
      ],
    },
    {
      type: 'category',
      label: 'Architecture',
      collapsed: false,
      items: [
        'architecture/vue-ensemble',
        'architecture/backend',
        'architecture/frontend',
        'architecture/temps-reel',
        'architecture/feed-et-recommandation',
      ],
    },
    {
      type: 'category',
      label: 'Produit',
      collapsed: false,
      items: [
        'produit/vue-ensemble',
        'produit/profils-onboarding',
        'produit/feed-posts',
        'produit/tribus-communautes',
        'produit/follows',
        'produit/love',
        'produit/messagerie',
        'produit/recherche-explorer',
        'produit/stories-notifications',
        'produit/lieux-evenements',
        'produit/moderation-safety',
        'produit/memoire-relationnelle',
      ],
    },
    {
      type: 'category',
      label: 'API',
      collapsed: false,
      items: [
        'api/rest',
        'api/auth',
        'api/websocket',
        'api/erreurs',
      ],
    },
    {
      type: 'category',
      label: 'Configuration',
      collapsed: false,
      items: [
        'configuration/environnement-backend',
        'configuration/environnement-web',
        'configuration/features-flags',
      ],
    },
    {
      type: 'category',
      label: 'Données et tâches',
      collapsed: false,
      items: [
        'donnees/base-de-donnees',
        'donnees/migrations',
        'donnees/workers-queues',
        'donnees/stockage-recherche',
      ],
    },
    {
      type: 'category',
      label: 'Déploiement',
      collapsed: false,
      items: [
        'deploiement/ci-cd',
        'deploiement/production',
        'deploiement/observabilite',
      ],
    },
    {
      type: 'category',
      label: 'Aide',
      collapsed: false,
      items: [
        'depannage/troubleshooting',
        'depannage/faq',
      ],
    },
  ],
};

export default sidebars;
