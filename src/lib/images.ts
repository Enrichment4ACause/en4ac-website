// Photos served as responsive WebP. `npm run prepare:images` writes each width to /images/optimized/.
export const images = {
  workshop: { file: 'club-building.png', width: 1600, height: 1200, widths: [400, 800, 1280, 1600] },
  meeting: { file: 'club-meeting.png', width: 1600, height: 1200, widths: [400, 800, 1280] },
  team: { file: 'club-team.png', width: 1200, height: 1600, widths: [400, 800, 1200] },
  research: { file: 'club-research.png', width: 1200, height: 1600, widths: [400, 800, 1200] },
  eanes: { file: 'eanes-connect-four.jpg', width: 640, height: 640, widths: [400, 640] },
  kit: { file: 'makewater-kit.jpg', width: 1500, height: 1000, widths: [400, 800, 1280] },
} as const;

export type ImageName = keyof typeof images;

export function imageSource<Name extends ImageName>(name: Name, width: (typeof images)[Name]['widths'][number]) {
  return `/images/optimized/${name}-${width}.webp`;
}

// Props for an <img>: smallest width as src, every width in srcset.
export function responsiveImage(name: ImageName, sizes: string) {
  const image = images[name];
  return {
    src: imageSource(name, image.widths[0]),
    srcset: image.widths.map(width => `${imageSource(name, width)} ${width}w`).join(', '),
    sizes,
    width: image.width,
    height: image.height,
  };
}
