const BASE_URL = import.meta.env.VITE_API_URL;

function getToken() {
  return localStorage.getItem("bookshelf_token");
}

/**
 * Core request function — every api.* call below goes through this.
 * Attaches the JWT automatically, parses JSON, and throws a normal Error
 * (with the server's error message) on any non-2xx response so callers
 * can just try/catch instead of checking res.ok everywhere.
 */
async function request(path, { method = "GET", body, headers = {} } = {}) {
  const token = getToken();

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // 204 No Content has no body to parse
  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }

  return data;
}

export const api = {
  auth: {
    signup: (email, password, name) =>
      request("/auth/signup", {
        method: "POST",
        body: { email, password, name },
      }),
    login: (email, password) =>
      request("/auth/login", { method: "POST", body: { email, password } }),
    guest: () => request("/auth/guest", { method: "POST" }),
  },

  me: {
    get: () => request("/me"),
  },

  shelves: {
    list: () => request("/shelves"),
    create: (name) => request("/shelves", { method: "POST", body: { name } }),
    rename: (id, name) =>
      request(`/shelves/${id}`, { method: "PATCH", body: { name } }),
    reorder: (id, sortOrder) =>
      request(`/shelves/${id}`, { method: "PATCH", body: { sortOrder } }),
    remove: (id) => request(`/shelves/${id}`, { method: "DELETE" }),
  },

  library: {
    list: (status, sort) => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (sort) params.set("sort", sort);
      const qs = params.toString();
      return request(`/library${qs ? `?${qs}` : ""}`);
    },
    add: (bookId, status) =>
      request("/library", { method: "POST", body: { bookId, status } }),
    get: (userBookId) => request(`/library/${userBookId}`),
    update: (userBookId, updates) =>
      request(`/library/${userBookId}`, { method: "PATCH", body: updates }),
    addToShelf: (userBookId, shelfId) =>
      request(`/library/${userBookId}/shelves`, {
        method: "POST",
        body: { shelfId },
      }),
    removeFromShelf: (userBookId, shelfId) =>
      request(`/library/${userBookId}/shelves/${shelfId}`, {
        method: "DELETE",
      }),
    remove: (userBookId) =>
      request(`/library/${userBookId}`, { method: "DELETE" }),
    highlights: {
      list: (userBookId) => request(`/library/${userBookId}/highlights`),
      add: (userBookId, quote, pageNumber) =>
        request(`/library/${userBookId}/highlights`, {
          method: "POST",
          body: { quote, pageNumber },
        }),
      remove: (userBookId, highlightId) =>
        request(`/library/${userBookId}/highlights/${highlightId}`, {
          method: "DELETE",
        }),
    },
  },

  search: {
    query: (q) => request(`/search?q=${encodeURIComponent(q)}`),
  },

  ai: {
    recommendations: () => request("/ai/recommendations"),
    insights: (year) => request(`/ai/insights${year ? `?year=${year}` : ""}`),
    similarBooks: (title, author, genre) => {
      const params = new URLSearchParams({ title });
      if (author) params.set("author", author);
      if (genre) params.set("genre", genre);
      return request(`/ai/similar-books?${params.toString()}`);
    },
  },

  goals: {
    get: (year) => request(`/goals/${year}`),
    set: (year, targetBooks) =>
      request(`/goals/${year}`, { method: "PUT", body: { targetBooks } }),
  },

  stats: {
    summary: (year, month) =>
      request(`/stats/summary?year=${year}${month ? `&month=${month}` : ""}`),
    heatmap: (year) => request(`/stats/heatmap?year=${year}`),
    pace: (year) => request(`/stats/pace?year=${year}`),
    streak: () => request("/stats/streak"),
  },
};

export function setToken(token) {
  localStorage.setItem("bookshelf_token", token);
}

export function clearToken() {
  localStorage.removeItem("bookshelf_token");
}

export { getToken };
