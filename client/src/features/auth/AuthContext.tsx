import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { ApiError, FieldErrors } from "../../api/client";
import { authService } from "./api";
import type { AuthAnswer, Credentials, Registration, User } from "./api";

interface Auth {
  user: User | null;
  loading: boolean;
  formError: string | null;
  fieldErrors: FieldErrors | null;
  login: (credentials: Credentials) => Promise<AuthAnswer>;
  register: (userData: Registration) => Promise<AuthAnswer>;
  logout: () => void;
  updateUser: (partial: Partial<User>) => void;
  clearError: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<Auth | null>(null);

// who this browser remembers being signed in
const storedUser = () => {
  try {
    const currentUser = authService.getCurrentUser();
    return authService.isAuthenticated() ? currentUser : null;
  } catch (error) {
    console.error("Auth initialization failed: ", error);
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(storedUser);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors | null>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const handleUnauthorized = () => {
      authService.clearSession();
      // Signed out and at the login page in one step. A protected page that saw "signed out" first would
      // redirect on its own, and drop the message that another redirect carries there.
      startTransition(() => {
        setUser(null);
        navigate("/login", { replace: true });
      });
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, [navigate]);

  // Another tab of this browser may sign in or out. This one follows, so that what it shows and what it sends
  // belong to the same user.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      const ofTheLogin = [null, "authToken", "user"];
      if (ofTheLogin.includes(event.key)) setUser(storedUser());
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);

  // signing in and signing up differ only in what is sent
  const start = async (request: () => Promise<AuthAnswer>) => {
    try {
      setLoading(true);
      setFormError(null);
      setFieldErrors(null);
      const data = await request();
      setUser(data.user);
      return data;
    } catch (error) {
      const failure = error as ApiError;
      setFormError(failure.message);
      setFieldErrors(failure.fieldErrors);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const login = (credentials: Credentials) =>
    start(() => authService.login(credentials));

  const register = (userData: Registration) =>
    start(() => authService.register(userData));

  const logout = () => {
    authService.logout();
    setUser(null);
  };

  const updateUser = (partial: Partial<User>) => {
    const updatedUser = { ...(user as User), ...partial };
    localStorage.setItem("user", JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  const value: Auth = {
    user,
    loading,
    formError,
    fieldErrors,
    login,
    register,
    logout,
    updateUser,
    clearError: () => {
      setFormError(null);
      setFieldErrors(null);
    },
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};
