// client/src/pages/Auth.jsx
import { useState } from 'react';
import { api, setAuthToken } from '../api';

export default function Auth({ onAuthed }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (!username || !password) { setErr('All fields required'); return; }
    try {
      const url = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const { data } = await api.post(url, { username, password });
      localStorage.setItem('token', data.token);
      setAuthToken(data.token);
      onAuthed(data.user);
    } catch (e) {
      setErr(e?.response?.data?.error || 'Request failed');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <form onSubmit={submit} className="bg-white p-6 rounded-2xl shadow w-full max-w-sm space-y-3">
        <h1 className="text-2xl font-bold text-center">Chat {mode === 'login' ? 'Login' : 'Register'}</h1>
        {err && <div className="text-red-600 text-sm">{err}</div>}
        <input className="w-full border p-2 rounded" placeholder="Username"
          value={username} onChange={e=>setUsername(e.target.value)} />
        <input className="w-full border p-2 rounded" type="password" placeholder="Password"
          value={password} onChange={e=>setPassword(e.target.value)} />
        <button className="w-full p-2 rounded bg-black text-white">
          {mode==='login'?'Login':'Create account'}
        </button>
        <p className="text-sm text-center">
          {mode==='login'?'No account?':'Have an account?'}{' '}
          <button type="button" className="underline" onClick={()=>setMode(mode==='login'?'register':'login')}>
            {mode==='login'?'Register':'Login'}
          </button>
        </p>
      </form>
    </div>
  );
}
