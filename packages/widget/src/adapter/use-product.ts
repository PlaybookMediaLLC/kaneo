import { useEffect, useState } from "react";
import type { Api } from "./api.js";
type Product = {
  slug: string;
  name: string;
  color: string;
  publicBoardId: string | null;
  memberBoardId: string | null;
  collection: string | null;
};
type Selection = { session: number; slug: string; data: Product | null };
export function useProduct(
  api: Api,
  slug: string | undefined,
  session: number | null,
) {
  const [selection, setSelection] = useState<Selection>();
  useEffect(() => {
    if (!slug || session === null) return;
    const abort = new AbortController();
    const receive = (data: Product | null) => {
      if (!abort.signal.aborted) setSelection({ session, slug, data });
    };
    void api
      .request<Product>(
        "GET",
        "/widget/products/" + encodeURIComponent(slug),
        undefined,
        abort.signal,
      )
      .then(
        (data) => {
          if (
            data?.slug !== slug ||
            typeof data.name !== "string" ||
            !/^#[0-9a-f]{6}$/i.test(data.color)
          )
            return receive(null);
          receive(data);
        },
        () => receive(null),
      );
    return () => abort.abort();
  }, [api, slug, session]);
  return selection?.session === session && selection?.slug === slug
    ? selection.data
    : undefined;
}

export function accentStyle(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const color = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return color <= 0.04045 ? color / 12.92 : ((color + 0.055) / 1.055) ** 2.4;
  });
  return {
    "--qb-active": hex,
    "--qb-on-active":
      r! * 0.2126 + g! * 0.7152 + b! * 0.0722 > 0.179 ? "#000" : "#fff",
  };
}
