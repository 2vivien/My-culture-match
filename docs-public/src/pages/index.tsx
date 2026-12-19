import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';

function HomepageHeader() {
  const {siteConfig} = useDocusaurusContext();
  return (
    <header className={clsx('hero hero--primary')}>
      <div className="container">
        <h1 className="hero__title">{siteConfig.title}</h1>
        <p className="hero__subtitle">Réseau social interculturel - documentation publique complète et vérifiée sur le code réel.</p>
        <div>
          <Link className="button button--secondary button--lg" to="/intro">Lire la documentation</Link>
          {'  '}
          <Link className="button button--outline button--secondary button--lg" to="/demarrage/quickstart">Démarrage rapide</Link>
        </div>
      </div>
    </header>
  );
}

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout title={`${siteConfig.title} - Documentation`} description="Documentation publique de My Culture Match : démarrage, architecture, produit, API, configuration, données, déploiement.">
      <HomepageHeader />
      <main className="container margin-vert--lg">
        <div className="row">
          <div className="col col--4">
            <div className="card margin-bottom--md"><div className="card__body">
              <h3>Démarrage</h3>
              <p>Prérequis, installation du backend et du web, Docker Compose, vérification locale en moins de dix minutes.</p>
              <Link to="/demarrage/quickstart">Ouvrir le guide</Link>
            </div></div>
          </div>
          <div className="col col--4">
            <div className="card margin-bottom--md"><div className="card__body">
              <h3>Architecture</h3>
              <p>Hono, Drizzle/PostgreSQL, Redis/BullMQ, Meilisearch, MinIO, socket.io, React 19/Vite/Tailwind 4.</p>
              <Link to="/architecture/vue-ensemble">Voir architecture</Link>
            </div></div>
          </div>
          <div className="col col--4">
            <div className="card margin-bottom--md"><div className="card__body">
              <h3>API et intégration</h3>
              <p>REST /api, format d'erreur, authentification OTP/OAuth, WebSocket temps réel et pagination curseur.</p>
              <Link to="/api/rest">Référence API</Link>
            </div></div>
          </div>
        </div>
        <div className="row">
          <div className="col col--4">
            <div className="card margin-bottom--md"><div className="card__body">
              <h3>Produit</h3>
              <p>Feed, tribus, follows, Love, messagerie temps réel, recherche, lieux, événements, mémoire relationnelle.</p>
              <Link to="/produit/vue-ensemble">Explorer le produit</Link>
            </div></div>
          </div>
          <div className="col col--4">
            <div className="card margin-bottom--md"><div className="card__body">
              <h3>Configuration et données</h3>
              <p>Variables d environnement validées par Zod, workers BullMQ, migrations Drizzle et stockage MinIO.</p>
              <Link to="/configuration/environnement-backend">Variables d environnement</Link>
            </div></div>
          </div>
          <div className="col col--4">
            <div className="card margin-bottom--md"><div className="card__body">
              <h3>Déploiement et aide</h3>
              <p>CI GitHub Actions, build GHCR, observabilité Prometheus/Sentry, dépannage et FAQ.</p>
              <Link to="/deploiement/ci-cd">CI/CD</Link>
            </div></div>
          </div>
        </div>
        <p className="text--center">Version documentée : dépôt courant (backend Hono + web Vite/React). Dernière vérification : routes, env et workers lus dans le code source.</p>
        <div className="alert alert--success margin-top--md" role="note"><strong>URL publique :</strong> en production, ce site est servi sous <code>/docs/</code> du même domaine que l'application web. En développement, le site de documentation écoute sur <code>http://localhost:3100/docs/</code> (port 3100).</div>
      </main>
    </Layout>
  );
}
