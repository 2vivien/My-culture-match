import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'My Culture Match',
  tagline: 'Documentation publique - réseau social interculturel',
  favicon: 'img/favicon.svg',
  url: 'https://example.org',
  baseUrl: '/docs/',
  organizationName: 'myculturematch',
  projectName: 'docs',
  trailingSlash: false,
  onBrokenLinks: 'throw',
  i18n: {
    defaultLocale: 'fr',
    locales: ['fr'],
  },
  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: '/',
          editUrl: 'https://github.com/',
          showLastUpdateAuthor: false,
          showLastUpdateTime: false,
        },
        blog: {
          showReadingTime: true,
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],
  themeConfig: {
    image: 'img/logo.svg',
    navbar: {
      title: 'My Culture Match',
      logo: {alt: 'Logo My Culture Match', src: 'img/logo.svg'},
      items: [
        {to: '/intro', position: 'left', label: 'Documentation'},
        {to: '/demarrage/quickstart', position: 'left', label: 'Démarrage rapide'},
        {to: '/api/rest', position: 'left', label: 'API'},
        {to: '/blog', position: 'left', label: 'Nouveautés'},
        {type: 'localeDropdown', position: 'right'},
        {
          href: 'https://github.com/',
          label: 'GitHub',
          position: 'right',
          'aria-label': 'Dépôt GitHub',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Documentation',
          items: [
            {label: 'Introduction', to: '/intro'},
            {label: 'Démarrage rapide', to: '/demarrage/quickstart'},
            {label: 'API REST', to: '/api/rest'},
          ],
        },
        {
          title: 'Produit',
          items: [
            {label: 'Fonctionnalités', to: '/produit/vue-ensemble'},
            {label: 'Love', to: '/produit/love'},
            {label: 'Messagerie', to: '/produit/messagerie'},
          ],
        },
        {
          title: 'Ressources',
          items: [
            {label: 'Nouveautés', to: '/blog'},
            {label: 'Dépannage', to: '/depannage/troubleshooting'},
            {label: 'FAQ', to: '/depannage/faq'},
          ],
        },
      ],
      copyright: `My Culture Match - documentation publique. Construit avec Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash'],
    },
    colorMode: {
      defaultMode: 'light',
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
    announcementBar: {
      id: 'support_us',
      content:
        'Documentation publique My Culture Match - version actuelle du dépôt. Voir <a target="_blank" rel="noopener noreferrer" href="/docs/demarrage/quickstart">le démarrage rapide</a>.',
      backgroundColor: '#eef7ee',
      textColor: '#14532d',
      isCloseable: true,
    },
    docs: {
      sidebar: {
        hideable: false,
        autoCollapseCategories: false,
      },
    },
    tableOfContents: {
      minHeadingLevel: 2,
      maxHeadingLevel: 3,
    },
    algolia: undefined,
  } satisfies Preset.ThemeConfig,
};

export default config;
