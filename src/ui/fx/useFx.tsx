// Visual effects for the battle. The engine records `g.fx` events; after each state change the battle calls
// `process` to turn new events into on-screen effects positioned over the relevant elements.
// The heavy lifting lives in FxDirector (imperative DOM, Web Animations, a canvas particle layer).
import { useCallback, useRef, type ReactElement, type RefObject } from 'react';
import type { Game } from '../../game/types';
import { FxDirector } from './director';

export { delay, reducedMotion } from './director';
export type { FxContext } from './director';

let key = 0;
export const nextKey = () => ++key;

export type FxApi = FxDirector & { layer: ReactElement };

export function useFx(rootRef: RefObject<HTMLDivElement | null>, getGame: () => Game, pov: 0 | 1): FxApi {
  const ref = useRef<FxDirector | null>(null);
  if (!ref.current) ref.current = new FxDirector(() => rootRef.current, getGame, pov);
  const d = ref.current;
  const canvasRef = useCallback((c: HTMLCanvasElement | null) => d.p.attach(c), [d]);
  const ghostRef = useCallback((e: HTMLDivElement | null) => { d.ghostLayer = e; }, [d]);
  const floatRef = useCallback((e: HTMLDivElement | null) => { d.floatLayer = e; }, [d]);
  const layerRef = useRef<ReactElement | null>(null);
  if (!layerRef.current) {
    layerRef.current = (
      <div className="fx-layer" aria-hidden="true">
        <div className="fx-ghosts" ref={ghostRef} />
        <canvas className="fx-canvas" ref={canvasRef} />
        <div className="fx-floats" ref={floatRef} />
      </div>
    );
  }
  return Object.assign(d, { layer: layerRef.current }) as FxApi;
}
