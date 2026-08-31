/*
 * EcosystemSuccession.jsx — React wrapper.
 *
 * The scene itself is framework-free (js/ecosystem.js) so the same code runs
 * on the vanilla pages and inside React. This file is only the bridge: mount,
 * keep props in sync, tear down.
 *
 *   <EcosystemSuccession initialTrees={10} live={false} />
 *
 * live=true reads the real tree counter from the donation backend and locks
 * the slider to it. live=false drives the scene from the slider.
 */

import { useEffect, useRef } from 'react';
import { createEcosystemSuccession } from '../js/ecosystem.js';
import successionData from '../data/succession-stages.json';
import '../styles/ecosystem.css';

export default function EcosystemSuccession({
  initialTrees = 0,
  live = false,
  endpoint = '/api/trees/total',
  lang = 'en',
  mode = 'slider',
  soundBase = null,
  seed,
  data = successionData,
  donorNudge = false,
  onStage,
  className = '',
}) {
  const hostRef = useRef(null);
  const apiRef = useRef(null);
  const onStageRef = useRef(onStage);
  onStageRef.current = onStage;

  // Rebuilt only when something structural changes. Tree count changes go
  // through setTrees below so the scene tweens instead of remounting.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let api = null;
    let cancelled = false;

    const mount = () => {
      if (cancelled || api) return;
      api = createEcosystemSuccession(host, {
        data,
        initialTrees,
        live,
        endpoint,
        lang,
        mode,
        soundBase,
        seed,
        donorNudge,
        onStage: (s) => onStageRef.current?.(s),
      });
      apiRef.current = api;
    };

    // Lazy: nothing below the fold builds its SVG until it is close to view.
    let observer = null;
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            mount();
            observer.disconnect();
          }
        },
        { rootMargin: '200px' },
      );
      observer.observe(host);
    } else {
      mount();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      api?.destroy();
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, live, endpoint, lang, mode, soundBase, seed, donorNudge]);

  // Donor confirmation reuse: the count can change under us (a second gift in
  // the same session). Tween to it rather than rebuilding the forest.
  useEffect(() => {
    if (live) return;
    apiRef.current?.setTrees(initialTrees);
  }, [initialTrees, live]);

  return <div ref={hostRef} className={className} />;
}
