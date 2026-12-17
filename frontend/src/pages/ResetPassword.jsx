import React, { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle,
  ArrowLeft,
  Building2,
} from "lucide-react";
import api from "../api";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Reset link is invalid or missing.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await api.post("/auth/reset-password", {
        token: token,
        new_password: password,
      });

      setSuccess(true);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Reset link is invalid or expired.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-5 relative overflow-hidden">
      <div className="absolute w-96 h-96 bg-blue-600/20 blur-3xl rounded-full -top-20 -left-20" />
      <div className="absolute w-96 h-96 bg-cyan-500/10 blur-3xl rounded-full -bottom-20 -right-20" />

      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white mb-4">
            <Building2 size={28} />
          </div>

          <h1 className="text-3xl font-bold text-white">
            SmartEstate <span className="text-blue-400">AI</span>
          </h1>

          <p className="text-slate-400 mt-2">Secure Account Recovery</p>
        </div>

        <div className="bg-slate-900/90 border border-slate-700 rounded-3xl p-8 shadow-2xl">
          {success ? (
            <div className="text-center py-5">
              <CheckCircle
                size={60}
                className="text-emerald-400 mx-auto mb-5"
              />

              <h2 className="text-2xl font-bold text-white">
                Password Updated!
              </h2>

              <p className="text-slate-400 text-sm mt-3">
                Your password has been changed successfully. You can now log in
                with your new password.
              </p>

              <button
                onClick={() => navigate("/login")}
                className="w-full mt-7 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 rounded-xl"
              >
                Continue to Login
              </button>
            </div>
          ) : (
            <>
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-5">
                <Lock className="text-blue-400" size={28} />
              </div>

              <h2 className="text-2xl font-bold text-white">
                Create New Password
              </h2>

              <p className="text-slate-400 text-sm mt-2 mb-7">
                Choose a strong password for your account.
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="text-sm text-slate-300 block mb-2">
                    New Password
                  </label>

                  <div className="relative">
                    <Lock
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      size={18}
                    />

                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3.5 pl-12 pr-12 text-white outline-none focus:border-blue-500"
                      minLength={8}
                      maxLength={128}
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500"
                    >
                      {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-sm text-slate-300 block mb-2">
                    Confirm Password
                  </label>

                  <div className="relative">
                    <Lock
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      size={18}
                    />

                    <input
                      type={showConfirm ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3.5 pl-12 pr-12 text-white outline-none focus:border-blue-500"
                      minLength={8}
                      maxLength={128}
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500"
                    >
                      {showConfirm ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>

                {error && <p className="text-red-400 text-sm">{error}</p>}

                <button
                  type="submit"
                  disabled={loading || !token}
                  className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold py-3.5 rounded-xl transition"
                >
                  {loading ? "Updating..." : "Reset Password"}
                </button>
              </form>
            </>
          )}

          {!success && (
            <div className="border-t border-slate-800 mt-7 pt-6">
              <Link
                to="/login"
                className="flex items-center justify-center gap-2 text-slate-400 hover:text-white text-sm"
              >
                <ArrowLeft size={17} />
                Back to Login
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
