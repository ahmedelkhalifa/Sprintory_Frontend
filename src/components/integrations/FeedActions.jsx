import { Button, Stack } from "@mui/material";

// A feed row's buttons (integrations-docs.md §7.5 step 2): "Create link" while there is none (when allowed), else
// "Regenerate link" (also only when allowed: a read-only project refuses it) and "Delete" (always: it is the
// caller's own link). `actions` from useFeedActions.
const FeedActions = ({ feed, exists, canCreate, actions }) => (
  <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
    {exists ? (
      <>
        {canCreate && (
          <Button size="small" variant="outlined" onClick={() => actions.regenerate(feed)}>
            Regenerate link
          </Button>
        )}
        <Button size="small" color="error" onClick={() => actions.remove(feed)}>
          Delete
        </Button>
      </>
    ) : (
      canCreate && (
        <Button size="small" variant="outlined" loading={actions.busy(feed)} onClick={() => actions.create(feed)}>
          Create link
        </Button>
      )
    )}
  </Stack>
);

export default FeedActions;
