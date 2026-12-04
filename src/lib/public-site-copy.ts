export const publicCopyKeys = [
  'hero.eyebrow', 'hero.title', 'hero.checkIn', 'mission.intro', 'mission.title', 'mission.cta',
  'support.title', 'support.cta', 'impact.title', 'actions.title', 'next.title', 'next.description',
  ...['education', 'mentoring', 'leadership'].flatMap(id => [`support.${id}.title`, `support.${id}.description`]),
  ...[0, 1, 2, 3, 4].flatMap(id => [`impact.${id}.title`, `impact.${id}.description`]),
  'transition.title', 'transition.cta',
  ...[0, 1, 2].flatMap(id => [`community.${id}.title`, ...[0, 1].map(paragraph => `community.${id}.${paragraph}`)]),
  ...[0, 1, 2, 3].map(id => `actions.${id}.title`),
];

export const publicImageKeys = [
  ...Array.from({ length: 16 }, (_, index) => `hero.photo.${index}`),
  'mission.photo',
  ...['education', 'mentoring', 'leadership'].map(id => `support.${id}.photo`),
  ...[0, 1, 2, 3, 4].map(id => `impact.${id}.photo`),
  ...[0, 1, 2].map(id => `community.${id}.photo`),
];
