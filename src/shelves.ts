/** Placeholder library backdrop: a deterministic wall of book spines, as SVG. */
export function drawShelves(): string {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const between = (min: number, max: number) => min + random() * (max - min);
  const spines = ['#5a2f24', '#34483d', '#6b4a2b', '#2d3a46', '#7a5a36', '#43302a', '#4d5140', '#8a7350', '#3b2420'];

  const width = 1600;
  const shelfHeight = 170;
  const bay = 400;
  let svg = '';

  for (let row = 0; row < 4; row++) {
    const floor = (row + 1) * shelfHeight - 16;
    for (let x = 0; x < width; ) {
      const w = between(13, 34);
      const h = between(98, 142);
      if (random() > 0.05) {
        const color = spines[Math.floor(random() * spines.length)];
        svg += `<rect x="${x}" y="${floor - h}" width="${w - 1.5}" height="${h}" rx="2" fill="${color}"/>`;
        svg += `<rect x="${x}" y="${floor - h}" width="${w - 1.5}" height="${h}" rx="2" fill="url(#round)"/>`;
        if (random() > 0.45) {
          svg += `<path d="M${x} ${floor - h + 18}h${w - 1.5}M${x} ${floor - 22}h${w - 1.5}" stroke="#a68a58" stroke-width="2.5" opacity=".6"/>`;
        }
      }
      x += w;
    }
    svg += `<rect y="${floor}" width="${width}" height="16" fill="url(#wood)"/>`;
  }
  for (let x = 0; x <= width; x += bay) {
    svg += `<rect x="${x - 14}" width="28" height="700" fill="url(#post)"/>`;
  }

  return `<svg viewBox="0 0 ${width} 680" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="round"><stop stop-color="#000" stop-opacity=".5"/><stop offset=".35" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
      <linearGradient id="wood" x2="0" y2="1"><stop stop-color="#7a573d"/><stop offset="1" stop-color="#2e1d13"/></linearGradient>
      <linearGradient id="post"><stop stop-color="#2e1d13"/><stop offset=".5" stop-color="#654630"/><stop offset="1" stop-color="#2e1d13"/></linearGradient>
    </defs>
    <rect width="${width}" height="680" fill="#150d08"/>${svg}</svg>`;
}
