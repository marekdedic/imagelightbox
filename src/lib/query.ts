export function addQueryField(
  query: string,
  key: string,
  value: string,
): string {
  const newField = `${key}=${encodeURIComponent(value)}`;
  let newQuery = `?${newField}`;

  if (query) {
    const keyRegex = new RegExp(`([?&])${key}(=[^&]*)?(?=&|$)`, "u");
    if (keyRegex.exec(query) === null) {
      newQuery = `${query}&${newField}`;
    } else {
      newQuery = query.replace(keyRegex, `$1${newField}`);
    }
  }
  return newQuery;
}

export function getQueryField(
  key: string,
  missingValue?: string,
): string | undefined {
  const keyValuePair = new RegExp(`[?&]${key}(=([^&#]*)|&|#|$)`, "u").exec(
    document.location.search,
  );
  if (keyValuePair?.[2] === undefined) {
    return missingValue;
  }
  try {
    return decodeURIComponent(keyValuePair[2].replace(/\+/gu, " "));
  } catch {
    // A malformed escape, e.g. in a mistyped link, names nothing the lightbox wrote
    return undefined;
  }
}

export function removeQueryField(query: string, key: string): string {
  // Not URLSearchParams, which would re-encode the fields of the page as well
  const newQuery = query
    .slice(1)
    .split("&")
    .filter((field) => field.split("=")[0] !== key)
    .join("&");
  return newQuery === "" ? "" : `?${newQuery}`;
}
