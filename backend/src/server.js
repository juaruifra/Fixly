import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = process.env.PORT || 3000;

// Por defecto, el backend solo acepta conexiones locales.
const HOST = process.env.HOST || "127.0.0.1";

connectDB()
  .then(() =>
    app.listen(PORT, HOST, () => {
      console.log(`Fixly API running on http://${HOST}:${PORT}`);
      console.log(`Swagger available at http://${HOST}:${PORT}/api/docs`);
    }),
  )
  .catch((err) => {
    console.error("Database connection failed:", err);
    process.exit(1);
  });
