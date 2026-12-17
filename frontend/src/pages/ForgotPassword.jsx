import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  ArrowLeft,
  ShieldCheck,
  CheckCircle,
  Building2,
} from "lucide-react";
import api from "../api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (!email.trim()) {
      setError("Please enter your registered email.");
      return;
    }

    try {
      setLoading(true);

      await api.post("/auth/forgot-password", {
        email: email.trim(),
      });

      setSuccess(true);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to process your request. Please try again.",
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
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30 mb-4">
            <Building2 size={28} />
          </div>

          <h1 className="text-3xl font-bold text-white">
            SmartEstate <span className="text-blue-400">AI</span>
          </h1>

          <p className="text-slate-400 mt-2">
            Intelligent Real Estate Platform
          </p>
        </div>

        <div className="bg-slate-900/90 border border-slate-700 rounded-3xl p-8 shadow-2xl">
          {!success ? (
            <>
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-5">
                <ShieldCheck className="text-blue-400" size={30} />
              </div>

              <h2 className="text-2xl font-bold text-white">
                Forgot Password?
              </h2>

              <p className="text-slate-400 text-sm mt-2 mb-7">
                Enter your registered email address. We will send you a password
                reset link.
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="text-sm text-slate-300 block mb-2">
                    Email Address
                  </label>

                  <div className="relative">
                    <Mail
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      size={19}
                    />

                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3.5 pl-12 pr-4 text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      required
                    />
                  </div>
                </div>

                {error && <p className="text-red-400 text-sm">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold py-3.5 rounded-xl transition-all shadow-lg shadow-blue-600/20"
                >
                  {loading ? "Sending..." : "Send Reset Link"}
                </button>
              </form>
            </>
          ) : (
            <div className="text-center py-5">
              <CheckCircle
                size={58}
                className="text-emerald-400 mx-auto mb-5"
              />

              <h2 className="text-2xl font-bold text-white">
                Check Your Email
              </h2>

              <p className="text-slate-400 text-sm mt-3 leading-6">
                If an account exists for this email, you will receive a password
                reset link. Please check your inbox and spam folder.
              </p>

              <button
                onClick={() => {
                  setSuccess(false);
                  setEmail("");
                }}
                className="mt-6 text-blue-400 hover:text-blue-300 text-sm"
              >
                Try another email
              </button>
            </div>
          )}

          <div className="border-t border-slate-800 mt-7 pt-6">
            <Link
              to="/login"
              className="flex items-center justify-center gap-2 text-slate-400 hover:text-white text-sm transition"
            >
              <ArrowLeft size={17} />
              Back to Login
            </Link>
          </div>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          © 2026 SmartEstate AI. All rights reserved.
        </p>
      </div>
    </div>
  );
}
