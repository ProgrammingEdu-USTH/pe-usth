'use client';

import { useState } from 'react';

import { mangYeu } from '@/lib/tai-python';

import { scenePath, type StageSlip } from './stage-slips';
import type { SlipStep } from './useSlipPlay';
import styles from './stage-scene.module.css';

type Shot = { slip: StageSlip; state: 'truoc' | 'sau'; sizes: string; onLoad?: () => void };

function Shot({ slip, state, sizes, onLoad }: Shot) {
  const [small, big] = [720, 1180].map((w) => scenePath(slip, state, w as 720 | 1180));
  return (
    <picture data-luc={state}>
      <source srcSet={`${small} 720w, ${big} 1180w`} sizes={sizes} />
      <img src={small} width={1180} height={1015} alt="" decoding="async" onLoad={onLoad} />
    </picture>
  );
}

export function StageScene({ slip, step, sizes }: { slip: StageSlip; step: SlipStep; sizes: string }) {
  const [ready, setReady] = useState(false);
  return (
    <figure className={styles.scene} data-ran={step === 3 ? '' : undefined} data-look-up={slip.lookUp && ''} data-tranh="">
      <div className={styles.frame}>
        <Shot slip={slip} state="truoc" sizes={sizes} onLoad={() => setReady(!mangYeu())} />
        {(ready || step > 0) && <Shot slip={slip} state="sau" sizes={sizes} />}
      </div>
      <figcaption>{slip.story}</figcaption>
    </figure>
  );
}
