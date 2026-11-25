export const images = {
  workshop: { file: 'club-building.png', width: 1600, height: 1200, widths: [400, 800, 1280, 1600] },
  meeting: { file: 'club-meeting.png', width: 1600, height: 1200, widths: [400, 800, 1280] },
  eanes: { file: 'eanes-connect-four.jpg', width: 640, height: 640, widths: [400, 640] },
  kit: { file: 'makewater-kit.jpg', width: 1500, height: 1000, widths: [400, 800, 1280] },
  switch: { file: 'mmc-switch-cutout.png', width: 870, height: 600, widths: [400, 800] },
  joystick: { file: 'mmc-joystick.png', width: 372, height: 306, widths: [372] },
  connect: { file: 'mmc-connect-board.jpg', width: 3957, height: 2530, widths: [400, 800] },
} as const;

export type ImageName = keyof typeof images;

export function imageSource<Name extends ImageName>(name: Name, width: (typeof images)[Name]['widths'][number]) {
  return `/images/optimized/${name}-${width}.webp`;
}

export function responsiveImage(name: ImageName, sizes: string) {
  const image = images[name];
  return {
    src: imageSource(name, image.widths[0]),
    srcSet: image.widths.map(width => `${imageSource(name, width)} ${width}w`).join(', '),
    sizes,
    width: image.width,
    height: image.height,
  };
}
