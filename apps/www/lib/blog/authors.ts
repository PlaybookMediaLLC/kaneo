import { brand } from "@kaneo/branding";
import type { BlogAuthor } from "./types";

const all: BlogAuthor[] = [
  {
    id: "team",
    name: `The ${brand.name} team`,
    role: brand.name,
    url: brand.publicUrl,
  },
];

export const authorList = all;

export const authors: Record<string, BlogAuthor> = Object.fromEntries(
  all.map((author) => [author.id, author]),
);
