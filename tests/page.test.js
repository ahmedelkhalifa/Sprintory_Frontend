import test from "node:test";
import assert from "node:assert/strict";
import { readAllPages } from "../src/utils/page.js";

// a fake paged endpoint over `items`, recording which pages were asked for
const pagedSource = (items, size) => {
  const asked = [];
  const totalPages = Math.ceil(items.length / size);
  const fetchPage = async (page) => {
    asked.push(page);
    return { content: items.slice(page * size, (page + 1) * size), page, size, totalElements: items.length, totalPages };
  };
  return { asked, fetchPage };
};

test("readAllPages: every item of every page, in order, one request per page", async () => {
  const { asked, fetchPage } = pagedSource([1, 2, 3, 4, 5], 2);
  assert.deepEqual(await readAllPages(fetchPage), [1, 2, 3, 4, 5]);
  assert.deepEqual(asked, [0, 1, 2]);
});

test("readAllPages: an empty list is one request", async () => {
  const { asked, fetchPage } = pagedSource([], 100);
  assert.deepEqual(await readAllPages(fetchPage), []);
  assert.deepEqual(asked, [0]);
});

test("readAllPages: stops at the page limit and on an empty page", async () => {
  const { asked, fetchPage } = pagedSource([1, 2, 3, 4, 5, 6], 1);
  assert.deepEqual(await readAllPages(fetchPage, 3), [1, 2, 3]);
  assert.deepEqual(asked, [0, 1, 2]);

  const endless = async (page) => ({ content: page === 0 ? ["a"] : [], totalPages: 99 });
  assert.deepEqual(await readAllPages(endless), ["a"]);
});

test("readAllPages: a failed page fails the whole read", async () => {
  const failing = async (page) => {
    if (page === 1) throw new Error("boom");
    return { content: [1], totalPages: 3 };
  };
  await assert.rejects(readAllPages(failing), /boom/);
});
