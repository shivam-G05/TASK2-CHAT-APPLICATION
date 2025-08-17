// client/src/pages/Chat.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api';

export default function Chat({ user }) {
  const [room, setRoom] = useState('global');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(null);
  const [online, setOnline] = useState([]);

  const socket = useMemo(() => {
    const token = localStorage.getItem('token');
    const s = io(import.meta.env.VITE_SOCKET_URL, { auth: { token } });
    return s;
  }, []);

  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  useEffect(() => {
    socket.emit('room:join', room);

    const onJoined = async () => {
      const { data } = await api.get(`/api/messages/${room}`);
      setMessages(data);
    };
    const onNew = (msg) => setMessages(m => [...m, msg]);
    const onTyping = ({ username, isTyping }) => setTyping(isTyping ? username : null);
    const onOnline = (list) => setOnline(list);

    socket.on('room:joined', onJoined);
    socket.on('message:new', onNew);
    socket.on('typing', onTyping);
    socket.on('users:online', onOnline);

    return () => {
      socket.off('room:joined', onJoined);
      socket.off('message:new', onNew);
      socket.off('typing', onTyping);
      socket.off('users:online', onOnline);
    };
  }, [room, socket]);

  useEffect(() => {
    if (!text) { socket.emit('typing', { room, isTyping: false }); return; }
    socket.emit('typing', { room, isTyping: true });
    const t = setTimeout(() => socket.emit('typing', { room, isTyping: false }), 1200);
    return () => clearTimeout(t);
  }, [text, room, socket]);

  function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    socket.emit('message:send', { room, content: text });
    setText('');
  }

  useEffect(() => () => socket.disconnect(), [socket]);

  return (
    <div className="h-screen grid grid-rows-[auto,1fr]">
      <header className="p-3 border-b flex items-center justify-between">
        <div className="font-semibold">Logged in as {user.username}</div>
        <div className="flex gap-2 items-center">
          <input className="border rounded p-1" value={room} onChange={e=>setRoom(e.target.value)} />
          <span className="text-sm text-gray-500">Online: {online.length}</span>
        </div>
      </header>

      <main className="grid grid-cols-1">
        <div className="flex flex-col h-[calc(100vh-64px)]">
          <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-gray-50">
            {messages.map(m => (
              <div key={m._id} className={`max-w-[70%] p-2 rounded ${m.senderName===user.username?'bg-black text-white ml-auto':'bg-white border'}`}>
                <div className="text-xs opacity-70">{m.senderName}</div>
                <div>{m.content}</div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="p-2 border-t">
            {typing && <div className="text-xs text-gray-500 mb-1">{typing} is typing…</div>}
            <form onSubmit={send} className="flex gap-2">
              <input className="flex-1 border rounded p-2" placeholder={`Message #${room}`}
                     value={text} onChange={e=>setText(e.target.value)} />
              <button className="px-4 rounded bg-black text-white">Send</button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
