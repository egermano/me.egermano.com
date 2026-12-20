import assert from "node:assert/strict";
import { test } from "node:test";

import { parseArticles, fetchLatestArticles } from "../src/lib/rss.ts";

const item = (title, link, pubDate) => ({ title, link, guid: link, pubDate });

const feed = (items) =>
  `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>` +
  `<title>Bruno Germano - Artigos</title><link>https://egermano.com/</link>` +
  items.map((i) => `<item><title>${i.title}</title><link>${i.link}</link><pubDate>${i.pubDate}</pubDate></item>`).join("") +
  `</channel></rss>`;

test("ordena do mais novo para o mais antigo", () => {
  const xml = feed([
    item("Antigo", "https://egermano.com/artigos/antigo/", "Mon, 01 Jan 2024 12:00:00 GMT"),
    item("Recente", "https://egermano.com/artigos/recente/", "Mon, 01 Jan 2026 12:00:00 GMT"),
    item("Medio", "https://egermano.com/artigos/medio/", "Mon, 01 Jan 2025 12:00:00 GMT"),
  ]);
  const result = parseArticles(xml, 3);
  assert.deepEqual(
    result.map((a) => a.title),
    ["Recente", "Medio", "Antigo"]
  );
});

test("limita o resultado a tres artigos", () => {
  const xml = feed([1, 2, 3, 4, 5].map((n) =>
    item(`Artigo ${n}`, `https://egermano.com/artigos/a${n}/`, `Mon, 0${n} Jan 2026 12:00:00 GMT`)
  ));
  const result = parseArticles(xml, 3);
  assert.equal(result.length, 3);
});

test("descarta entradas invalidas: http, outro dominio, sem data, sem titulo", () => {
  const xml = feed([
    item("HTTP link", "http://egermano.com/artigos/http/", "Mon, 01 Jan 2026 12:00:00 GMT"),
    item("Outro dominio", "https://exemplo.com/artigos/outro/", "Mon, 01 Jan 2026 12:00:00 GMT"),
    item("Subdominio aleatorio", "https://malicioso.egermano.com.evil.com/artigos/x/", "Mon, 01 Jan 2026 12:00:00 GMT"),
    { title: "Sem data", link: "https://egermano.com/artigos/sem-data/" },
    { title: "", link: "https://egermano.com/artigos/sem-titulo/", pubDate: "Mon, 01 Jan 2026 12:00:00 GMT" },
    item("Valido", "https://egermano.com/artigos/valido/", "Mon, 01 Jan 2026 12:00:00 GMT"),
  ]);
  const result = parseArticles(xml, 3);
  assert.deepEqual(result.map((a) => a.title), ["Valido"]);
});

test("descarta entradas duplicadas pela URL", () => {
  const xml = feed([
    item("Duplicado", "https://egermano.com/artigos/dup/", "Mon, 01 Jan 2026 12:00:00 GMT"),
    item("Duplicado de novo", "https://egermano.com/artigos/dup/", "Mon, 02 Jan 2026 12:00:00 GMT"),
    item("Unico", "https://egermano.com/artigos/unico/", "Mon, 01 Jan 2025 12:00:00 GMT"),
  ]);
  const result = parseArticles(xml, 3);
  assert.equal(result.length, 2);
});

test("aceita www e rejeita path fora de /artigos", () => {
  const xml = feed([
    item("Com www", "https://www.egermano.com/artigos/www/", "Mon, 01 Jan 2026 12:00:00 GMT"),
    item("Fora de artigos", "https://egermano.com/sobre/", "Mon, 01 Jan 2026 12:00:00 GMT"),
  ]);
  const result = parseArticles(xml, 3);
  assert.deepEqual(result.map((a) => a.title), ["Com www"]);
});

test("XML invalido devolve lista vazia", () => {
  assert.deepEqual(parseArticles("<rss><channel><item>", 3), []);
  assert.deepEqual(parseArticles("isso nao e xml", 3), []);
  assert.deepEqual(parseArticles("{}", 3), []);
});

test("feed indisponivel devolve lista vazia (build nao quebra)", async () => {
  const result = await fetchLatestArticles({
    feedUrl: "http://127.0.0.1:9/rss.xml", // porta fechada: connection refused
    timeoutMs: 3000,
  });
  assert.deepEqual(result, []);
});

test("timeout devolve lista vazia", async () => {
  const result = await fetchLatestArticles({
    feedUrl: "https://10.255.255.1/rss.xml", // endereço que nao responde
    timeoutMs: 1500,
  });
  assert.deepEqual(result, []);
});

test("feed real: ordenado, no maximo tres, links https validos", async () => {
  const result = await fetchLatestArticles({ limit: 3, timeoutMs: 10000 });
  assert.ok(result.length >= 1, "feed real deveria retornar artigos");
  assert.ok(result.length <= 3, "no maximo tres artigos");
  for (let i = 1; i < result.length; i++) {
    assert.ok(result[i - 1].pubDate >= result[i].pubDate, "ordem cronologica decrescente");
  }
  for (const article of result) {
    const url = new URL(article.link);
    assert.equal(url.protocol, "https:");
    assert.ok(["egermano.com", "www.egermano.com"].includes(url.hostname));
    assert.ok(url.pathname.startsWith("/artigos"));
  }
});
