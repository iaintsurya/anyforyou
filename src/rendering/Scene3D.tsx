import * as THREE from 'three';
import { useEffect, useRef, useCallback } from 'react';
import { BG_COLOR, FOG_DENSITY, BREAKPOINT_MOBILE, TIMELINE } from '../config';
import { Bouquet } from '../artwork/Bouquet';
import { Stars } from '../atmosphere/Stars';

export interface Scene3DProps {
  onFallback?: () => void;
}

/* ------------------------------------------------------------------ */
/*  Scene3D                                                           */
/*                                                                     */
/*  Three.js scene rendered imperatively inside a React container so   */
/*  the animation loop never triggers React re-renders.                */
/* ------------------------------------------------------------------ */

export default function Scene3D({ onFallback }: Scene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const bouquetRef = useRef<Bouquet | null>(null);
  const starsRef = useRef<Stars | null>(null);
  const runningRef = useRef(true);
  const frameIdRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const mobileRef = useRef(false);
  const onFallbackRef = useRef(onFallback);

  onFallbackRef.current = onFallback;

  const onResize = useCallback(() => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const container = containerRef.current;
    if (!renderer || !camera || !container) return;
    const width = container.clientWidth;
    const height = container.clientHeight;
    const m = width <= BREAKPOINT_MOBILE;
    if (m !== mobileRef.current) {
      mobileRef.current = m;
      setCamera(m);
      const oldBouquet = bouquetRef.current;
      if (oldBouquet && sceneRef.current) {
        sceneRef.current.remove(oldBouquet.group);
        oldBouquet.dispose();
      }
      bouquetRef.current = new Bouquet({ mobile: m });
      sceneRef.current!.add(bouquetRef.current.group);
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }, []);

  const setCamera = (m: boolean) => {
    const camera = cameraRef.current;
    if (!camera) return;
    if (m) {
      camera.position.set(0, 0.2, 9.5);
      camera.lookAt(0, 0.5, 0);
    } else {
      camera.position.set(0, 0.4, 10.5);
      camera.lookAt(0, 0.7, 0);
    }
    const container = containerRef.current;
    if (container) {
      camera.aspect = container.clientWidth / container.clientHeight;
    }
    camera.updateProjectionMatrix();
  };

  const animate = () => {
    if (!runningRef.current) return;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const bouquet = bouquetRef.current;
    const stars = starsRef.current;
    if (!renderer || !scene || !camera || !bouquet || !stars) return;
    try {
      const t = (performance.now() - startTimeRef.current) / 1000;
      bouquet.update(t);
      stars.update(t);
      renderer.render(scene, camera);
    } catch (err) {
      console.error('Render error', err);
    }
    frameIdRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let ok = false;
    try {
      const canvas = document.createElement('canvas');
      container.appendChild(canvas);

      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setClearColor(BG_COLOR, 1);
      rendererRef.current = renderer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(BG_COLOR);
      scene.fog = new THREE.FogExp2(BG_COLOR, FOG_DENSITY);
      sceneRef.current = scene;

      mobileRef.current = window.innerWidth <= BREAKPOINT_MOBILE;

      const camera = new THREE.PerspectiveCamera(
        mobileRef.current ? 50 : 45,
        container.clientWidth / container.clientHeight,
        0.1,
        140,
      );
      cameraRef.current = camera;
      setCamera(mobileRef.current);

      // Lighting: soft ambient fill + gentle directional falloff from
      // above, plus a warm top spot so petals read as 3D objects.
      const ambient = new THREE.AmbientLight(0xffffff, 0.7);
      scene.add(ambient);

      const key = new THREE.DirectionalLight(0xffffff, 1.2);
      key.position.set(4, 8, 5);
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xb69bea, 0.5);
      fill.position.set(-4, 4, -4);
      scene.add(fill);

      const top = new THREE.SpotLight(0xfff1e5, 0.7);
      top.position.set(0, 11, 2);
      top.lookAt(0, 1.5, 0);
      top.angle = Math.PI / 5;
      top.penumbra = 0.8;
      scene.add(top);

      const bouquet = new Bouquet({ mobile: mobileRef.current });
      bouquetRef.current = bouquet;
      scene.add(bouquet.group);

      const stars = new Stars(220);
      starsRef.current = stars;
      scene.add(stars.points);

      startTimeRef.current = performance.now();
      runningRef.current = true;
      animate();
      ok = true;
    } catch (err) {
      console.error('WebGL initialisation failed', err);
      onFallbackRef.current?.();
    }

    if (!ok) {
      const renderer = rendererRef.current;
      if (renderer) {
        renderer.dispose();
        rendererRef.current = null;
      }
    }

    window.addEventListener('resize', onResize);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runningRef.current = true;
        const now = performance.now();
        if (now - startTimeRef.current > 300000) {
          startTimeRef.current = now - TIMELINE.idleFrom * 1000;
        }
        animate();
      } else {
        runningRef.current = false;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      runningRef.current = false;
      if (frameIdRef.current) cancelAnimationFrame(frameIdRef.current);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      bouquetRef.current?.dispose();
      starsRef.current?.dispose();
      rendererRef.current?.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      bouquetRef.current = null;
      starsRef.current = null;
      const containerEl = containerRef.current;
      if (containerEl) {
        while (containerEl.firstChild) {
          containerEl.removeChild(containerEl.firstChild);
        }
      }
    };
  }, [onResize]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
