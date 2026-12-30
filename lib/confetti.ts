const COLORS = ['#ff6a3d', '#ffb199', '#ffffff', '#ffd166', '#8e8e97'];

/** A short burst from the middle of the screen. Does nothing for people who asked for less motion. */
export function confetti(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  const draw = canvas.getContext('2d');
  if (!draw) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  const width = innerWidth;
  const height = innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  draw.scale(scale, scale);

  const pieces = Array.from({ length: 110 }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
    const speed = 9 + Math.random() * 11;
    return {
      x: width / 2,
      y: height * 0.46,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 5 + Math.random() * 6,
      h: 8 + Math.random() * 7,
      turn: Math.random() * 6,
      spin: (Math.random() - 0.5) * 0.3,
      color: COLORS[i % COLORS.length]!,
    };
  });

  const FRAMES = 130;
  let frame = 0;
  const tick = () => {
    draw.clearRect(0, 0, width, height);
    for (const piece of pieces) {
      piece.vy += 0.34;
      piece.vx *= 0.985;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.turn += piece.spin;
      draw.save();
      draw.translate(piece.x, piece.y);
      draw.rotate(piece.turn);
      draw.globalAlpha = Math.max(0, 1 - frame / FRAMES);
      draw.fillStyle = piece.color;
      draw.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h * Math.abs(Math.cos(piece.turn * 1.7)));
      draw.restore();
    }
    if (++frame < FRAMES) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}
