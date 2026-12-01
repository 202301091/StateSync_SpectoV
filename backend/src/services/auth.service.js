import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import {
  createUser,
  findUserByEmail,
  findUserById,
} from "../repositories/auth.repository.js";
import { ApiError } from "../utils/ApiError.js";

const BCRYPT_SALT_ROUNDS = 12;

function signAuthToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.created_at,
  };
}

export async function signup({ name, email, password }) {
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new ApiError(409, "An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const created = await createUser({ name, email, passwordHash });
  const publicUser = toPublicUser(created);
  const token = signAuthToken(publicUser);

  return { user: publicUser, token };
}

export async function login({ email, password }) {
  const user = await findUserByEmail(email);
  if (!user) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const isValid = await bcrypt.compare(password, user.password_hash);
  if (!isValid) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const publicUser = toPublicUser(user);
  const token = signAuthToken(publicUser);

  return { user: publicUser, token };
}

export async function getCurrentUser(userId) {
  const user = await findUserById(userId);
  if (!user) {
    throw new ApiError(401, "Session is no longer valid.");
  }
  return toPublicUser(user);
}
