import test from "node:test";
import assert from "node:assert/strict";
import {
  PICTURE_MAX_PX,
  PICTURE_TTL_MS,
  centeredOffset,
  clampOffset,
  coverScale,
  cropRect,
  hasPictureId,
  isFreshPicture,
  pictureFileProblem,
  pictureKey,
  picturePath,
  zoomOffset,
} from "../src/utils/picture.js";

test("picturePath builds the fixed address of each kind", () => {
  assert.equal(picturePath("user", 7), "/users/7/avatar");
  assert.equal(picturePath("project", 12), "/projects/12/logo");
  assert.equal(picturePath("workspace", 3), "/workspaces/3/logo");
});

test("pictureKey keeps kinds apart", () => {
  assert.notEqual(pictureKey("user", 3), pictureKey("workspace", 3));
});

test("hasPictureId: a deleted user (null) and a missing id are never asked for", () => {
  assert.equal(hasPictureId(null), false);
  assert.equal(hasPictureId(undefined), false);
  assert.equal(hasPictureId(""), false);
  assert.equal(hasPictureId(0), true);
  assert.equal(hasPictureId(7), true);
});

test("isFreshPicture trusts an answer for 5 minutes and never sends a second request", () => {
  const now = 1_000_000;
  assert.equal(isFreshPicture(undefined, now), false);
  assert.equal(isFreshPicture({ url: null, at: now - 1000, pending: false }, now), true);
  assert.equal(isFreshPicture({ url: "blob:x", at: now - PICTURE_TTL_MS, pending: false }, now), false);
  assert.equal(isFreshPicture({ url: null, at: 0, pending: true }, now), true);
});

test("pictureFileProblem allows PNG, JPEG and WebP only", () => {
  assert.equal(pictureFileProblem({ type: "image/png" }), "");
  assert.equal(pictureFileProblem({ type: "image/jpeg" }), "");
  assert.equal(pictureFileProblem({ type: "image/webp" }), "");
  assert.match(pictureFileProblem({ type: "image/gif" }), /PNG, JPEG and WebP/);
  assert.match(pictureFileProblem({ type: "image/svg+xml" }), /PNG, JPEG and WebP/);
  assert.match(pictureFileProblem(undefined), /PNG, JPEG and WebP/);
});

test("coverScale makes the short side fill the square", () => {
  assert.equal(coverScale(1000, 500, 250), 0.5);
  assert.equal(coverScale(400, 800, 200), 0.5);
});

test("clampOffset never leaves a gap", () => {
  const shown = { width: 500, height: 250 };
  assert.deepEqual(clampOffset({ x: 20, y: 5 }, shown, 250), { x: 0, y: 0 });
  assert.deepEqual(clampOffset({ x: -400, y: -10 }, shown, 250), { x: -250, y: 0 });
  assert.deepEqual(clampOffset({ x: -100, y: 0 }, shown, 250), { x: -100, y: 0 });
});

test("centeredOffset puts the middle of the picture in the middle", () => {
  assert.deepEqual(centeredOffset({ width: 500, height: 250 }, 250), { x: -125, y: 0 });
});

test("zoomOffset keeps the middle point still", () => {
  // the picture's middle is in the middle at zoom 1; doubling keeps it there
  const at2 = zoomOffset({ x: -125, y: 0 }, 1, 2, 250);
  assert.deepEqual(at2, { x: -375, y: -125 });
});

test("cropRect maps the square back to the original and never draws past 512 px", () => {
  // a 2000×1000 picture in a 250 px square at zoom 1: scale 0.25, the middle 1000 px square
  const rect = cropRect({ x: -125, y: 0 }, 0.25, 250);
  assert.deepEqual(rect, { x: 500, y: 0, size: 1000, output: PICTURE_MAX_PX });
  // a small picture is never scaled up
  assert.equal(cropRect({ x: 0, y: 0 }, 2.5, 250).output, 100);
});
