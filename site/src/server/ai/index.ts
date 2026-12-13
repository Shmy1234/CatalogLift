import { draft, type Item, type Run } from "../../model";
import OpenAI from "openai";
export function answer(item: Item, run: Run, question: string) {
  const row = run.rows.find((r) => r.item.id === item.id);
  const explanation = row
    ? `For “${run.query}”, BM25 rank is ${row.bm25.rank ?? "unavailable"} (${row.terms.map((t) => t.term + " × " + t.occurrences).join(", ")}). Character n-grams rank it ${row.semantic.rank ?? "outside the results"} with cosine ${row.semantic.cosine}. Reciprocal rank fusion combines these positions into hybrid rank ${row.hybrid.rank ?? "unavailable"}.`
    : "This product is outside the recorded results. Choose a ranked product to explain its position.";
  const fallback = /rewrite|draft|enrich|description|listing/i.test(question)
    ? "Suggested listing · " + draft(item)
    : explanation;
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      const send = (s: string) => controller.enqueue(encoder.encode(s));
      try {
        if (!process.env.OPENAI_API_KEY) {
          send("Live AI is off. Here is a local preview.\n\n" + fallback);
          return;
        }
        const stream = await new OpenAI({
          timeout: 20000,
          maxRetries: 0,
        }).responses.create({
          model: process.env.OPENAI_MODEL || "gpt-6-luna",
          stream: true,
          store: false,
          max_output_tokens: 700,
          instructions:
            "Only draft this product listing or explain its measured ranking. Use only supplied facts. Do not invent specifications, ranks or benefits. If unsupported suggest another recorded query. Use brief plain text. The interface supplies the citation.",
          input: JSON.stringify({
            question,
            item,
            query: run.query,
            evidence: row ?? explanation,
          }),
        });
        for await (const event of stream)
          if (event.type === "response.output_text.delta") send(event.delta);
          else if (
            event.type === "response.failed" ||
            event.type === "response.incomplete" ||
            event.type === "error"
          )
            throw Error(event.type);
      } catch {
        send("\nLive AI is unavailable. Try this local preview.\n" + fallback);
      } finally {
        controller.close();
      }
    },
  });
}
