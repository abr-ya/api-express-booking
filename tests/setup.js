import { afterAll, afterEach, beforeAll } from "vitest";
import {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} from "./helpers/testDb.js";

if (!process.env.SECRET) {
  process.env.SECRET = "test-secret";
}

beforeAll(async () => {
  await connectTestDatabase();
});

afterEach(async () => {
  await resetTestDatabase();
});

afterAll(async () => {
  await disconnectTestDatabase();
});
