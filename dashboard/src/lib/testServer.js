import { createServer } from "vite"

/**
 * Test helper: server-renders components as if every request had already answered.
 * `respond(url)` returns the data for a URL, or undefined for "still loading".
 */
export async function withFetchedData(respond, run) {
  globalThis.fetchedData = respond
  const server = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
    plugins: [{
      name: "fetched-data",
      enforce: "pre",
      load: id => id.split("?")[0].endsWith("/src/hooks/useFetch.js")
        ? "export const useFetchWithRefetch = url => { const data = url ? globalThis.fetchedData(url) : null; return { data: data ?? null, loading: data === undefined, error: null, refetch() {}, setData() {} } }\nexport default useFetchWithRefetch"
        : null,
    }],
  })
  try { await run(path => server.ssrLoadModule(path)) } finally { await server.close() }
}
