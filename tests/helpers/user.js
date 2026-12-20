import bcrypt from "bcryptjs";
import User from "../../models/User.js";

let userCounter = 0;

export function uniqueUser(overrides = {}) {
  userCounter += 1;
  const suffix = `${Date.now()}-${userCounter}`;
  return {
    username: `test-user-${suffix}`,
    email: `test-user-${suffix}@example.com`,
    password: "secret123",
    ...overrides,
  };
}

export async function createUser(overrides = {}) {
  const data = uniqueUser(overrides);
  const hash = bcrypt.hashSync(data.password, 10);
  const user = await User.create({ ...data, password: hash });
  return { user, password: data.password };
}
