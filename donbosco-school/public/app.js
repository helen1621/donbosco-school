const $ = (id) => document.getElementById(id);
const form = $('form');
const grade = (n) => (n === 0 ? 'KG' : `Grade ${n}`);
let students = [];

form.last_grade.add(new Option('Choose', ''));
form.current_grade.add(new Option('Choose', ''));
for (let n = 0; n <= 8; n++) {
  form.last_grade.add(new Option(grade(n), n));
  if (n) form.current_grade.add(new Option(grade(n), n));
}

async function api(path, body) {
  let password = sessionStorage.getItem('staff');
  if (!password) password = prompt('Staff password') || '';
  const res = await fetch('/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (res.status === 401) sessionStorage.removeItem('staff');
  else sessionStorage.setItem('staff', password);
  if (!res.ok) throw new Error(data.error);
  return data;
}

function say(text, bad) {
  $('message').textContent = text;
  $('message').className = bad ? 'bad' : 'good';
}

function draw() {
  const q = $('search').value.toLowerCase();
  $('rows').replaceChildren(...students.filter((s) => s.full_name.toLowerCase().includes(q)).map((s) => {
    const tr = document.createElement('tr');
    const result = s.current_grade > s.last_grade ? 'Promoted' : 'Repeating';
    for (const value of [s.full_name, s.age, s.sex, grade(s.last_grade), Number(s.last_average), grade(s.current_grade), result, s.school_year])
      tr.insertCell().textContent = value;
    const button = document.createElement('button');
    button.textContent = 'New year';
    button.onclick = async () => {
      const text = prompt(`${s.full_name}: average for ${grade(s.current_grade)} (${s.school_year})`);
      if (!text?.trim()) return;
      try {
        await api(`/students/${s.id}/new-year`, { average: Number(text) });
        say(`${s.full_name} moved to the new school year.`);
        await load();
      } catch (e) { say(e.message, true); }
    };
    tr.insertCell().append(button);
    return tr;
  }));
}

async function load() {
  try { students = await api('/students'); draw(); } catch (e) { say(e.message, true); }
}

form.onsubmit = async (event) => {
  event.preventDefault();
  try {
    await api('/students', Object.fromEntries(new FormData(form)));
    say('Student registered.');
    form.reset();
    await load();
  } catch (e) { say(e.message, true); }
};
$('search').oninput = draw;
load();
