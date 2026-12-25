import type { VideoSourceOptions } from "./VideoSourceOptions";

export interface VideoOptions {
  autoplay?: "autoplay" | boolean;
  controls?: "controls" | boolean;
  height?: number;
  loop?: "loop" | boolean;
  muted?: "muted" | boolean;
  poster?: string;
  preload?: "auto" | "metadata" | "none";
  sources?: Array<VideoSourceOptions>;
  src?: string;
  width?: number;
}
