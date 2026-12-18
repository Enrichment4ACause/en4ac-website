import type { ImageName } from './images';

type SitePath = `/images/${string}`;

export interface Partner {
  name: string;
  logo: SitePath;
  url: `https://${string}`;
  /** Display size in px at 1rem = 16px. Heights differ so square and wide logos carry similar visual weight. */
  width: number;
  height: number;
}

export const makersMakingChange: Partner = {
  name: 'Makers Making Change', url: 'https://www.makersmakingchange.com/', logo: '/images/mmc-logo.svg', width: 140, height: 44,
};

// Nonprofits in the homepage marquee. Logos are transparent PNG/SVG so they sit on any background.
export const partners: readonly Partner[] = [
  { name: 'MakeWater', url: 'https://www.makewater.org/', logo: '/images/makewater-logo.png', width: 89, height: 52 },
  makersMakingChange,
  { name: 'Eanes Assistive Technology', url: 'https://www.eanesisd.net/dept/sped', logo: '/images/eanes-logo.png', width: 120, height: 44 },
  { name: 'Texas Energy Poverty Research Institute', url: 'https://tepri.org/', logo: '/images/tepri-logo.png', width: 117, height: 46 },
  { name: 'Bayou City Waterkeeper', url: 'https://bayoucitywaterkeeper.org/', logo: '/images/bcwk-logo.png', width: 180, height: 38 },
  { name: 'CPATH Texas', url: 'https://cpathtexas.org/', logo: '/images/cpath-logo.png', width: 103, height: 56 },
  { name: 'Follow The Beep Foundation', url: 'https://www.followthebeepfoundation.com/', logo: '/images/follow-the-beep-logo.png', width: 72, height: 64 },
];

export interface School {
  name: string;
  url: `https://${string}`;
  /** One-color silhouette, tinted with the text color through a CSS mask. */
  mark: SitePath;
  colorMark: SitePath;
  /** Optical height in rem; width follows the mark's aspect ratio. */
  height: number;
  aspect: number;
}

// Member schools, left to right. Westlake sits in the middle, one step larger.
export const schools: readonly School[] = [
  {
    name: 'Round Rock High School', url: 'https://rrhs.roundrockisd.org/',
    mark: '/images/schools/roundrock.png', colorMark: '/images/schools/roundrock-color.png',
    height: 1.85, aspect: 480 / 367,
  },
  {
    name: 'Westlake High School', url: 'https://whs.eanesisd.net/',
    mark: '/images/schools/westlake.png', colorMark: '/images/schools/westlake-color.png',
    height: 2.5, aspect: 480 / 374,
  },
  {
    name: 'Liberal Arts and Science Academy', url: 'https://lasa.austinschools.org/',
    mark: '/images/schools/lasa.png', colorMark: '/images/schools/lasa-color.png',
    height: 2.25, aspect: 427 / 480,
  },
];

export const stats = [
  { value: '60+', label: 'Student members' },
  { value: '100+', label: 'Volunteer hours' },
  { value: '3', label: 'Chapters' },
] as const;

/** A project image: a responsive photo from the image registry, or a single static file (render, drawing, screenshot). */
export type WorkImage =
  | { kind: 'photo'; name: ImageName; position?: string; note?: string }
  | { kind: 'file'; src: SitePath; width: number; height: number; fit: 'cover' | 'contain'; position?: string };

export interface WorkItem {
  id: string;
  title: string;
  text: string;
  image: WorkImage;
  alt: string;
  facts: readonly (readonly [label: string, value: string])[];
}

// "Selected work" rows on the homepage, in display order.
export const work: readonly WorkItem[] = [
  {
    id: 'makewater',
    title: 'MakeWater coding kit',
    text: 'A circuit board, light-sensor code and an enclosure that let students measure water pollution. MakeWater accepted the design and is working on its look next.',
    image: { kind: 'photo', name: 'kit' },
    alt: 'MakeWater coding kit with a blue enclosure, micro:bit, water container and cables',
    facts: [['Partner', 'MakeWater'], ['Work', 'PCB, firmware, CAD enclosure'], ['Status', 'Delivered']],
  },
  {
    id: 'texas-community-lens',
    title: 'Texas community lens',
    text: '596 data center sites mapped against CDC vulnerability scores for every census tract in Texas.',
    image: { kind: 'file', src: '/images/work/texas-community-lens.webp', width: 1280, height: 800, fit: 'cover', position: 'top left' },
    alt: 'Texas community lens map of data centers and nearby census tracts',
    facts: [['Work', 'Data pipeline, web map'], ['Status', 'Built']],
  },
  {
    id: 'connect-four',
    title: 'Accessible Giant Connect Four',
    text: 'For Eanes Assistive Technology. An oversized board and pieces that more students can reach, handle and play together.',
    image: { kind: 'photo', name: 'eanes', position: '50% 35%', note: 'Representative image' },
    alt: 'A child placing a disc in a giant Connect Four board',
    facts: [['Partner', 'Eanes ISD'], ['Status', 'Designing']],
  },
];
