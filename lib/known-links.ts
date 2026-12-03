import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseCsvRecords } from "./csv";

/** What two spellings of one link have in common: http/https, a leading
 * "www.", a trailing slash and host capitals are ignored. For comparing only;
 * the address stored is always the one that was typed. */
export function linkKey(url: string): string {
  try {
    const { protocol, host, pathname, search, hash } = new URL(url);
    if (protocol !== "http:" && protocol !== "https:") return url;
    return host.replace(/^www\./, "") + pathname.replace(/\/+$/, "") + search + hash;
  } catch {
    return url;
  }
}

async function readIfExists(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** The `linkKey` of every link already known for a language: the
 * upstream list (public/repo-links/<id>.json, written at build time) plus
 * links approved since (data/accepted.csv). `languageId` must already
 * be validated — it becomes part of a file name. */
export async function readKnownUrls(
  languageId: string,
  root: string = process.cwd(),
): Promise<Set<string>> {
  const [upstream, approved] = await Promise.all([
    readIfExists(path.join(root, "public", "repo-links", `${languageId}.json`)),
    readIfExists(path.join(root, "data", "accepted.csv")),
  ]);

  const urls = [
    ...(upstream ? (JSON.parse(upstream) as { url: string }[]).map((row) => row.url) : []),
    ...(approved
      ? parseCsvRecords(approved)
          .filter((row) => row.language_id === languageId)
          .map((row) => row.url)
      : []),
  ];
  return new Set(urls.map(linkKey));
}
