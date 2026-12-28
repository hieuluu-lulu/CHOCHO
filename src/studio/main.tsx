import { createRoot } from 'react-dom/client';
import { Mishap } from './Mishap';
import { ReviewStore } from './review/reviewStore';
import { StudioDoor } from './StudioDoor';

const host = document.getElementById('studio-root');
if (!host) throw new Error('The page has no #studio-root.');

createRoot(host).render(
  <Mishap>
    <StudioDoor reviews={new ReviewStore(window.localStorage)} />
  </Mishap>,
);
