const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem('token');

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

// Runs an action and shows any error it throws in the alert box.
const guard = (action) => async (event) => {
  event?.preventDefault();
  $('message').textContent = '';
  try {
    await action(event);
  } catch (e) {
    $('message').textContent = e.message;
  }
};

async function showBookings() {
  const items = await call('GET', '/api/bookings');
  $('empty').hidden = items.length > 0;
  $('list').replaceChildren(
    ...items.map((b) => {
      const li = document.createElement('li');
      const text = document.createElement('span');
      text.textContent = `${b.roomName}, ${b.date}, ${b.start}–${b.end}, ${b.attendees} people`;
      const cancel = document.createElement('button');
      cancel.textContent = 'Cancel';
      cancel.onclick = guard(async () => {
        await call('DELETE', `/api/bookings/${b.id}`);
        await showBookings();
      });
      li.append(text, cancel);
      return li;
    }),
  );
}

async function render() {
  $('login').hidden = !!token;
  $('home').hidden = $('signout').hidden = !token;
  if (!token) return;
  const rooms = await call('GET', '/api/rooms');
  $('book').roomId.replaceChildren(...rooms.map((r) => new Option(`${r.name} (up to ${r.capacity})`, r.id)));
  await showBookings();
}

function signOut() {
  token = null;
  sessionStorage.removeItem('token');
  return render();
}

$('login').onsubmit = guard(async (e) => {
  const form = e.target;
  const data = await call('POST', '/api/login', Object.fromEntries(new FormData(form)));
  token = data.token;
  sessionStorage.setItem('token', token);
  form.reset();
  await render();
});
$('book').onsubmit = guard(async (e) => {
  const data = Object.fromEntries(new FormData(e.target));
  await call('POST', '/api/bookings', { ...data, attendees: Number(data.attendees) });
  await showBookings();
});
$('signout').onclick = guard(signOut);
render().catch(signOut); // an expired token sends the user back to sign in
