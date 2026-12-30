import { useCallback, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import Header from "./components/Header";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import { getUser, saveSession, clearSession } from "./session";

function App() {
  const navigate = useNavigate();
  const [user, setUser] = useState(getUser);

  function handleLogin(session) {
    saveSession(session);
    setUser(session.user);
    navigate("/");
  }

  const handleLogout = useCallback(() => {
    clearSession();
    setUser(null);
    navigate("/login");
  }, [navigate]);

  return (
    <>
      <Header user={user} onLogout={handleLogout} />
      <Routes>
        <Route
          path="/"
          element={
            user ? <DashboardPage user={user} onUnauthorized={handleLogout} /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <LoginPage onLogin={handleLogin} />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/" replace /> : <RegisterPage />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;
