import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import { authRoute, usersRoute, hotelsRoute, roomsRoute, productsRoute } from "./routes/index.js";

const app = express();

// middlewares
app.use(cors());
app.use(cookieParser());
app.use(express.json());

app.use("/api/auth", authRoute);
app.use("/api/users", usersRoute);
app.use("/api/hotels", hotelsRoute);
app.use("/api/rooms", roomsRoute);
app.use("/api/products", productsRoute);

app.use((err, _req, res, _next) => {
  const errorStatus = err.status || 500;
  const errorMessage = err.message || "Something went wrong!";

  return res.status(errorStatus).json({
    success: false,
    status: errorStatus,
    message: errorMessage,
    stack: err.stack,
  });
});

export default app;
