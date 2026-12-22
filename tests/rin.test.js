import test from "node:test";
import assert from "node:assert/strict";
import { hidesAskRin, needsAttentionCount, rinPanelProject, rinProjectsFromPages, urlProjectIdOf } from "../src/utils/rin.js";
import { rinGreeting } from "../src/utils/assistantChat.js";

const member = (id, name) => ({ id, name, roles: ["MEMBER"], permissions: ["VIEW_WORK"] });

test("rinProjectsFromPages keeps the projects whose assistant the caller sees, by name, each once", () => {
  const outsider = { id: 9, name: "Admin only", roles: [], permissions: ["VIEW_WORK", "MANAGE_MEMBERS"] };
  const pages = [{ content: [member(2, "beta"), outsider] }, { content: [member(1, "Alpha"), member(2, "beta")] }];
  assert.deepEqual(
    rinProjectsFromPages(pages).map((p) => p.id),
    [1, 2],
  );
  assert.deepEqual(rinProjectsFromPages(undefined), []);
});

test("rinPanelProject: picked here, else the url's, else the last used, else the first", () => {
  const projects = [member(1, "Alpha"), member(2, "Beta"), member(3, "Gamma")];
  assert.equal(rinPanelProject({ projects, urlProjectId: "2" }).id, 2);
  assert.equal(rinPanelProject({ projects, urlProjectId: "2", picked: { id: 3, url: "2" } }).id, 3);
  // the url moved on: the pick no longer applies
  assert.equal(rinPanelProject({ projects, urlProjectId: "1", picked: { id: 3, url: "2" } }).id, 1);
  assert.equal(rinPanelProject({ projects, urlProjectId: null, lastUsedId: "3" }).id, 3);
  // a project Rin can't see in the url falls back
  assert.equal(rinPanelProject({ projects, urlProjectId: "99", lastUsedId: "42" }).id, 1);
  assert.equal(rinPanelProject({ projects: [] }), null);
});

test("the button stays off Rin's page and the chats", () => {
  assert.equal(hidesAskRin("/workspaces/acme/projects/12/assistant"), true);
  assert.equal(hidesAskRin("/workspaces/acme/projects/12/chat"), true);
  assert.equal(hidesAskRin("/workspaces/acme/chats"), true);
  assert.equal(hidesAskRin("/workspaces/acme/chats/12"), true);
  assert.equal(hidesAskRin("/workspaces/acme/projects/12/board"), false);
  assert.equal(hidesAskRin("/workspaces/acme"), false);
});

test("urlProjectIdOf reads a workspace project url", () => {
  assert.equal(urlProjectIdOf("/workspaces/acme/projects/12"), "12");
  assert.equal(urlProjectIdOf("/workspaces/acme/projects/12/tasks/5"), "12");
  assert.equal(urlProjectIdOf("/workspaces/acme/projects"), null);
  assert.equal(urlProjectIdOf("/settings"), null);
});

test("rinGreeting uses the first name when there is one", () => {
  assert.equal(rinGreeting({ firstName: "Ada" }), "Hi Ada, I'm Rin.");
  assert.equal(rinGreeting({ firstName: "  " }), "Hi, I'm Rin.");
  assert.equal(rinGreeting(null), "Hi, I'm Rin.");
});

test("needsAttentionCount adds the priority suggestions to every risk tab's rows, once both have loaded", () => {
  const tabs = [
    { id: "delays", types: ["DELAY_RISK"] },
    { id: "bottlenecks", types: ["BOTTLENECK"] },
  ];
  const active = { insights: [{ type: "DELAY_RISK" }, { type: "BOTTLENECK" }, { type: "DELAY_RISK" }, { type: "PRIORITY" }] };
  assert.equal(needsAttentionCount(2, active, tabs), 5);
  assert.equal(needsAttentionCount(0, { insights: [] }, tabs), 0);
  assert.equal(needsAttentionCount(undefined, active, tabs), undefined);
  assert.equal(needsAttentionCount(2, null, tabs), undefined);
});
