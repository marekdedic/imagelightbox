/**
 * The accessible names of the lightbox controls, read by screen readers.
 */
export interface ILBLabels {
  close: string;
  dialog: string;
  fullscreen: string;
  // Announced once an image has been loading for a while, if the activity indicator is shown
  loading: string;
  // Images are numbered from 1
  navigation(imageNumber: number): string;
  navigationGroup: string;
  next: string;
  // Announced on each image shown, images are numbered from 1
  position(imageNumber: number, imageCount: number): string;
  previous: string;
}

export interface ILBOptions {
  activity: boolean;
  allowedTypes: string;
  animationSpeed: number;
  arrows: boolean;
  button: boolean;
  cachedImages: number;
  caption: boolean;
  enableKeyboard: boolean;
  fullscreen: boolean;
  gutter: number;
  history: boolean;
  labels: Partial<ILBLabels>;
  navigation: boolean;
  overlay: boolean;
  preloadNext: boolean;
  quitOnDocClick: boolean;
  quitOnEnd: boolean;
  quitOnImgClick: boolean;
}

// With the label defaults filled in
export interface ResolvedOptions extends ILBOptions {
  labels: ILBLabels;
}
