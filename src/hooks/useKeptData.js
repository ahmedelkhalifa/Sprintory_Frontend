import { useState } from "react";

// Keeps the last answer of a useAsync while the next page of the SAME list loads (`key` names the list: the filters
// without the page), so flipping pages dims the rows instead of flashing a skeleton. Another list (a new `key`)
// or an error never shows the old answer.
export const useKeptData = (state, key) => {
  const [last, setLast] = useState(null);
  if (state.data && state.data !== last?.data) setLast({ key, data: state.data });
  return state.data ?? (!state.error && last?.key === key ? last.data : null);
};
