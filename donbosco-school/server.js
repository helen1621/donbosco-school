import 'dotenv/config';
import express from 'express';
import pg from 'pg';

const { DATABASE_URL, ADMIN_PASSWORD, PORT = 3001 } = process.env;
if (!DATABASE_URL || !ADMIN_PASSWORD) throw new Error('Set DATABASE_URL and ADMIN_PASSWORD');

const PASS_MARK = 50; // change to your school's pass mark
const LAST_GRADE = 8; // final elementary grade
const db = new pg.Pool({ connectionString: DATABASE_URL });

await db.query(`CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  age INT NOT NULL,
  sex TEXT NOT NULL,
  last_grade INT NOT NULL,       -- 0 means kindergarten
  current_grade INT NOT NULL,
  last_average NUMERIC(5,2) NOT NULL,
  school_year INT NOT NULL
)`);
await db.query('CREATE UNIQUE INDEX IF NOT EXISTS students_name ON students (LOWER(full_name))');

const app = express();
app.use(express.json());
app.use(express.static('public'));

// Only school staff can see or change student records
app.use('/api', (req, res, next) =>
  req.get('x-admin-password') === ADMIN_PASSWORD ? next() : res.status(401).json({ error: 'Wrong staff password.' }));

const route = (fn) => (req, res, next) => fn(req, res).catch(next);
const fail = (res, error, code = 400) => res.status(code).json({ error });
const validAverage = (n) => Number.isFinite(n) && n >= 0 && n <= 100;

app.get('/api/students', route(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM students ORDER BY current_grade, full_name');
  res.json(rows);
}));

app.post('/api/students', route(async (req, res) => {
  const b = req.body || {};
  const name = String(b.full_name || '').trim().replace(/\s+/g, ' ');
  const [age, last, current, average] = [b.age, b.last_grade, b.current_grade, b.last_average]
    .map((v) => (v === '' || v == null ? NaN : Number(v)));
  if (name.length < 3) return fail(res, 'Enter the full name.');
  if (!Number.isInteger(age) || age < 4 || age > 20) return fail(res, 'Age must be from 4 to 20.');
  if (!['Female', 'Male'].includes(b.sex)) return fail(res, 'Choose the sex.');
  if (!Number.isInteger(last) || last < 0 || last > LAST_GRADE) return fail(res, 'Choose last year’s class.');
  if (!Number.isInteger(current) || current < 1 || current > LAST_GRADE) return fail(res, 'Choose this year’s class.');
  if (!validAverage(average)) return fail(res, 'Average must be from 0 to 100.');
  const expected = average >= PASS_MARK ? last + 1 : last;
  if (current !== expected && last > 0)
    return fail(res, expected > LAST_GRADE ? 'This student has completed elementary school.'
      : `With an average of ${average}, this year’s class should be Grade ${expected}.`);
  if (last === 0 && current !== 1) return fail(res, 'After kindergarten comes Grade 1.');

  const year = Number(new Intl.DateTimeFormat('en-US-u-ca-ethiopic', { year: 'numeric' })
    .formatToParts(new Date()).find((p) => p.type === 'year').value);
  try {
    await db.query(`INSERT INTO students (full_name, age, sex, last_grade, current_grade, last_average, school_year)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`, [name, age, b.sex, last, current, average, year]);
  } catch (e) {
    if (e.code === '23505') return fail(res, 'This student is already registered.', 409);
    throw e;
  }
  res.status(201).json({ ok: true });
}));

// New school year: pass moves up one grade, otherwise the student repeats
app.post('/api/students/:id/new-year', route(async (req, res) => {
  const average = req.body?.average;
  const id = Number(req.params.id);
  if (typeof average !== 'number' || !validAverage(average)) return fail(res, 'Average must be from 0 to 100.');
  if (!Number.isInteger(id)) return fail(res, 'Student not found.', 404);
  const { rowCount } = await db.query(`UPDATE students SET
      last_grade = current_grade,
      current_grade = current_grade + CASE WHEN $2::numeric >= $3 THEN 1 ELSE 0 END,
      last_average = $2::numeric, age = age + 1, school_year = school_year + 1
    WHERE id = $1 AND NOT (current_grade = $4 AND $2::numeric >= $3)`, [id, average, PASS_MARK, LAST_GRADE]);
  if (!rowCount) return fail(res, `Passing Grade ${LAST_GRADE} completes elementary school, so there is no next class.`);
  res.json({ ok: true });
}));

app.use((err, req, res, next) => { console.error(err); fail(res, 'Something went wrong. Try again.', 500); });
app.listen(PORT, () => console.log(`Open http://localhost:${PORT}`));
