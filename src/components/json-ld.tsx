type JsonLdProps = {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
};

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        // Escape "<" so content strings cannot close the script tag (Next.js JSON-LD guide).
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
