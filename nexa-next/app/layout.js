import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@fontsource-variable/plus-jakarta-sans/wght-italic.css';
import './styles.css';
import './responsive.css';
import './catalog.css';

const title = 'Nexa — Desarrollo web, marketing digital y producción audiovisual';
const description = 'Desarrollo de sitios web y aplicaciones, campañas en Meta Ads, pilotaje de dron, cubrimiento de eventos y videos de marca. Nexa, Colombia.';
const url = 'https://www.nexaorigin.com/';
const integrated = process.env.NEXA_STATIC === '1';

export const metadata = {
  title, description,
  alternates: {canonical: url},
  openGraph: {type: 'website', title, description, url, images: [url + 'assets/logo/nexa-logo.png']},
  ...(integrated && {
    manifest: '/manifest.json',
    icons: {icon: '/icon.svg', apple: '/assets/icons/apple-touch-icon.png'},
  }),
};

export const viewport = { themeColor: '#05060b' };

export default function Layout({ children }) {
  return <html lang="es-CO" data-scroll-behavior="smooth"><body>
    {children}
    {integrated && <script src="/js/pwa-register.js" defer/>}
  </body></html>;
}
