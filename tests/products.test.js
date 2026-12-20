import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { makeToken } from "./helpers/auth.js";

const validProduct = {
  name: "Characterization product",
  price: 100,
  image: "https://example.com/product.jpg",
};

describe("Products API characterization", () => {
  it("GET /api/products returns an empty array", async () => {
    const res = await request(app).get("/api/products");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("POST /api/products creates a product with a valid token", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send(validProduct);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ...validProduct, __v: 0 });
    expect(res.body._id).toEqual(expect.any(String));
    expect(res.body.createdAt).toEqual(expect.any(String));
    expect(res.body.updatedAt).toEqual(expect.any(String));
  });

  it.each(["name", "price", "image"])(
    "POST /api/products rejects a product missing %s",
    async (field) => {
      const body = { ...validProduct };
      delete body[field];

      const res = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${makeToken()}`)
        .send(body);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Please provide all fields" });
    },
  );

  it("POST /api/products rejects price 0 (current characterization of debt-010)", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ ...validProduct, price: 0 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: "Please provide all fields" });
  });

  it("POST /api/products requires authentication", async () => {
    const res = await request(app).post("/api/products").send(validProduct);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      status: 401,
      message: "You are not authenticated!",
      stack: expect.any(String),
    });
  });
});
