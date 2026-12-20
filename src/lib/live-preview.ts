// Contentful's inspector mode: a tagged element in the draft shown in
// Contentful's live preview gets an Edit button that opens its field.

export function inspectorTags(
  preview: boolean,
  entryId: string | undefined,
  fieldId: string,
  // Only for a German draft's localised fields. The script's default covers
  // the rest.
  locale?: string,
): Record<string, string> {
  // Published pages stay exactly as they were.
  if (!preview || !entryId) return {};
  return {
    "data-contentful-entry-id": entryId,
    "data-contentful-field-id": fieldId,
    ...(locale && { "data-contentful-locale": locale }),
  };
}
