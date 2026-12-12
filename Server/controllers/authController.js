const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const validateEmail = require("../utils/validateEmail");
const validatePassword = require("../utils/validatePassword");
const formatUser = require("../utils/formatUser");
const { generateToken, generateResetToken, JWT_SECRET } = require("../utils/generateToken");

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ message: "Full name is required" });
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.message });
    }

    const passwordCheck = validatePassword(password, confirmPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    const existingUser = await User.findOne({ email: emailCheck.value });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: emailCheck.value,
      password: passwordHash,
      isVerified: true,
    });

    const token = generateToken(user._id);
    res.status(201).json({ token, user: formatUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.message });
    }

    if (!password) {
      return res.status(400).json({ message: "Password is required" });
    }

    const user = await User.findOne({ email: emailCheck.value });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = generateToken(user._id);
    res.status(200).json({ token, user: formatUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// POST /api/auth/forgot-password
// Generates a short-lived reset token and returns it directly.
// In production you would email a link containing this token;
// for now it is returned in the response so the frontend can
// navigate straight to the reset page without any email dependency.
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.message });
    }

    const user = await User.findOne({ email: emailCheck.value });
    if (!user) {
      // Don't reveal whether the email exists
      return res.status(200).json({ message: "If that email is registered you will receive a reset link." });
    }

    const resetToken = generateResetToken(emailCheck.value);
    // Return the token directly so the frontend can proceed immediately
    res.status(200).json({ resetToken });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body;

    if (!resetToken) {
      return res.status(400).json({ message: "Reset token is required" });
    }

    const passwordCheck = validatePassword(newPassword, confirmPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, JWT_SECRET);
    } catch {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }

    if (decoded.purpose !== "reset" || !decoded.email) {
      return res.status(400).json({ message: "Invalid reset token" });
    }

    const user = await User.findOne({ email: decoded.email });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.status(200).json({ message: "Password updated successfully. Please login with your new password." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

module.exports = { register, login, forgotPassword, resetPassword };
