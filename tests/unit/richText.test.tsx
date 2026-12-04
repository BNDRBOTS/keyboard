import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import RichText from "../../src/components/RichText";

test("inline citations render as safe external links", () => {
  const html = renderToStaticMarkup(
    <RichText text={"Phoenix is hot. [weather.gov](https://www.weather.gov/phoenix) says so."} />,
  );
  assert.match(html, /href="https:\/\/www\.weather\.gov\/phoenix"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noreferrer nofollow"/);
  assert.match(html, />weather\.gov</);
});

test("bare URLs are linked and trailing punctuation stays outside", () => {
  const html = renderToStaticMarkup(<RichText text={"See https://example.com/a."} />);
  assert.match(html, /href="https:\/\/example\.com\/a"/);
  assert.match(html, /<\/a>\./);
});

test("non-http markup remains text and is never injected", () => {
  const html = renderToStaticMarkup(
    <RichText text={'<script>alert("x")</script> [bad](javascript:alert(1))'} />,
  );
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /href="javascript/);
  assert.match(html, /&lt;script&gt;/);
});
