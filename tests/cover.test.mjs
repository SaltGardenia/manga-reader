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
const WRAPPER = "relative aspect-[3/4] overflow-hidden rounded-lg bg-surface-2";
const PLACEHOLDER = "flex h-full items-center justify-center p-3 text-center text-sm text-muted";

function descendants(tree) {
  if (!tree || typeof tree !== "object") return [];
  const children = tree.props?.children;
  const list = Array.isArray(children) ? children : children === undefined ? [] : [children];
  return [tree, ...list.flatMap(descendants)];
}

function images(tree) {
  return descendants(tree).filter((entry) => entry.type === "img");
}

// The contract for a cover backed by a stored image. Throws on a missing or
// empty alt text and on anything other than exactly one image.
function assertImageCover(cover, { fileId, title, className }) {
  assert.equal(cover.type, "div");
  assert.equal(cover.props.className, `${WRAPPER} ${className}`);
  const found = images(cover);
  assert.equal(found.length, 1, "a cover with a file must emit exactly one image");
  const [img] = found;
  assert.equal(img.props.src, `/api/image/${fileId}`);
  assert.ok(img.props.alt, "alt text must be present");
  assert.equal(img.props.alt, title);
  assert.equal(img.props.loading, "lazy");
  assert.equal(img.props.className, "h-full w-full object-cover");
}

// The contract for a cover with no stored image. Throws when the placeholder
// is not the only child or when an image leaks into it.
function assertPlaceholderCover(cover, title) {
  assert.equal(cover.type, "div");
  assert.equal(cover.props.className, `${WRAPPER} `);
  const placeholder = cover.props.children;
  assert.equal(images(cover).length, 0, "the placeholder must not emit an image");
  assert.equal(placeholder.type, "div");
  assert.equal(placeholder.props.className, PLACEHOLDER);
  assert.equal(placeholder.props.children, title);
}

test("a cover with a file renders the lazy image and keeps the layout class", () => {
  const cover = Cover({ fileId: "manga-cover-001", title: TITLE, className: "h-40" });
  assertImageCover(cover, { fileId: "manga-cover-001", title: TITLE, className: "h-40" });
});

test("a cover without a file renders only the title placeholder", () => {
  const cover = Cover({ fileId: null, title: TITLE, className: "" });
  assertPlaceholderCover(cover, TITLE);
});

test("the contract rejects a known-invalid image tree", () => {
  const valid = Cover({ fileId: "manga-cover-002", title: TITLE, className: "" });
  const img = images(valid)[0];

  const missingAlt = {
    ...valid,
    props: { ...valid.props, children: { ...img, props: { ...img.props, alt: "" } } },
  };
  assert.throws(
    () => assertImageCover(missingAlt, { fileId: "manga-cover-002", title: TITLE, className: "" }),
    /alt text must be present/,
  );
});

test("the contract rejects a known-invalid placeholder tree", () => {
  const valid = Cover({ fileId: null, title: TITLE, className: "" });
  const placeholderWithImage = {
    ...valid,
    props: {
      ...valid.props,
      children: { type: "img", props: { src: "/api/image/leaked", alt: TITLE, loading: "lazy" } },
    },
  };
  assert.throws(
    () => assertPlaceholderCover(placeholderWithImage, TITLE),
    /placeholder must not emit an image/,
  );
});
