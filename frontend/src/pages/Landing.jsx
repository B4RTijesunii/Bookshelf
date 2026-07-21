import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext.jsx";

export default function Landing() {
  const navigate = useNavigate();
  const { continueAsGuest } = useAuth();

  async function handleGuest() {
    await continueAsGuest();
    navigate("/app");
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-xs tracking-[0.2em] text-accent uppercase">
        B4R LIBRARY
      </p>
      <h1 className="font-display text-4xl font-bold max-w-md">
        Read more. Remember more.
      </h1>
      <p className="text-muted max-w-sm">
        A quiet, focused place to track your books, your pace, and your year.
      </p>
      <div className="flex gap-3">
        <Link
          to="/signup"
          className="bg-accent text-white px-6 py-3 rounded-lg text-sm font-medium"
        >
          Sign up free
        </Link>
        <button
          onClick={handleGuest}
          className="border border-border px-6 py-3 rounded-lg text-sm font-medium"
        >
          Try as guest
        </button>
      </div>
      <Link to="/login" className="text-sm text-muted underline mt-2">
        Already have an account? Log in
      </Link>
    </div>
  );
}
