export type Part = {
  mimeType: string;
  filename?: string;
  body?: { data?: string };
  parts?: Part[];
  headers?: { name: string; value: string }[];
};
export function plain(p: Part): string {
  if (p.filename || p.mimeType.startsWith("message/")) return "";
  if (p.mimeType === "text/plain" && p.body?.data) {
    const bin = atob(p.body.data.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder()
      .decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
      .trim();
  }
  return p.parts?.map(plain).filter(Boolean).join("\n") || "";
}
