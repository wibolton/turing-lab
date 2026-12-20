import { Story } from '../components/Story';
import { References } from '../content/References';

export function App() {
  return (
    <>
      <a className="skip" href="#story">Skip to the experiment</a>
      <nav aria-label="Sections">
        <a className="brand" href="#story">The Turing Lab</a>
        <a href="#references">References</a>
        <a className="coffee" href="https://www.buymeacoffee.com/willjesuis" target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">&#9749;</span>
          <span>Buy me a coffee</span>
        </a>
      </nav>
      <main>
        <h1 className="sr-only">The Turing Lab: how patterns form</h1>
        <Story />
        <References />
      </main>
      <footer style={{ padding: '24px 16px', fontSize: '0.8rem', opacity: 0.8 }}>
        <p>Small print: this site counts visits with <a href="https://www.goatcounter.com/" rel="noopener noreferrer">GoatCounter</a>, a privacy-friendly counter that doesn't use cookies or follow you around other sites. It doesn't store anything on your device; GoatCounter only counts anonymous page visits.</p>
      </footer>
    </>
  );
}
