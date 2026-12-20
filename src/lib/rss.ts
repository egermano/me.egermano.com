import { XMLParser } from "fast-xml-parser";

export interface Article {
  title: string;
  link: string;
  pubDate: Date;
}

export interface FetchArticlesOptions {
  feedUrl?: string;
  limit?: number;
  timeoutMs?: number;
}

const DEFAULT_FEED_URL = "https://www.egermano.com/rss.xml";
const DEFAULT_LIMIT = 3;
const DEFAULT_TIMEOUT_MS = 8000;

/** Hostnames aceitos para links de artigos. */
const ALLOWED_HOSTS = new Set(["egermano.com", "www.egermano.com"]);

function isValidArticleLink(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.trim() === "") return false;
  try {
    const url = new URL(raw.trim());
    return (
      url.protocol === "https:" &&
      ALLOWED_HOSTS.has(url.hostname) &&
      url.pathname.startsWith("/artigos")
    );
  } catch {
    return false;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isValidPubDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed);
}

/**
 * Extrai e valida artigos de um XML de RSS.
 * Descarta entradas inválidas (link não-HTTPS, fora do domínio,
 * sem data ou sem título) e duplicadas (mesma URL).
 */
export function parseArticles(xml: string, limit = DEFAULT_LIMIT): Article[] {
  let doc: Record<string, unknown>;
  try {
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch {
    return [];
  }

  const channel = (doc?.rss as Record<string, unknown> | undefined)?.channel as
    | Record<string, unknown>
    | undefined;
  if (!channel) return [];

  let items = channel.item;
  if (items === undefined || items === null) return [];
  if (!Array.isArray(items)) items = [items];

  const seenLinks = new Set<string>();
  const articles: Article[] = [];

  for (const item of items as Record<string, unknown>[]) {
    const { title, link, pubDate } = item;
    if (
      !isNonEmptyString(title) ||
      !isValidArticleLink(link) ||
      !isValidPubDate(pubDate)
    ) {
      continue;
    }
    const url = link.trim();
    if (seenLinks.has(url)) continue;
    seenLinks.add(url);
    articles.push({ title: title.trim(), link: url, pubDate: new Date(pubDate) });
  }

  // mais recentes primeiro
  articles.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

  return articles.slice(0, limit);
}

/**
 * Baixa o feed RSS e devolve os artigos mais recentes.
 * Nunca lança: em caso de feed indisponível, timeout ou XML
 * inválido, devolve uma lista vazia para o build seguir em frente.
 */
export async function fetchLatestArticles(
  options: FetchArticlesOptions = {}
): Promise<Article[]> {
  const {
    feedUrl = DEFAULT_FEED_URL,
    limit = DEFAULT_LIMIT,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  try {
    const response = await fetch(feedUrl, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "User-Agent": "me.egermano.com build (RSS reader)" },
    });
    if (!response.ok) return [];
    const xml = await response.text();
    return parseArticles(xml, limit);
  } catch {
    return [];
  }
}
