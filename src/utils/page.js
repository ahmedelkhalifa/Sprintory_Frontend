// stand-in for the backend's PageResponse<T> before the first page has loaded
export const EMPTY_PAGE = Object.freeze({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });

// the backend's largest page
export const MAX_PAGE_SIZE = 100;

// a stop in case a response never reaches its last page
const MAX_PAGES = 50;

// every item of a paged list: `fetchPage(page)` answers one PageResponse; pages are read one after the other
export const readAllPages = async (fetchPage, maxPages = MAX_PAGES) => {
  const items = [];
  for (let page = 0; page < maxPages; page += 1) {
    const result = await fetchPage(page);
    const content = result?.content ?? [];
    items.push(...content);
    if (content.length === 0 || page + 1 >= (result.totalPages ?? 0)) break;
  }
  return items;
};
