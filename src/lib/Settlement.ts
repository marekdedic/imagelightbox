/**
 * A load is final, but a failure isn't: the media may still load afterwards,
 * e.g. an image from another srcset candidate after a resize.
 */
export interface Settlement {
  onSettled(callback: (loaded: boolean) => void): () => void;
  /**
   * Only the first failure counts, and nothing after a load.
   */
  settle(loaded: boolean): void;
}

export function Settlement(): Settlement {
  let settled: boolean | undefined = undefined;
  const callbacks = new Set<(loaded: boolean) => void>();

  function onSettled(callback: (loaded: boolean) => void): () => void {
    if (settled === true) {
      callback(true);
      return () => {
        // Nothing is left to drop
      };
    }
    if (settled === false) {
      callback(false);
    }
    callbacks.add(callback);
    return () => {
      callbacks.delete(callback);
    };
  }

  function settle(loaded: boolean): void {
    if (settled === true || (!loaded && settled === false)) {
      return;
    }
    settled = loaded;
    // A copy, so that a callback registered by one of them isn't also called here
    for (const callback of [...callbacks]) {
      callback(loaded);
    }
    if (loaded) {
      callbacks.clear();
    }
  }

  return {
    onSettled,
    settle,
  };
}
