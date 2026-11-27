// Idle atmosphere over the battlefield: a few guttering candles at the board's corners and embers
// drifting up through the murk. Pure CSS animation (transform/opacity only), so it stays cheap.
import { memo } from 'react';

const EMBERS = Array.from({ length: 16 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 91.7 + n * 13.3) + 1) / 2);
  return {
    left: `${4 + r(1) * 92}%`,
    dur: `${9 + r(2) * 9}s`,
    delay: `${-r(3) * 18}s`,
    drift: `${(r(4) - 0.5) * 12}em`,
    size: `${0.18 + r(5) * 0.22}em`,
  };
});

const CANDLES = ['fx-c-tl', 'fx-c-tr', 'fx-c-bl', 'fx-c-br'];

export const Ambient = memo(function Ambient() {
  return (
    <div className="fx-ambient" aria-hidden="true">
      {CANDLES.map((c, i) => (
        <span key={c} className={`fx-candle ${c}`} style={{ ['--fl' as string]: `${2.1 + i * 0.37}s` }}>
          <i className="fx-halo" /><i className="fx-flame" /><i className="fx-wax" />
        </span>
      ))}
      {EMBERS.map((e, i) => (
        <i
          key={i}
          className="fx-ember"
          style={{ left: e.left, width: e.size, height: e.size, ['--dur' as string]: e.dur, ['--delay' as string]: e.delay, ['--drift' as string]: e.drift }}
        />
      ))}
    </div>
  );
});
