import type { VideoSourceOptions } from "./VideoSourceOptions";

export interface VideoOptions {
  autoplay?: "autoplay" | boolean;
  controls?: "controls" | boolean;
  loop?: "loop" | boolean;
  muted?: "muted" | boolean;
  poster?: string;
  preload?: "auto" | "metadata" | "none";
  sources?: Array<VideoSourceOptions>;
  src?: string;
}
