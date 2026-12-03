import { useState, useCallback } from 'react';
import Scene3D from './rendering/Scene3D';
import SvgFallback from './fallback/SvgFallback';

/* ------------------------------------------------------------------ */
/*  App                                                               */
/*                                                                     */
/*  The only visible content is the generative bouquet and the tiny   */
/*  `with love` signature at the top centre. Nothing else.            */
/* ------------------------------------------------------------------ */

export default function App() {
  const [fallback, setFallback] = useState(false);

  const onFallback = useCallback(() => {
    setFallback(true);
  }, []);

  return (
    <div className="artwork" data-testid="artwork-root">
      <div className="signature" aria-label="with love">
        <span>with love</span>
      </div>
      {fallback ? <SvgFallback aria-hidden="true" /> : <Scene3D onFallback={onFallback} />}
    </div>
  );
}
