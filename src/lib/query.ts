// Not URLSearchParams, which would re-encode the fields of the page as well

export function addQueryField(
  query: string,
  key: string,
  value: string,
): string {
  const fields = splitFields(query);
  const newField = `${key}=${encodeURIComponent(value)}`;
  const index = fields.findIndex((field) => fieldKey(field) === key);
  if (index >= 0) {
    fields[index] = newField;
  } else {
    fields.push(newField);
  }
  return joinFields(fields);
}

export function getQueryField(
  key: string,
  missingValue?: string,
): string | undefined {
  const field = splitFields(document.location.search).find(
    (candidate) => fieldKey(candidate) === key,
  );
  // One without a value counts as missing
  if (field?.includes("=") !== true) {
    return missingValue;
  }
  try {
    return decodeURIComponent(field.slice(key.length + 1).replace(/\+/gu, " "));
  } catch {
    // A malformed escape, e.g. in a mistyped link, names nothing the lightbox wrote
    return undefined;
  }
}

export function removeQueryField(query: string, key: string): string {
  return joinFields(
    splitFields(query).filter((field) => fieldKey(field) !== key),
  );
}

function fieldKey(field: string): string {
  return field.split("=")[0];
}

function joinFields(fields: Array<string>): string {
  const query = fields.join("&");
  return query === "" ? "" : `?${query}`;
}

function splitFields(query: string): Array<string> {
  return query === "" ? [] : query.slice(1).split("&");
}
