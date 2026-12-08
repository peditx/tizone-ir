export type VideoProject = {
  id: number;
  file: string;
  src: string;
  thumb: string;
  title: string;
};

const FILES = [
  'Dubai.mp4',
  'Anubis Gold(1).mp4',
  'Final Test.mp4',
  'IMG_9022.MP4',
  'Mazyiar Sooratshorter.mp4',
  'Nodool.mp4',
  'P25.mp4',
  'Summe 3 Facial Marhale 2.mp4',
  'Summe 3 facial marhale 3.mp4',
  'Summe teaser 1 ver 3.mp4',
  'Summe teaser 2.mp4',
  'p15.mp4',
  'p19 (2).mp4',
  'p19.mp4',
  'سفیدی دندان راز(1).mp4',
  'شامپو گیاهی(3).mp4',
  'شب یلدا.mp4',
];

// The apex edge stalls on media range requests; `www` serves the same files fast.
const VIDEO_HOST = import.meta.env.PROD ? 'https://www.tizone.ir' : '';

export const VIDEO_PROJECTS: VideoProject[] = FILES.map((file, i) => {
  const title = file.replace(/\.[^.]+$/, '');
  return {
    id: i + 1,
    file,
    src: `${VIDEO_HOST}/videos/${encodeURIComponent(file)}?v=2`,
    thumb: `/thumbs/${encodeURIComponent(title)}.jpg`,
    title,
  };
});
