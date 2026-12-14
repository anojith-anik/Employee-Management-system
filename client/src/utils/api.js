export const apiRequest = async (path, { token, ...options } = {}) => {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(path, { ...options, headers });
  let result = null;
  try {
    result = await response.json();
  } catch {
    if (response.ok) throw new Error("The server returned an invalid response.");
  }
  if (!response.ok) {
    const message = response.status === 502
      ? "The backend server is not responding. Start it in the server folder and check its MongoDB connection."
      : result?.message || `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return result;
};
