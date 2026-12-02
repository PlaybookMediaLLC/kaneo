import type { BlogAuthor } from "./types";

const all: BlogAuthor[] = [
  {
    id: "team",
    name: "The Kaneo team",
    role: "Kaneo",
    url: "https://kaneo.app",
  },
];

export const authorList = all;

export const authors: Record<string, BlogAuthor> = Object.fromEntries(
  all.map((author) => [author.id, author]),
);
