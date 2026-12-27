import { useEffect, useState } from 'react';

interface DeviceCapability {
  canRender3D: boolean;
  prefersReducedMotion: boolean;
}

export function useDeviceCapability(): DeviceCapability {
  const [state, setState] = useState<DeviceCapability>({
    canRender3D: false,
    prefersReducedMotion: false,
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compute = () => {
      const reduced = mediaQuery.matches;
      const cores = navigator.hardwareConcurrency ?? 4;
      const memory = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
      const lowEndDevice = cores <= 2 || memory <= 2;

      let webglOk = false;
      try {
        const canvas = document.createElement('canvas');
        webglOk = Boolean(
          window.WebGLRenderingContext &&
            (canvas.getContext('webgl2') || canvas.getContext('webgl'))
        );
      } catch {
        webglOk = false;
      }

      setState({
        canRender3D: !reduced && !lowEndDevice && webglOk,
        prefersReducedMotion: reduced,
      });
    };

    compute();
    mediaQuery.addEventListener('change', compute);
    return () => mediaQuery.removeEventListener('change', compute);
  }, []);

  return state;
}
