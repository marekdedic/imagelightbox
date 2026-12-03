/**
 * An image or video that a view shows, together with the outcome of loading it.
 */
export interface Media {
  element(): HTMLImageElement | HTMLVideoElement;
  /**
   * Calls the callback with false once the media fails to load and with true once it loads, straight away for what has already happened. A failure may be followed by a load, but nothing follows a load. Returns a function that drops the callback.
   */
  onSettled(callback: (loaded: boolean) => void): () => void;
}
