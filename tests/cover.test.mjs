import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTs } from "./load-ts.mjs";

// JSX returns a plain { type, props } node so the tree can be asserted without a DOM.
const node = (type, props) => ({ type, props });
const { imageUrl } = loadTs("src/lib/slug.ts");
const { Cover } = loadTs("src/components/Cover.tsx", {
  "react/jsx-runtime": { jsx: node, jsxs: node },
  "@/lib/slug": { imageUrl },
});

const TITLE = "Truyện Tranh Đặc Biệt";

function descendants(tree) {
  if (!tree || typeof tree !== "object") return [];
  const children = tree.props?.children;
  const list = Array.isArray(children) ? children : children === undefined ? [] : [children];
  return [tree, ...list.flatMap(descendants)];
}

test("a cover with a file renders the lazy image and keeps the layout class", () => {
  const cover = Cover({ fileId: "manga-cover-001", title: TITLE, className: "h-40" });

  assert.equal(cover.type, "div");
  assert.equal(
    cover.props.className,
    "relative aspect-[3/4] overflow-hidden rounded-lg bg-surface-2 h-40",
  );

  const img = descendants(cover).find((entry) => entry !== cover);
  assert.equal(img.type, "img");
  assert.equal(img.props.src, "/api/image/manga-cover-001");
  assert.equal(img.props.alt, TITLE);
  assert.equal(img.props.loading, "lazy");
  assert.equal(img.props.className, "h-full w-full object-cover");
});

test("a cover without a file renders only the title placeholder", () => {
  const cover = Cover({ fileId: null, title: TITLE, className: "" });

  assert.equal(cover.type, "div");
  assert.equal(
    cover.props.className,
    "relative aspect-[3/4] overflow-hidden rounded-lg bg-surface-2 ",
  );

  const placeholder = cover.props.children;
  assert.equal(placeholder.type, "div");
  assert.equal(
    placeholder.props.className,
    "flex h-full items-center justify-center p-3 text-center text-sm text-muted",
  );
  assert.equal(placeholder.props.children, TITLE);
});

test("the contract rejects missing alt text or an image in the placeholder", () => {
  const withFile = Cover({ fileId: "manga-cover-002", title: TITLE });
  const img = descendants(withFile).find((entry) => entry.type === "img");
  assert.ok(img.props.alt, "alt text must be present");
  assert.notEqual(img.props.alt, "");

  const placeholderOnly = Cover({ fileId: null, title: TITLE });
  assert.equal(descendants(placeholderOnly).some((entry) => entry.type === "img"), false);
});
