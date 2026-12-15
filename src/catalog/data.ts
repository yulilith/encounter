/* The catalog's words and pictures, made from the Figma deck by scripts/catalog-data.mjs. */
import data from "./data.json";
import type { Book, Tab } from "./types";
export const TABS = data.tabs as Tab[];
export const BOOKS = data.books as Book[];
