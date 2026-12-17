//this file is the entry point of the application means Starts the server (from your earlier setup)
import dotenv from "dotenv";
import app from "./app.js";
import connectDB from "./db/index.js";

dotenv.config({
    path: "./.env",
});

const port = process.env.PORT || 3000;

connectDB()
  .then(() => {
     app.listen(port, () => {
     console.log(`Example app listening on port http://localhost:${port}`)
    });
  })
  .catch((error) => {
    console.error("Error connecting to MongoDB:", error);
    process.exit(1);
  });

