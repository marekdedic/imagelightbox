interface LegacyDocument extends Document {
  webkitExitFullscreen?(): void;
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
}

interface LegacyHTMLElement extends HTMLElement {
  webkitRequestFullScreen?(): void;
}
