const API_URL = "http://127.0.0.1:5000";

export async function testBackend() {
  try {
    const response = await fetch(`${API_URL}/api/health`);

    if (!response.ok) {
      throw new Error("Backend server error");
    }

    const data = await response.json();

    console.log("Backend Connected Successfully!");
    console.log("Backend Response:", data);

    return data;

  } catch (error) {
    console.error(
      "Backend Connection Failed:",
      error.message
    );

    return null;
  }
}

export async function loginStudent(loginData) {
  const response = await fetch(
    `${API_URL}/api/auth/login`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(loginData)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Invalid login details"
    );
  }

  return data;
}

export async function registerStudent(registrationData) {
  const response = await fetch(
    `${API_URL}/api/auth/register`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(registrationData)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Registration failed"
    );
  }

  return data;
}

async function authenticatedRequest(path, options = {}) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please log in again.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });

  const text = await response.text();
  let data;

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(
      response.ok
        ? "Server returned an invalid response."
        : `Server error ${response.status}. Please restart the backend.`
    );
  }

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function normalizeProblem(problem) {
  return {
    ...problem,
    votes: Number(problem.vote_count) || 0,
    date: problem.created_at
      ? new Date(problem.created_at).toLocaleDateString()
      : "",
    submittedBy: problem.author || "Unknown",
    isOwner: Boolean(problem.is_owner),
    hasVoted: Boolean(problem.has_voted),
    image: problem.image
      ? `${API_URL}${problem.image}`
      : null
  };
}

function normalizeUpdate(update) {
  return {
    ...update,
    date: update.created_at
      ? new Date(update.created_at).toLocaleDateString()
      : ""
  };
}

export async function fetchProblems() {
  const data = await authenticatedRequest("/api/problems/");
  return data.problems.map(normalizeProblem);
}

export async function fetchProblemFeed() {
  const data = await authenticatedRequest("/api/problems/feed");
  return data.problems.map(normalizeProblem);
}

export async function fetchUpdates() {
  const data = await authenticatedRequest("/api/updates/");
  return data.updates.map(normalizeUpdate);
}

export async function markManagementUpdatesRead() {
  return authenticatedRequest("/api/updates/read", {
    method: "PATCH"
  });
}

export async function fetchNotifications() {
  const data = await authenticatedRequest("/api/notifications/");
  return data.notifications.map(notification => ({
    ...notification,
    vote_count: Number(notification.vote_count) || 0,
    has_voted: Boolean(notification.has_voted),
    date: notification.created_at
      ? new Date(notification.created_at).toLocaleString()
      : ""
  }));
}

export async function fetchAnalysis() {
  const data = await authenticatedRequest("/api/analysis/");
  return {
    ...data,
    problems: data.problems.map(problem => ({
      ...problem,
      votes: Number(problem.vote_count) || 0
    }))
  };
}

export async function markAllNotificationsRead() {
  return authenticatedRequest("/api/notifications/read-all", {
    method: "PATCH"
  });
}

export async function submitProblemFeedback(problemId, feedback) {
  return authenticatedRequest(`/api/problems/${problemId}/feedback`, {
    method: "POST",
    body: JSON.stringify({ feedback })
  });
}

export async function createProblem(problem) {
  return authenticatedRequest("/api/problems/", {
    method: "POST",
    body: JSON.stringify(problem)
  });
}

export async function createManagementUpdate(update) {
  return authenticatedRequest("/api/updates/", {
    method: "POST",
    body: JSON.stringify(update)
  });
}

export async function deleteProblem(problemId) {
  return authenticatedRequest(`/api/problems/${problemId}`, {
    method: "DELETE"
  });
}

export async function solveProblem(problemId) {
  return authenticatedRequest(`/api/problems/${problemId}/solve`, {
    method: "PATCH"
  });
}

export async function solveCategoryProblems(category) {
  return authenticatedRequest("/api/problems/solve-category", {
    method: "PATCH",
    body: JSON.stringify({ category })
  });
}

export async function voteForProblem(problemId) {
  return authenticatedRequest(`/api/voting/${problemId}`, {
    method: "POST"
  });
}

export async function removeVoteForProblem(problemId) {
  return authenticatedRequest(`/api/voting/${problemId}`, {
    method: "DELETE"
  });
}

export default API_URL;