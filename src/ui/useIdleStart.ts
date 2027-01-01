import { useEffect, useRef } from 'react';

/** Once per visit: after somebody touches the page, it is theirs. */
let spent = false;

/** In the gallery, many people only look. If nobody touches the page, the example starts by itself.
 *  Moving the mouse puts it off, a click or a key cancels it, and reduced motion waits for the click. */
export function useIdleStart(on: boolean, run: () => void, ms = 3500) {
  const go = useRef(run); go.current = run;
  useEffect(() => {
    if (!on || spent || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0;
    const stop = () => { clearTimeout(id); removeEventListener('pointermove', arm); removeEventListener('pointerdown', touched, true); removeEventListener('keydown', touched, true); document.removeEventListener('visibilitychange', arm); };
    const touched = () => { spent = true; stop(); };
    const arm = () => { clearTimeout(id); if (!document.hidden) id = window.setTimeout(() => { touched(); go.current(); }, ms); };
    addEventListener('pointermove', arm); addEventListener('pointerdown', touched, true); addEventListener('keydown', touched, true); document.addEventListener('visibilitychange', arm); arm();
    return stop;
  }, [on, ms]);
}
