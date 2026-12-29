import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  testBackend,
  loginStudent,
  registerStudent,
  fetchProblems,
  fetchProblemFeed,
  fetchAnalysis,
  fetchUpdates,
  createProblem,
  createManagementUpdate,
  deleteProblem as deleteProblemRequest,
  solveProblem,
  solveCategoryProblems,
  fetchNotifications,
  markAllNotificationsRead,
  markManagementUpdatesRead,
  submitProblemFeedback,
  voteForProblem,
  removeVoteForProblem
} from "./api";

import {
  Routes,
  Route,
  useNavigate,
  NavLink,
  Navigate,
  useLocation,
  useParams
} from "react-router-dom";

import {
  GraduationCap,
  Users,
  Home as HomeIcon,
  AlertTriangle,
  Bell,
  BarChart3,
  Megaphone,
  LogOut,
  ThumbsUp,
  Send,
  ImagePlus,
  Eye,
  EyeOff
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from "recharts";

const problemCategories = [
  "Food",
  "Wi-Fi / Internet",
  "Cleaning",
  "Hostel",
  "Transport",
  "Classrooms",
  "Washrooms",
  "Drinking Water",
  "Electricity",
  "Library",
  "Other"
];

// LOCAL STORAGE FUNCTIONS

function getData(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function useProblems(loadProblems = fetchProblems) {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshProblems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await loadProblems();
      setProblems(result);
      return result;
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.message || "Unable to load problems");
      return null;
    } finally {
      setLoading(false);
    }
  }, [loadProblems]);

  useEffect(() => {
    refreshProblems();
  }, [refreshProblems]);

  return { problems, loading, error, refreshProblems };
}

function useAnalysis() {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isCurrent = useRef(true);

  const refreshAnalysis = useCallback(async () => {
    try {
      const result = await fetchAnalysis();
      if (isCurrent.current) {
        setAnalysis(result);
        setError("");
      }
      return result;
    } catch (requestError) {
      console.error(requestError);
      if (isCurrent.current) {
        setError(requestError.message || "Unable to load analysis");
      }
      return null;
    } finally {
      if (isCurrent.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isCurrent.current = true;
    refreshAnalysis();
    const interval = window.setInterval(refreshAnalysis, 15000);
    return () => {
      isCurrent.current = false;
      window.clearInterval(interval);
    };
  }, [refreshAnalysis]);

  return { analysis, loading, error, refreshAnalysis };
}

function useUpdates() {
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshUpdates = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await fetchUpdates();
      setUpdates(result);
      return result;
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.message || "Unable to load updates");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUpdates();
    const interval = window.setInterval(refreshUpdates, 15000);
    return () => window.clearInterval(interval);
  }, [refreshUpdates]);

  return { updates, loading, error, refreshUpdates };
}

function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshNotifications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await fetchNotifications();
      setNotifications(result);
      return result;
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.message || "Unable to load notifications");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshNotifications();
    const interval = window.setInterval(refreshNotifications, 15000);
    return () => window.clearInterval(interval);
  }, [refreshNotifications]);

  return {
    notifications,
    loading,
    error,
    refreshNotifications
  };
}

// WELCOME PAGE

function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="welcome-page">

      <div className="logo">
        <GraduationCap size={40} />
        <h2>KIET</h2>
      </div>

      <h1>
        KIET <span>STUDENT VOICE</span>
      </h1>

      <p>Your Voice, Our Priority</p>

      <h3>Choose Your Portal</h3>

      <div className="role-container">

        <button onClick={() => navigate("/login/student")}>
          <GraduationCap size={35} />
          <h2>Student</h2>
          <p>Student Login</p>
        </button>

        <button onClick={() => navigate("/login/management")}>
          <Users size={35} />
          <h2>Management</h2>
          <p>Management Login</p>
        </button>

      </div>
    </div>
  );
}

// LOGIN PAGE

function Login() {
  const { role } = useParams();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "KIET Student Voice";
  }, []);

  async function handleLogin(e) {
    e.preventDefault();

    if (!username.trim() || !password) {
      alert("Please enter username and password");
      return;
    }

    if (role !== "student" && role !== "management") {
      alert("Invalid portal");
      navigate("/");
      return;
    }

    try {
      setLoading(true);

      const result = await loginStudent({
        username: username.trim(),
        password: password
      });

      if (!result.token || !result.user) {
        alert(result.message || "Login failed");
        return;
      }

      // CHECK USER ROLE FROM DATABASE

      if (result.user.role !== role) {
        alert(
          `You are registered as ${result.user.role}. Please select the correct portal.`
        );
        return;
      }

      // SAVE LOGIN DETAILS

      localStorage.setItem(
        "user",
        JSON.stringify(result.user)
      );

      localStorage.setItem("token", result.token);

      alert("Login successful!");

      navigate(`/${result.user.role}/home`);

    } catch (error) {
      console.error(error);
      if (role === "management" && error.message === "Username not found") {
        alert(
          "Management account is not set up. Run `python create_management.py` in the backend folder, then log in with the credentials you set."
        );
      } else {
        alert(error.message || "Backend connection failed");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();

    if (password.length < 6) {
      alert("Password must be at least 6 characters");
      return;
    }

    try {
      setLoading(true);

      const result = await registerStudent({
        username: username.trim(),
        password,
        full_name: fullName.trim()
      });

      alert(result.message || "Registration successful. Please log in.");
      setIsRegistering(false);
    } catch (error) {
      console.error(error);
      alert(error.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">

      <div className="login-container">
        <h1 className="login-brand">
          <span className="brand-kiet">KIET</span>{" "}
          <span className="brand-student">STUDENT VOICE</span>
        </h1>

        <div className="login-box">
        <GraduationCap size={45} />

        <h1>
          {isRegistering
            ? "Student Registration"
            : role === "student"
              ? "Student Login"
              : "Management Login"}
        </h1>

        <form onSubmit={isRegistering ? handleRegister : handleLogin}>

          {isRegistering && (
            <>
              <label>Full Name (Optional)</label>

              <input
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Enter your full name"
              />
            </>
          )}

          <label>Username / ID</label>

          <input
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="Enter your ID"
            required
          />

          <label>Password</label>

          <div className="password-field">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
            <button
              className="password-toggle"
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <button
            className="blue-btn"
            type="submit"
            disabled={loading}
          >
            {loading
              ? isRegistering ? "Registering..." : "Logging in..."
              : isRegistering ? "Create Account" : "Login"}
          </button>

          <button
            className="back-btn login-back-btn"
            type="button"
            onClick={() => navigate("/")}
            disabled={loading}
          >
            Back
          </button>

        </form>

        {role === "student" && (
          <button
            className="back-btn"
            onClick={() => setIsRegistering(!isRegistering)}
            disabled={loading}
          >
            {isRegistering
              ? "Already have an account? Login"
              : "Create student account"}
          </button>
        )}

        </div>
      </div>
    </div>
  );
}

// SIDEBAR

function Sidebar({ role }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { notifications, refreshNotifications } = useNotifications();
  const { updates, refreshUpdates } = useUpdates();
  const unreadCount = notifications.filter(
    notification => !notification.is_read
  ).length;
  const unreadUpdatesCount = updates.filter(
    update => update.is_unread
  ).length;

  useEffect(() => {
    if (role !== "student" || location.pathname !== "/student/updates") {
      return;
    }

    markManagementUpdatesRead()
      .then(() => Promise.all([
        refreshUpdates(),
        refreshNotifications()
      ]))
      .catch(error => {
        console.error(error);
        alert(error.message || "Could not mark updates as read");
      });
  }, [
    role,
    location.pathname,
    refreshNotifications,
    refreshUpdates
  ]);

  const studentMenu = [
    ["home", "Home", HomeIcon],
    ["problems", "Problems", AlertTriangle],
    ["notifications", "Notifications", Bell],
    ["updates", "Updates", Megaphone],
    ["analysis", "Analysis", BarChart3]
  ];

  const managementMenu = [
    ["home", "Home", HomeIcon],
    ["analysis", "Analysis", BarChart3],
    ["notifications", "Notifications", Bell],
    ["updates", "Updates", Megaphone]
  ];

  const menu =
    role === "student"
      ? studentMenu
      : managementMenu;

  function logout() {
    localStorage.removeItem("user");
    localStorage.removeItem("token");

    navigate("/");
  }

  return (
    <aside className="sidebar">

      <div className="logo">
        <GraduationCap size={32} />
        <h2>KIET</h2>
      </div>

      <div className="menu">

        {menu.map(([path, name, Icon]) => (
          <NavLink
            key={path}
            to={`/${role}/${path}`}
            className={({ isActive }) =>
              isActive
                ? "menu-item active"
                : "menu-item"
            }
          >
            <Icon size={20} />
            {name}
            {path === "notifications" && unreadCount > 0 && (
              <span className="notification-badge">{unreadCount}</span>
            )}
            {path === "updates" &&
              role === "student" &&
              unreadUpdatesCount > 0 && (
                <span className="notification-badge">
                  {unreadUpdatesCount}
                </span>
              )}
          </NavLink>
        ))}

      </div>

      <button
        className="menu-item logout"
        onClick={logout}
      >
        <LogOut size={20} />
        Logout
      </button>

    </aside>
  );
}

// DASHBOARD LAYOUT

function Layout({ role, children }) {
  const user = getCurrentUser();

  return (
    <div className="dashboard">

      <Sidebar role={role} />

      <main className="main-content">

        <header className="topbar">

          <h2>
            {role === "student"
              ? "Student Portal"
              : "Management Portal"}
          </h2>

          <span>{user?.username}</span>

        </header>

        {children}

      </main>

    </div>
  );
}

// HOME PAGE

function Home({ role }) {
  const { analysis, loading, error } = useAnalysis();
  const totals = analysis?.totals;
  const {
    updates,
    loading: loadingUpdates,
    error: updatesError
  } = useUpdates();

  return (
    <div className="content">

      <div className="hero">

        <h1>KIET Student Voice</h1>

        <p>
          {role === "student"
            ? "Share your problems and help improve our college."
            : "Listen to students and improve our campus."}
        </p>

      </div>

      <div className="cards">

        <div className="stat-card">
          <AlertTriangle />
          <h3>Total Problems</h3>
          <h1>{loading ? "..." : Number(totals?.total_problems) || 0}</h1>
        </div>

        <div className="stat-card">
          <AlertTriangle />
          <h3>Pending Problems</h3>
          <h1>{loading ? "..." : Number(totals?.pending_problems) || 0}</h1>
        </div>

        <div className="stat-card solved-stat">
          <ThumbsUp />
          <h3>Solved Problems</h3>
          <h1>{loading ? "..." : Number(totals?.solved_problems) || 0}</h1>
        </div>

        <div className="stat-card">
          <Bell />
          <h3>Updates</h3>
          <h1>{loadingUpdates ? "..." : updates.length}</h1>
        </div>

      </div>

      {updatesError && <p role="alert">{updatesError}</p>}

      {role === "student" && (
        <UpdateFeed
          updates={updates.slice(0, 5)}
          loading={loadingUpdates}
          error={updatesError}
          title="Latest Management Updates"
        />
      )}

      <div className="panel">

        <h2>Votes by Category</h2>

        {loading && <p>Loading categories...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && (
          <UniqueCategoryGraph problems={analysis?.problems || []} />
        )}

      </div>

    </div>
  );
}


// PROBLEM SUBMISSION

function Problems() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingProblemId, setDeletingProblemId] = useState(null);
  const {
    problems,
    loading: loadingProblems,
    error: problemsError,
    refreshProblems
  } = useProblems();

  const user = getCurrentUser();

  async function submitProblem(e) {
    e.preventDefault();

    if (!title.trim() || !description.trim()) {
      alert("Enter problem details");
      return;
    }

    try {
      setSubmitting(true);
      await createProblem({
        title: title.trim(),
        description: description.trim(),
        category: title.trim(),
        image: image || null
      });

      setTitle("");
      setDescription("");
      setImage("");

      await refreshProblems();
      alert("Problem submitted successfully!");
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Unable to submit problem");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteMyProblem(id) {
    const problem = problems.find(p => p.id === id);

    if (
      !user?.username ||
      !problem ||
      !problem.isOwner
    ) {
      alert("You can only delete problems submitted by your account.");
      return;
    }

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this problem?"
    );

    if (!confirmDelete) return;

    try {
      setDeletingProblemId(id);
      await deleteProblemRequest(id);
      await refreshProblems();
      alert("Problem deleted successfully!");
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Unable to delete problem");
    } finally {
      setDeletingProblemId(null);
    }
  }

  return (
    <div className="content">

      <h1>Problems</h1>

      <form
        className="panel"
        onSubmit={submitProblem}
      >

        <h2>Submit Your Problem</h2>

        <label>Problem Title</label>

        <select
          value={title}
          onChange={e => setTitle(e.target.value)}
          required
        >
          <option value="" disabled>Select a problem title</option>
          {problemCategories.map((category, index) => (
            <option key={category} value={category}>
              {index + 1}. {category}
            </option>
          ))}
        </select>

        <label>Description</label>

        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Explain your problem"
          required
        />

        <label>
          <ImagePlus size={17} />
          Upload Picture (Optional)
        </label>

        <input
          type="file"
          accept="image/*"
          onChange={e => {
            const file = e.target.files?.[0];

            if (!file) return;

            if (!file.type.startsWith("image/")) {
              alert("Please select an image");
              return;
            }

            if (file.size > 5 * 1024 * 1024) {
              alert("Image size must be below 5 MB");
              return;
            }

            const reader = new FileReader();

            reader.onload = () => {
              setImage(reader.result);
            };

            reader.readAsDataURL(file);
          }}
        />

        <button
          className="blue-btn"
          type="submit"
          disabled={submitting}
        >
          <Send size={17} />
          {submitting ? "Submitting..." : "Submit Problem"}
        </button>

      </form>

      <div className="panel">

        <h2>Submitted Problems</h2>

        {loadingProblems && <p>Loading problems...</p>}
        {problemsError && <p role="alert">{problemsError}</p>}

        {!loadingProblems && !problemsError && problems.map(p => (

          <div
            className="problem-item"
            key={p.id}
          >

            <h3>{p.title}</h3>

            <p>{p.description}</p>

            {p.image && (
              <img
                className="proof-image"
                src={p.image}
                alt="Proof"
              />
            )}

            <p>Status: {p.status}</p>
            {p.student_feedback && (
              <p className="feedback-confirmation">
                Student feedback: {p.student_feedback}
              </p>
            )}

            <p>
              Submitted by: {p.submittedBy || "Unknown"}
            </p>
            {p.isOwner && <p>Votes received: {p.votes}</p>}

            {user?.username && p.isOwner && (

              <button
                className="delete-btn"
                onClick={() => deleteMyProblem(p.id)}
                disabled={deletingProblemId === p.id}
                style={{
                  background: "#dc2626",
                  color: "white",
                  border: "none",
                  padding: "10px 16px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  marginLeft: "10px"
                }}
              >
                {deletingProblemId === p.id ? "Deleting..." : "Delete"}
              </button>

            )}

          </div>

        ))}

        {!loadingProblems && !problemsError && problems.length === 0 && (
          <p>No problems submitted yet.</p>
        )}

      </div>

    </div>
  );
}


// NOTIFICATIONS

function Notifications({ role }) {
  const isStudent = role === "student";
  const loadProblems = isStudent ? fetchProblemFeed : fetchProblems;
  const {
    problems,
    loading: loadingProblems,
    error: problemsError,
    refreshProblems
  } = useProblems(loadProblems);
  const {
    notifications,
    loading: loadingNotifications,
    error: notificationsError,
    refreshNotifications
  } = useNotifications();
  const [solvingProblemId, setSolvingProblemId] = useState(null);
  const [votingProblemId, setVotingProblemId] = useState(null);
  const [feedbackByNotification, setFeedbackByNotification] = useState({});
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState(null);

  useEffect(() => {
    markAllNotificationsRead()
      .then(refreshNotifications)
      .catch(error => console.error(error));
  }, [refreshNotifications]);

  useEffect(() => {
    const interval = window.setInterval(refreshProblems, 15000);
    return () => window.clearInterval(interval);
  }, [refreshProblems]);

  async function markAsSolved(problemId) {
    try {
      setSolvingProblemId(problemId);
      await solveProblem(problemId);
      await refreshProblems();
      await refreshNotifications();
      alert("Problem marked as solved.");
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Could not update problem status");
    } finally {
      setSolvingProblemId(null);
    }
  }

  async function toggleVoteOnProblem(problemId) {
    const problem = problems.find(item => item.id === problemId);

    if (!problem || votingProblemId !== null) {
      return;
    }

    try {
      setVotingProblemId(problemId);
      if (problem.hasVoted) {
        await removeVoteForProblem(problemId);
      } else {
        await voteForProblem(problemId);
      }
      await refreshProblems();
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Unable to submit vote");
    } finally {
      setVotingProblemId(null);
    }
  }

  async function submitFeedback(notificationId) {
    const feedback = (feedbackByNotification[notificationId] || "").trim();
    const notification = notifications.find(
      item => item.id === notificationId
    );

    if (!feedback) {
      alert("Please enter your feedback.");
      return;
    }

    if (!notification?.problem_id) {
      alert("This solved notification is not linked to a problem. Please refresh or contact management.");
      return;
    }

    try {
      setSubmittingFeedbackId(notificationId);
      await submitProblemFeedback(notification.problem_id, feedback);
      await refreshNotifications();
      await refreshProblems();
      alert("Thank you for your feedback!");
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Could not submit feedback");
    } finally {
      setSubmittingFeedbackId(null);
    }
  }

  const loading = loadingNotifications || loadingProblems;
  const error = notificationsError || problemsError;
  const feedbackNotifications = notifications.filter(
    notification => notification.title === "Student Feedback"
  );
  const problemNotifications = notifications.filter(
    notification => notification.title === "New Problem Submitted"
  );
  const notifiedProblemIds = new Set(
    problemNotifications.map(notification => notification.problem_id)
  );
  const problemSubmissions = [
    ...problemNotifications.map(notification => ({
      key: `notification-${notification.id}`,
      notification,
      problem: problems.find(item => item.id === notification.problem_id)
    })),
    ...problems
      .filter(problem => !notifiedProblemIds.has(problem.id))
      .map(problem => ({ key: `problem-${problem.id}`, problem }))
  ];
  const otherNotifications = notifications.filter(
    notification => notification.title !== "New Problem Submitted"
  );
  const studentNotificationCards = [
    ...problems.map(problem => ({
      key: `problem-${problem.id}`,
      createdAt: problem.created_at,
      problem
    })),
    ...otherNotifications.map(notification => ({
      key: `notification-${notification.id}`,
      createdAt: notification.created_at,
      notification
    }))
  ].sort(
    (left, right) =>
      new Date(right.createdAt || 0) - new Date(left.createdAt || 0)
  );

  return (
    <div className="content">

      <h1>Notifications</h1>

      {isStudent ? (
        <div className="panel">
          {loading && <p>Loading notifications...</p>}
          {error && <p role="alert">{error}</p>}

          {studentNotificationCards.map(({ key, problem, notification }) => (
            <div className="problem-item" key={key}>
              {problem ? (
                <>
                  <Bell />
                  <h3>{problem.title}</h3>
                  <p>{problem.description}</p>
                  <p>Submitted by: {problem.submittedBy}</p>
                  {problem.image && (
                    <img
                      className="proof-image"
                      src={problem.image}
                      alt="Problem attachment"
                    />
                  )}
                  <p>Status: {problem.status}</p>
                  <p>Votes received: {problem.votes}</p>
                  <small>{problem.date}</small>
                  <button
                    className="vote-btn"
                    onClick={() => toggleVoteOnProblem(problem.id)}
                    disabled={votingProblemId !== null}
                  >
                    <ThumbsUp size={17} />
                    {problem.hasVoted ? "Remove Vote" : "Vote"}
                  </button>
                </>
              ) : (
                <>
                  <Bell />
                  <h3>{notification.title}</h3>
                  <p>{notification.message}</p>
                  <small>{notification.date}</small>

                  {notification.title === "Problem Solved" && (
                    notification.feedback ? (
                      <p className="feedback-confirmation">
                        Your feedback: {notification.feedback}
                      </p>
                    ) : (
                      <div className="feedback-form">
                        <textarea
                          value={feedbackByNotification[notification.id] || ""}
                          onChange={event => setFeedbackByNotification({
                            ...feedbackByNotification,
                            [notification.id]: event.target.value
                          })}
                          placeholder="Thank you sir. Type your feedback..."
                        />
                        <button
                          className="solve-btn"
                          onClick={() => submitFeedback(notification.id)}
                          disabled={submittingFeedbackId === notification.id}
                        >
                          {submittingFeedbackId === notification.id
                            ? "Submitting..."
                            : "Send Feedback"}
                        </button>
                      </div>
                    )
                  )}
                </>
              )}
            </div>
          ))}

          {!loadingNotifications &&
            !loadingProblems &&
            !error &&
            studentNotificationCards.length === 0 && (
              <p>No notifications available.</p>
            )}
        </div>
      ) : (
        <>
          {loading && <p>Loading notifications...</p>}
          {error && <p role="alert">{error}</p>}

          <div className="panel">
            <h2>Student Feedback</h2>

            {feedbackNotifications.map(notification => (
              <div className="problem-item" key={notification.id}>
                <Bell />
                <p>{notification.message}</p>
                <small>{notification.date}</small>
              </div>
            ))}

            {!loadingNotifications &&
              !notificationsError &&
              feedbackNotifications.length === 0 && (
                <p>No student feedback available.</p>
              )}
          </div>

          <div className="panel">
            <h2>Student Problem Submissions</h2>

            {problemSubmissions.map(({ key, notification, problem }) => (
              <div className="problem-item" key={key}>
                <Bell />
                <h3>{notification ? notification.title : problem.title}</h3>
                {notification && <p>{notification.message}</p>}
                {problem && <p>{problem.description}</p>}
                {problem && <p>Submitted by: {problem.submittedBy}</p>}
                <p>
                  Votes received: {notification?.vote_count ?? problem?.votes ?? 0}
                </p>
                {problem?.image && (
                <img
                  className="proof-image"
                  src={problem.image}
                  alt="Problem attachment"
                />
                )}
                {problem && <p>Status: {problem.status}</p>}
                <small>{notification?.date || problem?.date}</small>
                {problem?.status === "Pending" && (
                <button
                  className="solve-btn"
                  onClick={() => markAsSolved(problem.id)}
                  disabled={solvingProblemId === problem.id}
                >
                  {solvingProblemId === problem.id
                    ? "Marking..."
                    : "Mark as Solved"}
                </button>
                )}
              </div>
            ))}

            {!loadingProblems &&
              !problemsError &&
              problemSubmissions.length === 0 && (
                <p>No student problem submissions available.</p>
              )}
          </div>
        </>
      )}

    </div>
  );
}

function UniqueCategoryGraph({ problems }) {
  const votesByCategory = new Map();

  problems.forEach(problem => {
    const category = problem.category || problem.title;
    if (!category) return;

    votesByCategory.set(
      category,
      (votesByCategory.get(category) || 0) + (Number(problem.votes) || 0)
    );
  });

  const data = Array.from(votesByCategory, ([name, votes]) => ({
    name,
    votes
  }));

  return (
    <div className="graph">
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data}>
          <XAxis dataKey="name" stroke="#9bcaff" />
          <YAxis allowDecimals={false} stroke="#9bcaff" />
          <Tooltip />
          <Bar dataKey="votes" fill="#168cff" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ANALYSIS PAGE

function Analysis({ role }) {
  const {
    analysis,
    loading,
    error,
    refreshAnalysis
  } = useAnalysis();
  const {
    problems: managementProblems,
    loading: loadingManagementProblems,
    error: managementProblemsError,
    refreshProblems
  } = useProblems();
  const [searchTerm, setSearchTerm] = useState("");
  const [solvingCategory, setSolvingCategory] = useState(null);
  const problems = analysis?.problems || [];
  const isManagement = role === "management";
  const searchKey = searchTerm.toLowerCase().replace(/[^a-z0-9]/g, "");
  const matchingProblems = isManagement && searchKey
    ? managementProblems.filter(problem => {
        const searchableText = [
          problem.category,
          problem.title,
          problem.description
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");

        return problem.status === "Pending" &&
          searchableText.includes(searchKey);
      })
    : [];
  const problemGroups = new Map();

  matchingProblems.forEach(problem => {
    const category = problem.category || problem.title;
    if (!problemGroups.has(category)) {
      problemGroups.set(category, []);
    }
    problemGroups.get(category).push(problem);
  });

  async function solveCategory(category, problemCount) {
    const confirmed = window.confirm(
      `Mark all ${problemCount} pending "${category}" problems as solved? Notifications will be sent to their submitters.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setSolvingCategory(category);
      const result = await solveCategoryProblems(category);
      await Promise.all([refreshProblems(), refreshAnalysis()]);
      alert(
        `${result.solved_count} problems marked as solved. Notifications sent to their submitters.`
      );
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Unable to solve category problems");
    } finally {
      setSolvingCategory(null);
    }
  }

  return (
    <div className="content">

      <h1>Analysis</h1>

      <div className="panel">

        <h2>Votes by Category</h2>

        {loading && <p>Loading categories...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading &&
          !error &&
          problems.length === 0 && (
          <p>No problem categories available.</p>
        )}
        {!loading &&
          !error &&
          problems.length > 0 && (
          <UniqueCategoryGraph problems={problems} />
        )}

      </div>

      {isManagement && (
        <div className="panel">
          <h2>Search and Solve by Category</h2>
          <label htmlFor="analysis-category-search">
            Search problem category
          </label>
          <input
            id="analysis-category-search"
            value={searchTerm}
            onChange={event => setSearchTerm(event.target.value)}
            placeholder="Search Wi-Fi, Food, Hostel..."
          />

          {loadingManagementProblems && <p>Loading problems...</p>}
          {managementProblemsError && (
            <p role="alert">{managementProblemsError}</p>
          )}
          {!loadingManagementProblems &&
            !managementProblemsError &&
            !searchKey && (
              <p>Search a category to see its pending problems.</p>
            )}
          {!loadingManagementProblems &&
            !managementProblemsError &&
            searchKey &&
            problemGroups.size === 0 && (
              <p>No pending problems match this search.</p>
            )}

          {Array.from(problemGroups.entries()).map(([category, group]) => (
            <div className="problem-item" key={category}>
              <h3>{category} ({group.length} pending)</h3>
              {group.map(problem => (
                <div key={problem.id}>
                  <p>{problem.description}</p>
                  <p>Submitted by: {problem.submittedBy}</p>
                  <p>Votes received: {problem.votes}</p>
                </div>
              ))}
              <button
                className="solve-btn"
                onClick={() => solveCategory(category, group.length)}
                disabled={solvingCategory !== null}
              >
                {solvingCategory === category
                  ? "Solving..."
                  : `Mark all ${group.length} as Solved`}
              </button>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}

// MANAGEMENT UPDATES

function UpdateFeed({ updates, loading, error, title }) {
  return (
    <div className="panel">
      <h2>{title}</h2>

      {loading && <p>Loading updates...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && updates.map(update => (
        <div className="problem-item" key={update.id}>
          <h3>{update.title}</h3>
          <p>{update.message}</p>
          <small>{update.date}</small>
        </div>
      ))}

      {!loading && !error && updates.length === 0 && (
        <p>No updates published yet.</p>
      )}
    </div>
  );
}

function Updates({ role }) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [publishing, setPublishing] = useState(false);
  const {
    updates,
    loading,
    error,
    refreshUpdates
  } = useUpdates();

  async function publish(e) {
    e.preventDefault();

    if (!title.trim() || !message.trim()) {
      alert("Enter title and message");
      return;
    }

    try {
      setPublishing(true);
      await createManagementUpdate({
        title: title.trim(),
        message: message.trim()
      });

      setTitle("");
      setMessage("");

      await refreshUpdates();
      alert("Update published!");
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Could not publish update");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="content">

      <h1>Management Updates</h1>

      {role === "management" && (
        <form
          className="panel"
          onSubmit={publish}
        >

          <label>Announcement Title</label>

          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Enter title"
          />

          <label>Message</label>

          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Enter message"
          />

          <button className="blue-btn" type="submit" disabled={publishing}>
            <Send size={17} />
            {publishing ? "Publishing..." : "Publish Update"}
          </button>

        </form>
      )}

      <UpdateFeed
        updates={updates}
        loading={loading}
        error={error}
        title="Published Updates"
      />

    </div>
  );
}

// PROTECTED DASHBOARD ROUTES

function DashboardRoute() {
  const { role, page } = useParams();

  const user = getCurrentUser();
  const token = localStorage.getItem("token");

  if (!user || !token) {
    return <Navigate to="/" replace />;
  }

  if (user.role !== role) {
    return (
      <Navigate
        to={`/${user.role}/home`}
        replace
      />
    );
  }

  let screen;

  if (page === "home") {
    screen = <Home role={role} />;
  }

  else if (
    page === "problems" &&
    role === "student"
  ) {
    screen = <Problems />;
  }

  else if (page === "notifications") {
    screen = <Notifications role={role} />;
  }

  else if (page === "analysis") {
    screen = <Analysis role={role} />;
  }

  else if (page === "updates") {
    screen = <Updates role={role} />;
  }

  else {
    return (
      <Navigate
        to={`/${role}/home`}
        replace
      />
    );
  }

  return (
    <Layout role={role}>
      {screen}
    </Layout>
  );
}

// MAIN APP

export default function App() {

  useEffect(() => {
    testBackend();
  }, []);

  return (
    <Routes>

      <Route
        path="/"
        element={<Welcome />}
      />

      <Route
        path="/login/:role"
        element={<Login />}
      />

      <Route
        path="/:role/:page"
        element={<DashboardRoute />}
      />

      <Route
        path="*"
        element={<Navigate to="/" replace />} 
      />

    </Routes>
  );
}
