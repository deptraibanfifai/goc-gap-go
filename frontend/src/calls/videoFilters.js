// Each pass is a canvas blend mode, a tint and its maximum opacity. The
// thumbnails and the outgoing video use exactly the same drawing operations.
export const filters = [
  { id: 'original', name: 'Gốc', passes: [] },
  { id: 'warm', name: 'Nắng ấm', passes: [['soft-light', '#ffac53', .68], ['screen', '#ff9040', .12]] },
  { id: 'cool', name: 'Mát dịu', passes: [['soft-light', '#65bcff', .6], ['screen', '#8ce3ff', .12]] },
  { id: 'film', name: 'Phim', passes: [['color', '#c89457', .42], ['multiply', '#ffe4cd', .6], ['screen', '#253946', .45]] },
  { id: 'mono', name: 'Đen trắng', passes: [['color', '#808080', 1]] },
];

export function paintFrame(context, source, filter, strength) {
  const { width, height } = context.canvas;
  const scale = Math.max(width / source.videoWidth, height / source.videoHeight);
  const w = source.videoWidth * scale, h = source.videoHeight * scale;
  context.drawImage(source, (width - w) / 2, (height - h) / 2, w, h);
  context.save();
  for (const [mode, tint, opacity] of filter.passes) {
    context.globalCompositeOperation = mode;
    context.globalAlpha = opacity * strength / 100;
    context.fillStyle = tint;
    context.fillRect(0, 0, width, height);
  }
  context.restore();
}

// Only allocate a second video track while a filter is selected. The original
// camera stays owned by CallEngine so restoring it never requests permission.
export function createFilteredCamera(camera, filter, strength) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx || !canvas.captureStream) throw new Error('Canvas capture unavailable');
  const source = document.createElement('video');
  source.muted = true;
  source.playsInline = true;
  source.srcObject = new MediaStream([camera]);
  const useFrames = typeof source.requestVideoFrameCallback === 'function';
  const interval = 1000 / 24;
  let frame, timeout, track, nextFrame = 0, stopped = false;

  function draw() {
    const { videoWidth, videoHeight } = source;
    if (!videoWidth || !videoHeight) return;
    const scale = Math.min(1, 960 / Math.max(videoWidth, videoHeight));
    const width = Math.round(videoWidth * scale / 2) * 2;
    const height = Math.round(videoHeight * scale / 2) * 2;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (camera.enabled) paintFrame(ctx, source, filter, strength);
    else ctx.clearRect(0, 0, width, height);
  }

  function render(now) {
    if (stopped) return;
    if (camera.enabled && source.readyState >= 2 && now >= nextFrame) {
      draw();
      // Keep the remaining fraction of a frame, e.g. for a 30 fps source.
      nextFrame = Math.max(nextFrame + interval, now);
    }
    frame = useFrames ? source.requestVideoFrameCallback(render) : requestAnimationFrame(render);
  }

  return {
    async start() {
      try {
        await Promise.race([
          source.play(),
          new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Camera timeout')), 5000); }),
        ]);
      } finally { clearTimeout(timeout); }
      if (stopped || !source.videoWidth) throw new Error('Camera unavailable');
      draw();
      const stream = canvas.captureStream(24);
      [track] = stream.getVideoTracks();
      track.enabled = camera.enabled;
      nextFrame = performance.now() + interval;
      render(performance.now());
      return stream;
    },
    setEffect(next, amount) {
      filter = next;
      strength = amount;
    },
    setEnabled(enabled) {
      if (track) track.enabled = enabled;
      if (!enabled) ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    stop() {
      stopped = true;
      clearTimeout(timeout);
      if (frame != null) {
        if (useFrames) source.cancelVideoFrameCallback(frame);
        else cancelAnimationFrame(frame);
      }
      track?.stop();
      source.pause();
      source.srcObject = null;
    },
  };
}
