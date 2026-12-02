import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import LoginLeftSide from "./LoginLeftside.jsx";
import { dummyLoginData } from "../assets/assets";

const LoginForm = ({
  title,
  subtitle,
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAdminLogin = pathname === "/login/admin";
  const accountType = isAdminLogin ? "admin" : "employee";
  const demoAccount = dummyLoginData[accountType];
  const pageTitle = title || (isAdminLogin ? "Admin sign in" : "Employee sign in");
  const pageSubtitle = subtitle || "Enter the demo credentials below to continue.";
  const [email, setEmail] = useState(demoAccount.email);
  const [password, setPassword] = useState(demoAccount.password);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (email.trim().toLowerCase() !== demoAccount.email || password !== demoAccount.password) {
      toast.error("Email or password is incorrect. Use the demo credentials shown below.");
      return;
    }

    const { firstName, lastName, role } = demoAccount;
    sessionStorage.setItem("emsUser", JSON.stringify({
      firstName,
      lastName,
      email: demoAccount.email,
      role,
    }));
    navigate("/dashboard");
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

          <div className="mb-6 rounded-lg border border-indigo-100 bg-indigo-50 p-4 text-sm">
            <p className="font-medium text-indigo-900">Demo credentials</p>
            <p className="mt-2 text-indigo-800">Email: <span className="font-mono">{demoAccount.email}</span></p>
            <p className="mt-1 text-indigo-800">Password: <span className="font-mono">{demoAccount.password}</span></p>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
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

            <button type="submit" className="btn-primary w-full">
              Sign in
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
