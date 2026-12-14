import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import LoginLeftSide from "./LoginLeftside.jsx";
import { useHR } from "../store/HRStore";

const LoginForm = ({
  title,
  subtitle,
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { authenticate } = useHR();
  const isAdminLogin = pathname === "/login/admin";
  const pageTitle = title || (isAdminLogin ? "Admin sign in" : "Employee sign in");
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegistering = !isAdminLogin && mode === "register";
  const pageSubtitle = subtitle || (isAdminLogin
    ? "Sign in with the administrator account configured for this project."
    : isRegistering ? "Submit your employee registration for administrator review." : "Sign in to your employee account.");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const result = await authenticate(isRegistering ? "register" : "login", {
        email: email.trim().toLowerCase(),
        password,
        portal: isAdminLogin ? "admin" : "employee",
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      if (isRegistering) {
        setMode("login");
        setPassword("");
        toast.success(result.message);
        return;
      }
      navigate("/dashboard");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <LoginLeftSide />
      <div className="flex flex-1 items-center justify-center bg-white p-6 sm:p-12">
        <div className="w-full max-w-md animate-fade-in">
          <Link
            to="/login"
            className="mb-10 inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-slate-700"
          >
            <span aria-hidden="true">&larr;</span> Back to portals
          </Link>

          <div className="mb-8">
            <h1 className="text-2xl font-medium text-zinc-800 sm:text-3xl">{pageTitle}</h1>
            <p className="mt-2 text-sm text-slate-500 sm:text-base">{pageSubtitle}</p>
          </div>

          {!isAdminLogin && <div className="mb-6 rounded-lg border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
            <p>{isRegistering
                ? "Register with your details. An Admin must approve your account before you can sign in."
                : "Use your registered email and password."}</p>
          </div>}

          <form className="space-y-5" onSubmit={handleSubmit}>
            {isRegistering && <>
              <div>
                <label htmlFor="firstName" className="mb-2 block text-sm font-medium text-slate-700">First name</label>
                <input id="firstName" value={firstName} onChange={(event) => setFirstName(event.target.value)} required maxLength={80} autoComplete="given-name" />
              </div>
              <div>
                <label htmlFor="lastName" className="mb-2 block text-sm font-medium text-slate-700">Last name</label>
                <input id="lastName" value={lastName} onChange={(event) => setLastName(event.target.value)} required maxLength={80} autoComplete="family-name" />
              </div>
            </>}
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">
                Email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
                placeholder="john@example.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                  autoComplete="current-password"
                  className="pr-16"
                  placeholder="Password"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500 hover:text-slate-700"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <svg
                    aria-hidden="true"
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                    {showPassword && <path d="m4 4 16 16" />}
                  </svg>
                </button>
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? "Please wait..." : isRegistering ? "Create account" : "Sign in"}
            </button>
          </form>
          {!isAdminLogin && <p className="mt-5 text-center text-sm text-slate-500">
            {isRegistering ? "Already registered?" : "Need an account?"}{" "}
            <button type="button" className="font-semibold text-indigo-600 hover:text-indigo-700" onClick={() => setMode(isRegistering ? "login" : "register")}>
              {isRegistering ? "Sign in" : "Create employee account"}
            </button>
          </p>}
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
