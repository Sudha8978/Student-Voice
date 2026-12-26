import React, { useState, useEffect, useCallback } from "react";
import {
  testBackend,
  loginStudent,
  registerStudent,
  fetchProblems,
  fetchUpdates,
  createProblem,
  createManagementUpdate,
  deleteProblem as deleteProblemRequest,
  solveProblem,
  fetchNotifications,
  markAllNotificationsRead,
  markManagementUpdatesRead,
  submitProblemFeedback,
  voteForProblem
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

function hasVoted(problem, username) {
  return Boolean(
    problem.hasVoted ||
    (
      username &&
      Array.isArray(problem.votedBy) &&
      problem.votedBy.includes(username)
    )
  );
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

function useProblems() {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshProblems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await fetchProblems();
      setProblems(result);
      return result;
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.message || "Unable to load problems");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProblems();
  }, [refreshProblems]);

  return { problems, loading, error, refreshProblems };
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
  const { problems, loading, error } = useProblems();
  const {
    updates,
    loading: loadingUpdates,
    error: updatesError
  } = useUpdates();
  const pendingProblems = problems.filter(
    problem => problem.status === "Pending"
  ).length;
  const solvedProblems = problems.filter(
    problem => problem.status === "Solved"
  ).length;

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
          <h1>{loading ? "..." : problems.length}</h1>
        </div>

        <div className="stat-card">
          <AlertTriangle />
          <h3>Pending Problems</h3>
          <h1>{loading ? "..." : pendingProblems}</h1>
        </div>

        <div className="stat-card solved-stat">
          <ThumbsUp />
          <h3>Solved Problems</h3>
          <h1>{loading ? "..." : solvedProblems}</h1>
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

        <h2>Problem Overview</h2>

        {error && <p role="alert">{error}</p>}
        <ProblemGraph problems={problems} />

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

  async function vote(id) {
    if (!user?.username) {
      alert("Please log in to vote.");
      return;
    }

    const problem = problems.find(p => p.id === id);

    if (!problem) {
      alert("Problem not found.");
      return;
    }

    if (hasVoted(problem, user.username)) {
      alert("You have already voted for this problem.");
      return;
    }

    try {
      await voteForProblem(id);
      await refreshProblems();
    } catch (requestError) {
      console.error(requestError);
      alert(requestError.message || "Unable to submit vote");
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

            <button
              className="vote-btn"
              onClick={() => vote(p.id)}
              disabled={!user?.username || hasVoted(p, user.username)}
            >
              <ThumbsUp size={17} />
              {p.votes || 0} Votes
              {hasVoted(p, user?.username) ? " (Voted)" : ""}
            </button>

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
  const {
    problems,
    loading: loadingProblems,
    error: problemsError,
    refreshProblems
  } = useProblems();
  const {
    notifications,
    loading: loadingNotifications,
    error: notificationsError,
    refreshNotifications
  } = useNotifications();
  const [solvingProblemId, setSolvingProblemId] = useState(null);
  const [feedbackByNotification, setFeedbackByNotification] = useState({});
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState(null);
  const isStudent = role === "student";

  useEffect(() => {
    markAllNotificationsRead()
      .then(refreshNotifications)
      .catch(error => console.error(error));
  }, [refreshNotifications]);

  useEffect(() => {
    if (isStudent) {
      return undefined;
    }

    const interval = window.setInterval(refreshProblems, 15000);
    return () => window.clearInterval(interval);
  }, [isStudent, refreshProblems]);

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

  const loading = isStudent ? loadingNotifications : loadingProblems;
  const error = isStudent
    ? notificationsError
    : notificationsError || problemsError;
  const feedbackNotifications = notifications.filter(
    notification => notification.title === "Student Feedback"
  );

  return (
    <div className="content">

      <h1>Notifications</h1>

      {isStudent ? (
        <div className="panel">
          {loading && <p>Loading notifications...</p>}
          {error && <p role="alert">{error}</p>}

          <>
            {notifications.map(notification => (
              <div className="problem-item" key={notification.id}>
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
              </div>
            ))}

            {!loadingNotifications &&
              !notificationsError &&
              notifications.length === 0 && (
                <p>No notifications available.</p>
              )}
          </>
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

            {problems.map(problem => (
              <div className="problem-item" key={problem.id}>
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
                <small>{problem.date}</small>
                {problem.status === "Pending" && (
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
              problems.length === 0 && (
                <p>No student problem submissions available.</p>
              )}
          </div>
        </>
      )}

    </div>
  );
}

// ANALYSIS GRAPH

function ProblemGraph({ problems }) {
  const data = problems.map(p => ({
    name:
      p.title.length > 15
        ? p.title.slice(0, 15) + "..."
        : p.title,
    votes: p.votes || 0
  }));

  return (
    <div className="graph">

      <ResponsiveContainer
        width="100%"
        height={300}
      >

        <BarChart data={data}>

          <XAxis
            dataKey="name"
            stroke="#9bcaff"
          />

          <YAxis stroke="#9bcaff" />

          <Tooltip />

          <Bar
            dataKey="votes"
            fill="#168cff"
          />

        </BarChart>

      </ResponsiveContainer>

    </div>
  );
}

// ANALYSIS PAGE

function Analysis() {
  const { problems, loading, error } = useProblems();

  return (
    <div className="content">

      <h1>Analysis</h1>

      <div className="panel">

        <h2>Problem Voting Analysis</h2>

        {loading && <p>Loading problems...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && <ProblemGraph problems={problems} />}

      </div>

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

  else if (page === "analysis") {6
    screen = <Analysis />;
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
