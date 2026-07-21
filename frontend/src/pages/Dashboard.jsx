import { useAuth } from "../lib/AuthContext.jsx";

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <div className="p-8">
      <h1 className="font-display text-2xl font-bold">Welcome, {user?.name}</h1>
      <p className="text-muted mt-2">
        This is a placeholder — the real shelves view is coming in the next
        step.
      </p>
    </div>
  );
}
