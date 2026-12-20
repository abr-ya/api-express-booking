import { describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../app.js";
import { createUser, uniqueUser } from "./helpers/user.js";

describe("Auth API characterization", () => {
  it("POST /api/auth/register returns 201 details, token and access_token cookie", async () => {
    const body = uniqueUser();
    const res = await request(app).post("/api/auth/register").send(body);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      details: {
        id: expect.any(String),
        email: body.email,
        username: body.username,
      },
      isAdmin: false,
      token: expect.any(String),
    });

    const cookie = res.headers["set-cookie"]?.find((value) =>
      value.startsWith("access_token="),
    );
    expect(cookie).toEqual(expect.any(String));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).not.toMatch(/Secure/i);

    const decoded = jwt.verify(res.body.token, process.env.SECRET);
    expect(decoded).toMatchObject({ id: res.body.details.id, isAdmin: false });
    expect(decoded).not.toHaveProperty("exp");
  });

  it("POST /api/auth/login returns 200 details, token and access_token cookie", async () => {
    const { user, password } = await createUser();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: user.username, password });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      details: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
      },
      isAdmin: false,
      token: expect.any(String),
    });

    const cookie = res.headers["set-cookie"]?.find((value) =>
      value.startsWith("access_token="),
    );
    expect(cookie).toEqual(expect.any(String));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).not.toMatch(/Secure/i);

    const decoded = jwt.verify(res.body.token, process.env.SECRET);
    expect(decoded).toMatchObject({ id: user._id.toString(), isAdmin: false });
    expect(decoded).not.toHaveProperty("exp");
  });

  it("POST /api/auth/login returns 404 for an unknown username", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "missing-user", password: "secret123" });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      status: 404,
      message: "User not found!",
      stack: expect.any(String),
    });
  });

  it("POST /api/auth/login returns 400 for a wrong password", async () => {
    const { user } = await createUser();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: user.username, password: "wrong-password" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      message: "Wrong password or username!",
      stack: expect.any(String),
    });
  });
});
