import { Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import Shelves from "./pages/Shelves.jsx";
import BookDetail from "./pages/BookDetail.jsx";
import Discover from "./pages/Discover.jsx";
import Stats from "./pages/Stats.jsx";
import Goals from "./pages/Goals.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AppLayout from "./components/AppLayout.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {/* Every page under /app shares the sidebar + command palette shell,
          rendered via AppLayout's <Outlet />. */}
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Shelves />} />
        <Route path="book/:userBookId" element={<BookDetail />} />
        <Route path="discover" element={<Discover />} />
        <Route path="stats" element={<Stats />} />
        <Route path="goals" element={<Goals />} />
      </Route>
    </Routes>
  );
}
