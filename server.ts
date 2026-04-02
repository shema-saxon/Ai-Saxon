import express, { Request, Response } from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

// __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize SQLite database
const db = new Database("saxon.db");

// Create tables if they don't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT,
    name TEXT
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    role TEXT,
    content TEXT,
    mediaUrl TEXT,
    mediaType TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Ensure columns exist (for existing databases)
try {
  db.exec("ALTER TABLE messages ADD COLUMN mediaUrl TEXT");
  db.exec("ALTER TABLE messages ADD COLUMN mediaType TEXT");
} catch (e) {
  // Columns already exist
}

// Seed default admin user
const adminExists = db.prepare("SELECT 1 FROM users WHERE email = ?").get("admin@saxon.ai");
if (!adminExists) {
  db.prepare(
    "INSERT INTO users (email, password, name) VALUES (?, ?, ?)"
  ).run("admin@saxon.ai", "admin123", "Saxon Admin");
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  /** -------------------------------
   * AUTH ROUTES
   * ------------------------------- */
  app.post("/api/auth/signup", (req: Request, res: Response) => {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: "All fields are required" });
    }
    try {
      const stmt = db.prepare(
        "INSERT INTO users (email, password, name) VALUES (?, ?, ?)"
      );
      const info = stmt.run(email, password, name);
      res.json({ id: info.lastInsertRowid, email, name });
    } catch (err: any) {
      res.status(400).json({ error: "Email already exists" });
    }
  });

  app.post("/api/auth/login", (req: Request, res: Response) => {
    const { email, password } = req.body;
    const user = db
      .prepare("SELECT * FROM users WHERE email = ? AND password = ?")
      .get(email, password);
    if (user) {
      res.json({ id: user.id, email: user.email, name: user.name });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  /** -------------------------------
   * MESSAGE ROUTES
   * ------------------------------- */
  app.get("/api/messages/:userId", (req: Request, res: Response) => {
    const { userId } = req.params;
    const messages = db
      .prepare("SELECT * FROM messages WHERE user_id = ? ORDER BY timestamp ASC")
      .all(userId);
    res.json(messages);
  });

  app.post("/api/chat/save", (req: Request, res: Response) => {
    const { userId, role, content, mediaUrl, mediaType } = req.body;
    if (!userId || !role || (!content && !mediaUrl)) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    try {
      const stmt = db.prepare(
        "INSERT INTO messages (user_id, role, content, mediaUrl, mediaType) VALUES (?, ?, ?, ?, ?)"
      );
      const info = stmt.run(userId, role, content, mediaUrl || null, mediaType || null);
      res.json({ id: info.lastInsertRowid, role, content, mediaUrl, mediaType });
    } catch (err) {
      console.error("Save error:", err);
      res.status(500).json({ error: "Failed to save message" });
    }
  });

  /** -------------------------------
   * VITE DEV / PROD SETUP
   * ------------------------------- */
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Saxon running on http://localhost:${PORT}`);
  });
}

startServer();