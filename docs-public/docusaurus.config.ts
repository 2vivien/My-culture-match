import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'My Culture Match',
  tagline: 'Le guide du visiteur - cultures, traditions et rencontres',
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
        {to: '/bienvenue', position: 'left', label: 'Guide'},
        {to: '/decouvrir/comment-ca-marche', position: 'left', label: 'Découvrir'},
        {to: '/compte/creer-compte', position: 'left', label: 'Mon compte'},
        {to: '/aide/faq', position: 'left', label: 'Aide'},
        {to: '/algorithmes/presentation', position: 'left', label: 'Nos algorithmes'},
        {to: '/ressources/apropos', position: 'left', label: 'Ressources'},
        {to: '/blog', position: 'left', label: 'Nouveautés'},
        {type: 'localeDropdown', position: 'right'},
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'À propos',
          items: [
            {label: 'À propos de My Culture Match', to: '/ressources/apropos'},
            {label: 'Presse', to: '/ressources/presse'},
            {label: 'Carrières', to: '/ressources/carrieres'},
            {label: 'Blog et nouveautés', to: '/blog'},
          ],
        },
        {
          title: 'Ressources',
          items: [
            {label: 'Publicité', to: '/ressources/publicite'},
            {label: 'Plateforme développeurs', to: '/ressources/plateforme-developpeurs'},
            {label: 'MyCultureMatch Pro (BETA)', to: '/ressources/pro-beta'},
            {label: 'Le meilleur de MyCultureMatch', to: '/ressources/best-of-myculturematch'},
            {label: 'Le meilleur de la culture', to: '/ressources/best-of-culture'},
          ],
        },
        {
          title: 'Légal et confiance',
          items: [
            {label: 'Les règles de MyCultureMatch', to: '/ressources/regles'},
            {label: 'Politique de confidentialité', to: '/ressources/politique-confidentialite'},
            {label: 'Sécurité', to: '/securite'},
            {label: 'Confidentialité et consentement', to: '/securite/confidentialite'},
          ],
        },
        {
          title: 'Aide',
          items: [
            {label: 'Questions fréquentes', to: '/aide/faq'},
            {label: 'Aide et support', to: '/aide'},
            {label: 'Nos algorithmes', to: '/algorithmes/presentation'},
            {label: 'La vie des communautés', to: '/communaute/roles'},
            {label: 'Comment ça marche', to: '/decouvrir/comment-ca-marche'},
          ],
        },
      ],
      copyright: `My Culture Match - le guide du visiteur. Fait avec soin pour découvrir les cultures.`,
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
        'Bienvenue dans le guide My Culture Match : <a target="_blank" rel="noopener noreferrer" href="/docs/decouvrir/comment-ca-marche">comment ça marche</a> ?',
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
