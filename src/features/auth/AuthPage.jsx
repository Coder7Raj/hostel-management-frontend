import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { useAuth } from "../../contexts/useAuth";

export default function AuthPage({ mode = "login" }) {
  const isLogin = mode === "login";
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });

  const [searchParams] = useSearchParams();

  const requestedReturnTo = searchParams.get("returnTo");

  const returnTo =
    requestedReturnTo?.startsWith("/") && !requestedReturnTo.startsWith("//")
      ? requestedReturnTo
      : "/app";

  const authSwitchPath = (path) =>
    requestedReturnTo
      ? `${path}?returnTo=${encodeURIComponent(returnTo)}`
      : path;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);

    try {
      if (isLogin) {
        await login({
          email: form.email.trim(),
          password: form.password,
        });
        toast.success("Welcome back!");
      } else {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        });
        toast.success("Your account has been created!");
      }

      navigate(returnTo, { replace: true });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080d19] text-white">
      <div className="pointer-events-none absolute -left-48 -top-48 h-125 w-125 rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-125 w-125 rounded-full bg-violet-600/20 blur-[120px]" />

      <div className="relative mx-auto grid min-h-screen max-w-360 lg:grid-cols-2">
        <section className="hidden flex-col justify-between p-12 lg:flex xl:p-20">
          <Link to="/login" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500 shadow-lg shadow-blue-500/30">
              <Building2 size={23} />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight">HostelFlow</p>
              <p className="text-xs text-slate-400">
                Hostel management, simplified
              </p>
            </div>
          </Link>

          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="max-w-xl"
          >
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-blue-200">
              <Sparkles size={15} />A smarter way to manage your hostel
            </div>

            <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight xl:text-6xl">
              Everything in
              <span className="block bg-linear-to-r from-blue-400 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
                one place.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-base leading-7 text-slate-400">
              Manage residents, meals, finances, rice accounts and monthly
              reports with clarity and confidence.
            </p>

            <div className="mt-12 grid grid-cols-2 gap-4">
              {[
                {
                  icon: UserRound,
                  title: "People first",
                  description: "Resident and role management",
                },
                {
                  icon: ShieldCheck,
                  title: "Secure by design",
                  description: "Controlled access and transparency",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-white/4 p-5 backdrop-blur-xl"
                >
                  <item.icon className="mb-4 text-blue-300" size={22} />
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>

          <p className="text-xs text-slate-500">
            Secure hostel operations. Better everyday management.
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-12 sm:px-10 lg:px-14">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="w-full max-w-md"
          >
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500">
                <Building2 size={21} />
              </div>
              <span className="text-lg font-bold">HostelFlow</span>
            </div>

            <div className="mb-8">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-blue-300">
                <Sparkles size={15} />
                Welcome to HostelFlow
              </p>
              <h2 className="text-3xl font-semibold tracking-tight">
                {isLogin ? "Welcome back" : "Create your account"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {isLogin
                  ? "Sign in to continue managing your hostel."
                  : "Get started with your hostel management workspace."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {!isLogin && (
                <>
                  <Field
                    label="Full name"
                    icon={UserRound}
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    placeholder="Your full name"
                    required
                    minLength={2}
                    maxLength={100}
                  />
                  <Field
                    label="Phone number"
                    icon={Phone}
                    name="phone"
                    value={form.phone}
                    onChange={updateField}
                    placeholder="Optional phone number"
                    maxLength={30}
                  />
                </>
              )}

              <Field
                label="Email address"
                icon={Mail}
                type="email"
                name="email"
                value={form.email}
                onChange={updateField}
                placeholder="you@example.com"
                required
                maxLength={255}
              />

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-200">
                  Password
                </label>
                <div className="relative">
                  <LockKeyhole
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={form.password}
                    onChange={updateField}
                    placeholder="Enter your password"
                    required
                    minLength={isLogin ? 1 : 8}
                    maxLength={72}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    className="h-12 w-full rounded-xl border border-white/10 bg-white/5 pl-11 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-white"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {!isLogin && (
                  <p className="mt-2 text-xs text-slate-500">
                    Use at least 8 characters.
                  </p>
                )}
              </div>

              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                disabled={submitting}
                type="submit"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-500 to-indigo-500 text-sm font-semibold shadow-lg shadow-blue-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting
                  ? "Please wait..."
                  : isLogin
                    ? "Sign in"
                    : "Create account"}
                {!submitting && <ArrowRight size={17} />}
              </motion.button>
            </form>

            <p className="mt-8 text-center text-sm text-slate-400">
              {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
              <Link
                to={authSwitchPath(isLogin ? "/register" : "/login")}
                className="font-semibold text-blue-300 transition hover:text-blue-200"
              >
                {isLogin ? "Create account" : "Sign in"}
              </Link>
            </p>

            <div className="mt-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck size={15} />
              Your account is protected by secure authentication.
            </div>
          </motion.div>
        </section>
      </div>
    </main>
  );
}

function Field({ label, icon: Icon, type = "text", ...props }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-200">
        {label}
      </label>
      <div className="relative">
        <Icon
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
        />
        <input
          type={type}
          autoComplete={props.name === "email" ? "email" : "name"}
          {...props}
          className="h-12 w-full rounded-xl border border-white/10 bg-white/5 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
        />
      </div>
    </div>
  );
}
