import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTs } from "./load-ts.mjs";
import { editionLabel, uiChapterLabel } from "../src/lib/ui-locale.ts";

// Synthetic records only: no Drive, OAuth, Neon or deploy is involved.
const chapters = [
  { slug: "chapter-1-vi", number: 1, title: "Mở đầu" },
  { slug: "chapter-2-vi", number: 2, title: "" },
  { slug: "chapter-3-vi", number: 3, title: "Kết thúc" },
];
const bothEditions = [
  { slug: "chapter-2-vi", language: "vi" },
  { slug: "chapter-2-en", language: "en" },
];

function h(type, props) {
  return { type, ...props };
}

// Render the real component function with the pure locale helpers and a stub
// router. Only the React runtime and Next hooks are replaced.
function render({ locale = "en", index = 1, editions = bothEditions } = {}) {
  const pushes = [];
  const { ChapterNav } = loadTs("src/app/manga/[slug]/[chapter]/ChapterNav.tsx", {
    "react/jsx-runtime": { jsx: h, jsxs: h },
    "next/link": { __esModule: true, default: "a" },
    "next/navigation": { useRouter: () => ({ push: href => pushes.push(href) }) },
    "@/components/UiLanguage": {
      useUiLanguage: () => ({ locale, t: (vi, en) => (locale === "en" ? en : vi) }),
    },
    "@/lib/ui-locale": { editionLabel, uiChapterLabel },
  });
  const view = ChapterNav({
    manga: { slug: "example", title: "Example" },
    current: chapters[index].slug,
    language: "vi",
    translations: editions,
    chapters,
    prev: index > 0 ? chapters[index - 1].slug : undefined,
    next: index < chapters.length - 1 ? chapters[index + 1].slug : undefined,
  });
  const editionsRow = view.children[1];
  const controls = view.children[2].children;
  return { view, pushes, editions: editionsRow.children, prev: controls[0], select: controls[1], next: controls[2] };
}

// The contract reads hrefs and markers from the rendered tree. Expected values
// come from the fixture slugs, not from the component's own decisions.
function matches(view, { currentHref, nextHref }) {
  const current = view.children[1].children.filter(a => a.href === currentHref);
  return current.length === 1
    && current[0]["aria-current"] === "page"
    && view.children[2].children[2]?.href === nextHref;
}

test("a middle chapter links both neighbours and marks only the current translation", () => {
  const { pushes, editions, prev, select, next, view } = render();

  assert.deepEqual(editions.map(a => [a.href, a["aria-current"], a.children]), [
    ["/manga/example/chapter-2-vi", "page", "Vietnamese"],
    ["/manga/example/chapter-2-en", undefined, "English"],
  ]);
  assert.equal(matches(view, { currentHref: "/manga/example/chapter-2-vi", nextHref: "/manga/example/chapter-3-vi" }), true);

  assert.equal(prev.href, "/manga/example/chapter-1-vi");
  assert.equal(prev["aria-label"], "Previous chapter");
  assert.equal(prev.children, "← Previous");
  assert.equal(next.href, "/manga/example/chapter-3-vi");
  assert.equal(next["aria-label"], "Next chapter");
  assert.equal(next.children, "Next →");

  assert.equal(select.value, "chapter-2-vi");
  assert.deepEqual(select.children.map(o => [o.value, o.children]), [
    ["chapter-1-vi", "Chapter 1: Mở đầu"],
    ["chapter-2-vi", "Chapter 2"],
    ["chapter-3-vi", "Chapter 3: Kết thúc"],
  ]);
  select.onChange({ target: { value: "chapter-3-vi" } });
  assert.deepEqual(pushes, ["/manga/example/chapter-3-vi"]);
});

test("first and last chapters keep a disabled control instead of a dead link", () => {
  const first = render({ index: 0, editions: [{ slug: "chapter-1-vi", language: "vi" }] });
  assert.equal(first.prev.type, "span");
  assert.equal(first.prev.href, undefined);
  assert.equal(first.prev.children, "← Previous");
  assert.match(first.prev.className, /opacity-40/);
  assert.equal(first.next.type, "a");
  assert.equal(first.next.href, "/manga/example/chapter-2-vi");

  const last = render({ index: 2, editions: [{ slug: "chapter-3-vi", language: "vi" }] });
  assert.equal(last.next.type, "span");
  assert.equal(last.next.href, undefined);
  assert.equal(last.next.children, "Next →");
  assert.match(last.next.className, /opacity-40/);
  assert.equal(last.prev.type, "a");
  assert.equal(last.prev.href, "/manga/example/chapter-2-vi");
});

test("interface language and translation language vary independently", () => {
  const english = render({ locale: "en" });
  assert.equal(english.view.children[1]["aria-label"], "Chapter translations");
  assert.deepEqual(english.editions.map(a => a.children), ["Vietnamese", "English"]);
  assert.equal(english.select["aria-label"], "Select chapter");
  assert.equal(english.select.children[1].children, "Chapter 2");
  assert.equal(english.next["aria-label"], "Next chapter");

  const vietnamese = render({ locale: "vi" });
  assert.equal(vietnamese.view.children[1]["aria-label"], "Bản dịch chương này");
  assert.deepEqual(vietnamese.editions.map(a => a.children), ["Tiếng Việt", "Tiếng Anh"]);
  assert.equal(vietnamese.select["aria-label"], "Chọn chương");
  assert.equal(vietnamese.select.children[1].children, "Chương 2");
  assert.equal(vietnamese.next["aria-label"], "Chương sau");
  assert.equal(vietnamese.next.children, "Sau →");
});

test("the marker and route contract rejects an incorrect selected marker or target", () => {
  const expected = { currentHref: "/manga/example/chapter-2-vi", nextHref: "/manga/example/chapter-3-vi" };
  assert.equal(matches(render().view, expected), true);

  const wrongMarker = render().view;
  wrongMarker.children[1].children[0]["aria-current"] = undefined;
  assert.equal(matches(wrongMarker, expected), false);

  const wrongTarget = render().view;
  wrongTarget.children[2].children[2].href = "/manga/example/chapter-1-vi";
  assert.equal(matches(wrongTarget, expected), false);
});