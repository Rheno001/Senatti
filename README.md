# Senatti — Architecture & Workspace

The project is structured into a clean, decoupled architecture separating the customer-facing frontend from the backend services.

```text
senatti/
├── senatti-frontend/       # Customer-facing React.js & Tailwind CSS application
│   ├── public/             # Static assets & font files
│   ├── src/                # Components, pages, layouts, hooks & styles
│   ├── package.json        # Frontend scripts and dependencies
│   └── vite.config.js      # Vite build configuration
│
└── senatti-backend/        # Node.js & Express.js REST API
    ├── src/                # Backend routes, middleware & controllers
    ├── database/           # Drizzle schema, connections & migrations
    ├── .env                # Local environment variables (ignored by Git)
    ├── .env.example        # Environment variable template
    ├── .gitignore          # Backend ignore rules
    └── package.json        # Backend scripts and dependencies
```

---

## 1. Frontend (`senatti-frontend`)

Built with React 19, Tailwind CSS v4, and React Router v7.

### Running the Frontend
```bash
cd senatti-frontend
npm install       # (if needed)
npm run dev       # Starts Vite dev server (default: http://localhost:5173)
npm run build     # Builds production bundle to dist/
npm run preview   # Previews production build locally
```

---

## 2. Backend (`senatti-backend`)

Built with Node.js, Express.js, Helmet, CORS, Drizzle ORM, PostgreSQL driver (`pg`), Resend, and Zod.

### Running the Backend
```bash
cd senatti-backend
npm install       # (if needed)
npm run dev       # Starts dev server with nodemon (default: http://localhost:5000)
npm start         # Starts production server
```

### Environment Variables
Configure your local secrets in `senatti-backend/.env`:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL=
RESEND_API_KEY=
RESEND_FROM_EMAIL=
FRONTEND_URL=http://localhost:5173
```
*(Never commit `.env` to Git. Use `.env.example` as a template).*
