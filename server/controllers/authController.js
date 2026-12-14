import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import HRState from "../models/HRState.js";
import User from "../models/User.js";

const passwordRounds = 12;

const createToken = (user) => jwt.sign(
  { sub: user.id },
  process.env.JWT_SECRET,
  { expiresIn: "8h" },
);

const serializeUser = (user) => ({
  id: user.id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  role: user.role,
  employeeId: user.employeeId,
});

export const registerEmployee = async (req, res, next) => {
  const { firstName, lastName, email, password } = req.body;
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (typeof firstName !== "string" || !firstName.trim()
    || typeof lastName !== "string" || !lastName.trim()
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: "Enter a first name, last name, and valid email address." });
  }
  if (firstName.trim().length > 80 || lastName.trim().length > 80 || normalizedEmail.length > 254) {
    return res.status(400).json({ message: "Your name or email is too long." });
  }
  if (typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters." });
  }

  try {
    const existingUser = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
    const passwordHash = await bcrypt.hash(password, passwordRounds);
    if (existingUser) {
      if (existingUser.role !== "EMPLOYEE" || existingUser.approvalStatus !== "REJECTED") {
        return res.status(409).json({ message: "An account with this email already exists." });
      }
      existingUser.firstName = firstName.trim();
      existingUser.lastName = lastName.trim();
      existingUser.passwordHash = passwordHash;
      existingUser.approvalStatus = "PENDING";
      existingUser.active = false;
      await existingUser.save();
      return res.status(201).json({
        message: "Registration submitted. An administrator must approve your account before you can sign in.",
      });
    }

    const savedState = await HRState.findById("primary");
    const existingEmployee = savedState?.state?.employees?.find((employee) => employee.email?.toLowerCase() === normalizedEmail);
    await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "EMPLOYEE",
      approvalStatus: "PENDING",
      active: false,
      employeeId: existingEmployee?._id || randomUUID(),
    });
    res.status(201).json({
      message: "Registration submitted. An administrator must approve your account before you can sign in.",
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  const { email, password, portal } = req.body;
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!["admin", "employee"].includes(portal)) {
    return res.status(400).json({ message: "Choose a valid sign-in portal." });
  }
  if (!normalizedEmail || typeof password !== "string" || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  try {
    const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
    if (!user || !await bcrypt.compare(password, user.passwordHash)) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    if (user.approvalStatus === "PENDING") {
      return res.status(403).json({ message: "Your registration is waiting for administrator approval." });
    }
    if (user.approvalStatus === "REJECTED") {
      return res.status(403).json({ message: "Your registration was not approved. Contact the administrator or submit a new registration." });
    }
    if (!user.active) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    if (portal === "admin" && !["ADMIN", "HR_MANAGER"].includes(user.role)) {
      return res.status(403).json({ message: "This account does not have administrator access." });
    }
    if (portal === "employee" && user.role === "ADMIN") {
      return res.status(403).json({ message: "Use the administrator portal for this account." });
    }

    res.json({ token: createToken(user), user: serializeUser(user) });
  } catch (error) {
    next(error);
  }
};

export const currentUser = (req, res) => {
  res.json({ user: serializeUser(req.user) });
};
