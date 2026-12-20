import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";

describe("Error envelope characterization", () => {
  it("returns the global error envelope for a missing token", async () => {
    const res = await request(app).post("/api/products").send({
      name: "No auth",
      price: 10,
      image: "https://example.com/no-auth.jpg",
    });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      status: 401,
      message: "You are not authenticated!",
      stack: expect.any(String),
    });
  });

  it("returns the global error envelope for an invalid token", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", "Bearer not-a-valid-token")
      .send({
        name: "Invalid token",
        price: 10,
        image: "https://example.com/invalid.jpg",
      });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      status: 403,
      message: "Token is not valid!",
      stack: expect.any(String),
    });
  });

  it("returns the global error envelope for an unknown login user", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "unknown-user", password: "secret123" });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      status: 404,
      message: "User not found!",
      stack: expect.any(String),
    });
  });

  it("pins the current non-JSON unknown-route 404 (debt-013)", async () => {
    const res = await request(app).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/text\/html/i);
    expect(res.text).toContain("Cannot GET /api/does-not-exist");
  });
});
