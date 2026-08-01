import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { createDefaultShelves } from "../lib/defaultShelves.js";
import { seedGuestLibrary } from "../lib/seedGuestLibrary.js";

const router = Router();

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "30d" });
}

function publicUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}

// POST /api/auth/signup
router.post("/signup", async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res
        .status(400)
        .json({ error: "email, password, and name are required" });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res
        .status(409)
        .json({ error: "An account with that email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, passwordHash, name, isGuest: false },
    });

    await createDefaultShelves(user.id);

    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  } catch (err) {
    console.error("Signup failed:", err);
    res.status(500).json({
      error: "Something went wrong creating your account. Please try again.",
    });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "email and password are required" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    res.json({ token: signToken(user.id), user: publicUser(user) });
  } catch (err) {
    console.error("Login failed:", err);
    res
      .status(500)
      .json({ error: "Something went wrong logging in. Please try again." });
  }
});

// POST /api/auth/guest
// Creates a fresh throwaway account pre-populated with sample data so the
// app feels alive immediately, with no signup friction.
router.post("/guest", async (req, res) => {
  try {
    const user = await prisma.user.create({
      data: { name: "Guest Reader", isGuest: true },
    });

    await createDefaultShelves(user.id);
    await seedGuestLibrary(user.id);

    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  } catch (err) {
    console.error("Guest signup failed:", err);
    res.status(500).json({
      error:
        "Something went wrong setting up your guest account. Please try again.",
    });
  }
});

export default router;
