/// <reference lib="webworker" />
import { createVoronoi } from './voronoi-renderer';
import type { GalleryCommand } from './voronoi-renderer';

const surface = new OffscreenCanvas(1, 1);
let renderer: ReturnType<typeof createVoronoi> = null;

self.onmessage = async ({ data }: MessageEvent<GalleryCommand>) => {
  try {
    if (data.type === 'init') {
      const gl = surface.getContext('webgl', { antialias: false, alpha: false });
      if (!gl) throw new Error('No worker WebGL');
      renderer = createVoronoi(gl, data.style);
      if (!renderer) throw new Error('Could not initialize the gallery shader');
      const response = await fetch(data.src);
      if (!response.ok) throw new Error('Could not load the gallery image');
      const image = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY' });
      renderer.upload(image);
      image.close();
      self.postMessage('ready');
    } else if (renderer) {
      renderer.draw(data.frame);
      const bitmap = surface.transferToImageBitmap();
      self.postMessage(bitmap, { transfer: [bitmap] });
    }
  } catch {
    self.postMessage('fallback');
  }
};
