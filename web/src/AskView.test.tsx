import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Answer, AskResult } from "./AskView";
import type { AskResponse } from "./types";

const answer: AskResponse = {
  answer: "Ceramic Mug costs 12.00 (2 in stock).",
  refused: false,
  cited: [
    {
      id: "mug-1",
      title: "Ceramic Mug",
      price: 12,
      stock: 2,
      description: "Glazed stoneware",
      category: "Kitchen",
    },
  ],
  cited_fields: ["title", "price", "stock"],
  model: "extractive",
};

describe("grounded answers", () => {
  it("shows the cited product ID and labelled source fields", () => {
    const html = renderToStaticMarkup(<Answer question="ceramic mug" response={answer} />);
    expect(html).toContain('aria-labelledby="answer-heading"');
    expect(html).toContain('role="status"');
    expect(html).toContain("Cited items and fields");
    expect(html).toContain("mug-1");
    expect(html).toContain('<dt>price</dt><dd class="mono">$12.00</dd>');
    expect(html).toContain('<dt>stock</dt><dd class="mono">In stock (2)</dd>');
    expect(html).not.toContain("Glazed stoneware");
  });

  it("holds back citations when the assistant abstains", () => {
    const response = { ...answer, refused: true, answer: "Nothing supports an answer." };
    const html = renderToStaticMarkup(<Answer question="ceramic mug" response={response} />);
    expect(html).toContain("Refused: no supported answer");
    expect(html).toContain(response.answer);
    expect(html).not.toContain("Cited items and fields");
  });

  it("uses distinct states for an idle, pending or failed request", () => {
    expect(renderToStaticMarkup(<AskResult state={{ status: "idle" }} />)).toContain(
      "Answers come only from the catalog",
    );
    expect(renderToStaticMarkup(<AskResult state={{ status: "loading" }} />)).toContain(
      'role="status"',
    );
    expect(
      renderToStaticMarkup(<AskResult state={{ status: "error", message: "Unavailable" }} />),
    ).toContain('role="alert"');
  });
});
