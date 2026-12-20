import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const TEST_DB_NAME = "booking_test";

export function assertTestDatabaseName(databaseName) {
  if (typeof databaseName !== "string" || !/test/i.test(databaseName)) {
    throw new Error(`Refusing to access non-test database: ${databaseName || "<unknown>"}`);
  }
}

export function getTestMongoUri() {
  if (process.env.TEST_MONGO_URI) {
    return process.env.TEST_MONGO_URI;
  }

  const { MONGO_USER, MONGO_PASS } = process.env;
  if (!MONGO_USER || !MONGO_PASS) {
    throw new Error("Set TEST_MONGO_URI or MONGO_USER/MONGO_PASS in .env before running tests");
  }

  return `mongodb+srv://${MONGO_USER}:${MONGO_PASS}@cluster0.4ajdzvq.mongodb.net/${TEST_DB_NAME}`;
}

export async function connectTestDatabase() {
  await mongoose.connect(getTestMongoUri(), { serverSelectionTimeoutMS: 30000 });
  assertTestDatabaseName(mongoose.connection.db?.databaseName);
}

export async function resetTestDatabase() {
  assertTestDatabaseName(mongoose.connection.db?.databaseName);
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDatabase() {
  await mongoose.disconnect();
}
