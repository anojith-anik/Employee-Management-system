import bcrypt from "bcrypt";
import User from "../models/User.js";

const seedAdmin = async () => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env to create the administrator account.");
  }
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
  }

  const existing = await User.findOne({ email }).select("+passwordHash");
  if (existing) {
    if (existing.role !== "ADMIN") {
      throw new Error("ADMIN_EMAIL is already registered as a non-administrator account.");
    }
    const passwordMatches = await bcrypt.compare(password, existing.passwordHash);
    if (existing.approvalStatus !== "APPROVED" || !passwordMatches) {
      existing.passwordHash = await bcrypt.hash(password, 12);
      existing.approvalStatus = "APPROVED";
      await existing.save();
    }
    return;
  }

  const [firstName, ...lastName] = (process.env.ADMIN_NAME || "System Administrator").trim().split(/\s+/);
  const passwordHash = await bcrypt.hash(password, 12);
  await User.create({
    firstName,
    lastName: lastName.join(" ") || "Administrator",
    email,
    passwordHash,
    role: "ADMIN",
    approvalStatus: "APPROVED",
  });
  console.log("Administrator account created.");
};

export default seedAdmin;
