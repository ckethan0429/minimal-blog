type JsonLdProps = {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
};

/**
 * JSON.stringify does not escape `<`, so a string such as `</script>` in a
 * post title could break out of the script tag. Escape it as recommended in
 * node_modules/next/dist/docs/01-app/02-guides/json-ld.md.
 */
function serializeJsonLd(data: JsonLdProps["data"]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
