export function paginationItems(pageIndex: number, pageCount: number) {
  if (pageCount < 1) return []
  const current = Math.max(0, Math.min(pageIndex, pageCount - 1))
  const start = Math.max(0, Math.min(current - 1, pageCount - 4))
  const pages = new Set([0, pageCount - 1])
  for (let page = start; page < Math.min(pageCount, start + 4); page++) pages.add(page)

  return [...pages]
    .sort((a, b) => a - b)
    .flatMap((page, index, sorted) => {
      const previous = sorted[index - 1]
      return previous == null || page - previous === 1
        ? [page]
        : page - previous === 2
          ? [previous + 1, page]
          : [`gap-${previous}` as const, page]
    })
}
