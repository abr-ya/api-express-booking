import dotenv from "dotenv";
import mongoose from "mongoose";

import app from "./app.js";

dotenv.config();

const mongo_url = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@cluster0.4ajdzvq.mongodb.net/`;

const connect = async () => {
  try {
    await mongoose.connect(mongo_url);
    console.log("Connected to mongoDB.");
  } catch (error) {
    throw error;
  }
};

mongoose.connection.on("disconnected", () => {
  console.log("mongoDB disconnected!");
});

app.listen(8800, () => {
  connect();
  console.log("Start Express on 8800 port!");
});
