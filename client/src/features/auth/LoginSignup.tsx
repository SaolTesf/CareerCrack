import { useState, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import "./LoginSignup.css";
import { Login } from "./Login";
import { SignUp } from "./SignUp";
import { useAuth } from "./AuthContext";
import type { Credentials, Registration } from "./api";

export const LoginSignup = () => {
  const [searchParams] = useSearchParams();
  const [action, setAction] = useState<"Login" | "Sign Up">(
    searchParams.get("mode") === "login" ? "Login" : "Sign Up",
  );
  const {
    login,
    register,
    loading,
    formError,
    fieldErrors,
    clearError,
    isAuthenticated,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { message?: string } | null)?.message;

  // will navigate automatically when the user is authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/home", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleLogin = async (credentials: Credentials) => {
    try {
      await login(credentials);
      console.log("Login Successful");
    } catch (error) {
      console.error("Login failed: ", error);
    }
  };

  const handleRegister = async (userData: Registration) => {
    try {
      await register(userData);
      console.log("Register Successful");
    } catch (error) {
      console.error("Registration failed: ", error);
    }
  };

  const switchAction = (next: "Login" | "Sign Up") => {
    if (action === next || loading) return;
    clearError();
    setAction(next);
  };

  return (
    <div className="container">
      <div className="header">
        <div className="text">{action}</div>
        <div className="underline" />
      </div>

      {formError && <div className="error-message">{formError}</div>}
      {notice && (
        <div className="auth-notice" role="status">
          {notice}
        </div>
      )}

      {action === "Login" ? (
        <Login
          onSubmit={handleLogin}
          loading={loading}
          fieldErrors={fieldErrors}
        />
      ) : (
        <SignUp
          onSubmit={handleRegister}
          loading={loading}
          fieldErrors={fieldErrors}
        />
      )}

      <div className="auth-switch">
        {action === "Login" ? (
          <div>
            Don't have an account?{" "}
            <span
              onClick={() => switchAction("Sign Up")}
              style={{
                opacity: loading ? 0.5 : 1,
                pointerEvents: loading ? "none" : "auto",
              }}
            >
              Sign Up
            </span>
          </div>
        ) : (
          <div>
            Have an account?{" "}
            <span
              onClick={() => switchAction("Login")}
              style={{
                opacity: loading ? 0.5 : 1,
                pointerEvents: loading ? "none" : "auto",
              }}
            >
              Login
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
