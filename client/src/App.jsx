// client/src/App.jsx
import { useEffect, useState } from 'react';
import Auth from './pages/Auth';
import Chat from './pages/Chat';
import { setAuthToken } from './api';
import './index.css';

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const t = localStorage.getItem('token');
    if (t) setAuthToken(t);
  }, []);

  if (!user) return <Auth onAuthed={setUser} />;
  return <Chat user={user} />;
}
