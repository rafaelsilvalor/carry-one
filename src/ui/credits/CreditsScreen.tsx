import { useLayoutEffect, useRef } from 'react';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import '../screens.css';
import { Water, WaterEdge } from '../water/Water';
import { credits } from './credits';
import './credits.css';

/** Whose open work is in the game, as each license asks: title, author, address, license and changes. */
export function CreditsScreen({ onStart }: { onStart(): void }) {
  const { text } = useI18n();
  const back = useRef<HTMLButtonElement>(null);
  // A phone comes here from the end of the start.
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, []);
  return (
    <main className="screen credits">
      <Water hasCredits />
      <WaterEdge />
      <div className="screen-body">
        <h1>{text('credits.title')}</h1>
        <ul className="prose">
          {credits.map(({ work, kind, author, guests, address, license, change, excerpt = 0 }) => (
            <li key={work}>
              <a className="credits-work" href={address} target="_blank" rel="noopener">
                {work}
              </a>{' '}
              <span>
                {text(kind)}: {author}. {guests === undefined ? null : `${text('credit.with')}: ${guests}. `}
                <a href={license.address} target="_blank" rel="noopener license">
                  {license.name}
                </a>
                . {change === undefined ? null : text(change, { seconds: excerpt })}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="screen-actions">
        <PlayButton ref={back} isBack onPlay={onStart}>
          {text('credits.back')}
        </PlayButton>
      </div>
    </main>
  );
}
