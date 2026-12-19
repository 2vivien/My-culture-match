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
        <p className="hero__subtitle">Bienvenue sur My Culture Match : les cultures, les traditions et les rencontres, expliqués simplement.</p>
        <div>
          <Link className="button button--secondary button--lg" to="/decouvrir/comment-ca-marche">Comment ça marche ?</Link>
          {'  '}
          <Link className="button button--outline button--secondary button--lg" to="/compte/creer-compte">Créer mon compte</Link>
        </div>
      </div>
    </header>
  );
}

const cards: {title: string; text: string; link: string; cta: string}[] = [
  {title: 'Découvrir le fil', text: 'Lisez, aimez, commentez et partagez les publications des personnes que vous suivez et de vos communautés.', link: '/decouvrir/fil-et-publications', cta: 'Voir le fil'},
  {title: 'Rejoindre une communauté', text: 'Une communauté rassemble les personnes autour d\'une culture ou d\'une tradition commune. Trouvez la vôtre, ou créez-la.', link: '/decouvrir/communautes', cta: 'Découvrir les communautés'},
  {title: 'Créer un compte', text: 'Inscrivez-vous avec votre e-mail, Google ou Apple, puis complétez votre profil en quelques minutes.', link: '/compte/creer-compte', cta: 'Pas à pas'},
  {title: 'Love, les rencontres', text: 'Décrivez votre recherche, recevez des suggestions et répondez aux demandes, à votre rythme.', link: '/echanger/love', cta: 'Comprendre Love'},
  {title: 'Messagerie', text: 'Échangez des messages, réagissez, et préparez même un message à découvrir plus tard.', link: '/echanger/messagerie', cta: 'Voir la messagerie'},
  {title: 'Sécurité et vie privée', text: 'Signalez, bloquez, masquez, et réglez qui peut vous contacter et vous découvrir.', link: '/securite', cta: 'Me protéger'},
  {title: 'Nos algorithmes, en clair', text: 'Comment le fil est classé, d\'où viennent les suggestions, et comment Love propose des rencontres : tout est expliqué simplement.', link: '/algorithmes/presentation', cta: 'Comprendre nos choix'},
  {title: 'Ressources', text: 'À propos, publicité, Pro en version bêta, presse, carrières, règles et confidentialité : le projet en toute transparence.', link: '/ressources/apropos', cta: 'Explorer les ressources'},
];

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout title={`${siteConfig.title} - Guide du visiteur`} description="Guide visiteur de My Culture Match : bienvenue, communautés, fil, Love, messagerie, sécurité et aide, en langage simple.">
      <HomepageHeader />
      <main className="container margin-vert--lg">
        <div className="row">
          {cards.map((c) => (
            <div className="col col--4" key={c.title}>
              <div className="card margin-bottom--md"><div className="card__body">
                <h3>{c.title}</h3>
                <p>{c.text}</p>
                <Link to={c.link}>{c.cta}</Link>
              </div></div>
            </div>
          ))}
        </div>
        <div className="alert alert--success margin-top--md" role="note">
          <strong>Bienvenue !</strong> Ce guide vous accompagne pas à pas, sans technique : commencez par <Link to="/decouvrir/comment-ca-marche">comment ça marche</Link>, puis laissez-vous guider. En production, ce guide est servi sous <code>/docs/</code> du site My Culture Match ; en développement, il est disponible sur <code>http://localhost:3100/docs/</code>.
        </div>
      </main>
    </Layout>
  );
}
