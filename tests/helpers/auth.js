import jwt from "jsonwebtoken";

export function makeToken(payload = { id: "000000000000000000000000", isAdmin: true }) {
  return jwt.sign(payload, process.env.SECRET);
}
