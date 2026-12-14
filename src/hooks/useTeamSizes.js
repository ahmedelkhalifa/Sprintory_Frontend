import { useCallback, useEffect, useState } from "react";
import { listTeamMembers } from "../api/teamsApi";

/**
 * How many people each team has: [{ [teamId]: count }, refresh(teamId)].
 * A team response has no member count, so this asks each team for one member and reads the total (one request per row).
 * A team whose request fails simply shows no count.
 */
export const useTeamSizes = (teamIds) => {
  const key = teamIds.join(",");
  const [sizes, setSizes] = useState({});

  const load = useCallback(
    (id, signal) =>
      listTeamMembers(id, { size: 1 }, signal)
        .then((page) => {
          if (!signal?.aborted) setSizes((prev) => ({ ...prev, [id]: page.totalElements }));
        })
        .catch(() => {}),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    key
      .split(",")
      .filter(Boolean)
      .forEach((id) => load(id, controller.signal));
    return () => controller.abort();
  }, [key, load]);

  return [sizes, load];
};
