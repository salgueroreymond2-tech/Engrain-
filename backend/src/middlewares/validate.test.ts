import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { errorHandler } from "./error-handler";
import { validate } from "./validate";

const app = express();
app.use(express.json());
app.post("/validated", validate(z.object({ title: z.string().trim().min(3) }).strict()), (req, res) => res.json({ data: req.body }));
app.use(errorHandler);

describe("request validation middleware", () => {
  it("rejects invalid inputs with the standard 422 envelope before the handler", async () => {
    const response = await request(app).post("/validated").send({ title: "x", unexpected: true }).expect(422);
    expect(response.body).toMatchObject({ success: false, error: { code: "VALIDATION_ERROR" } });
    expect(response.body.error.details).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: expect.any(String), message: expect.any(String) })
    ]));
  });

  it("passes normalized schema output to the route handler", async () => {
    const response = await request(app).post("/validated").send({ title: "  valid title  " }).expect(200);
    expect(response.body.data).toEqual({ title: "valid title" });
  });
});
