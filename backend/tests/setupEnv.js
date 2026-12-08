process.env.JWT_SECRET = 'x'.repeat(48)
process.env.CORS_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'
process.env.SEED_ADMIN_EMAIL = 'admin@test.local'
process.env.SEED_ADMIN_PASSWORD = 'password-de-prueba'
// Los tests trabajan en memoria aunque backend/.env tenga DATABASE_URL.
// Los de la base usan TEST_DATABASE_URL (ver tests/db.test.js).
process.env.DATABASE_URL = ''
