import { useState } from "react";
import ConfirmDialog from "../general/ConfirmDialog";
import FeedLinkDialog from "./FeedLinkDialog";
import { createPersonalFeed, createProjectFeed, deletePersonalFeed, deleteProjectFeed } from "../../api/calendarFeedsApi";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import { CALENDAR_TEXTS } from "../../utils/calendarFeed";

// a feed is { type: "personal" } or { type: "project", projectId, name }
const keyOf = (feed) => (feed.type === "personal" ? "personal" : `project-${feed.projectId}`);
const nameOf = (feed) => (feed.type === "personal" ? "your personal feed" : `the ${feed.name} feed`);
const createFeed = (feed) => (feed.type === "personal" ? createPersonalFeed() : createProjectFeed(feed.projectId));
const removeFeed = (feed) => (feed.type === "personal" ? deletePersonalFeed() : deleteProjectFeed(feed.projectId));

// Create / Regenerate / Delete for calendar feeds (integrations-docs.md §5, §7.5), shared by the Calendar feeds
// settings and the project's Integrations section. Create runs at once; Regenerate and Delete ask first, because the
// old link stops working everywhere. After create or regenerate the URL is shown once (FeedLinkDialog).
// `onChanged()` reloads the caller's list. Render `dialogs` once; `busy(feed)` is true while that feed's create runs.
export const useFeedActions = (onChanged) => {
  const [confirm, setConfirm] = useState(null); // { kind: "regenerate" | "delete", feed }
  const [link, setLink] = useState(null); // { url, title }
  const [pending, setPending] = useState(null); // the key of a feed being created
  const shownConfirm = useLatched(confirm);
  const shownLink = useLatched(link);
  const create = useSubmit();
  const confirmed = useSubmit();

  const showLink = (feed, result, regenerated) =>
    setLink({
      url: result.url,
      title: feed.type === "personal"
        ? regenerated ? "Your new personal calendar link" : "Your personal calendar link"
        : `${regenerated ? "New calendar link" : "Calendar link"} for ${feed.name}`,
    });

  const createNow = async (feed) => {
    setPending(keyOf(feed));
    const { ok, result } = await create.run(() => createFeed(feed));
    setPending(null);
    if (!ok) return;
    showLink(feed, result, false);
    onChanged?.();
  };

  const runConfirmed = async () => {
    const { kind, feed } = confirm;
    const { ok, result } = await confirmed.run(() => (kind === "regenerate" ? createFeed(feed) : removeFeed(feed)));
    if (!ok) return;
    setConfirm(null);
    if (kind === "regenerate") showLink(feed, result, true);
    onChanged?.();
  };

  const dialogs = (
    <>
      {shownConfirm && (
        <ConfirmDialog
          open={Boolean(confirm)}
          tone={shownConfirm.kind === "delete" ? "danger" : "warning"}
          title={shownConfirm.kind === "delete" ? "Delete calendar link?" : "Regenerate calendar link?"}
          message={shownConfirm.kind === "delete" ? `${CALENDAR_TEXTS.remove} Delete ${nameOf(shownConfirm.feed)}?` : CALENDAR_TEXTS.regenerate}
          confirmLabel={shownConfirm.kind === "delete" ? "Delete" : "Regenerate"}
          loading={confirmed.submitting}
          error={confirmed.error}
          onConfirm={runConfirmed}
          onClose={() => {
            setConfirm(null);
            confirmed.clearError();
          }}
        />
      )}
      {shownLink && <FeedLinkDialog open={Boolean(link)} title={shownLink.title} url={shownLink.url} onClose={() => setLink(null)} />}
    </>
  );

  return {
    create: createNow,
    regenerate: (feed) => setConfirm({ kind: "regenerate", feed }),
    remove: (feed) => setConfirm({ kind: "delete", feed }),
    busy: (feed) => pending === keyOf(feed),
    error: create.error,
    clearError: create.clearError,
    dialogs,
  };
};
