import { Story } from '../components/Story';
import { References } from '../content/References';

export function App() {
  return (
    <>
      <a className="skip" href="#story">Skip to the experiment</a>
      <nav aria-label="Sections">
        <a className="brand" href="#story">The Turing Lab</a>
        <a href="#references">References</a>
      </nav>
      <main>
        <h1 className="sr-only">The Turing Lab: how patterns form</h1>
        <Story />
        <References />
      </main>
      <footer className="site-footer">
        <a href="https://www.buymeacoffee.com/willjesuis" target="_blank" rel="noopener noreferrer">Buy me a coffee</a>
      </footer>
    </>
  );
}
