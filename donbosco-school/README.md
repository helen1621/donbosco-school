# Don Bosco student registration
Front end: HTML, CSS, JavaScript. Back end: Node.js + Express. Database: PostgreSQL (Neon).

## Run
1. Create a free project at neon.com and copy its connection string.
2. Copy `.env.example` to `.env`, replace the placeholders with your Neon connection string and a separate staff password, and save it. The `env(1)` file is not loaded by Node.js.
3. `npm install` then `npm run dev`, and open http://localhost:3000

## Deploy (Render)
1. Push this folder to a new GitHub repository (`.env` stays private).
2. render.com: New > Web Service > choose the repository.
3. Build command `npm install`, start command `npm start`, plan Free.
4. Add environment variables DATABASE_URL and ADMIN_PASSWORD, then deploy.
