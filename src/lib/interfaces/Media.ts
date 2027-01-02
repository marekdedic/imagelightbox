/**
 * An image or video that a view shows, together with the outcome of loading it.
 */
export interface Media {
  readonly element: HTMLImageElement | HTMLVideoElement;
  /**
   * Whether a click on it navigates, or closes the lightbox with
   * quitOnImgClick. A click on a video, or on its controls, does neither.
   */
  readonly navigatesOnClick: boolean;
  /**
   * Calls the callback with false once the media fails to load and with true
   * once it loads, straight away for what has already happened. A failure may
   * be followed by a load, but nothing follows a load. Returns a function that
   * drops the callback.
   */
  onSettled(callback: (loaded: boolean) => void): () => void;
  /**
   * Called once it has transitioned in.
   */
  shown(): void;
  /**
   * Whether a drag on it is a swipe. Touches on a video's native controls reach
   * the video itself, so a drag along its seek bar would be taken for one.
   */
  swipeable(): boolean;
}
