import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useNavigate } from 'react-router-dom'; // TAMBAHKAN INI

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false); // FIXED: Tambahkan state isRegister
  const navigate = useNavigate(); // INISIALISASI NAVIGATE

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    if (isRegister) {
      // 1. Sign Up User Baru
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return alert(error.message);
      
      if (data.user) {
        // 2. Masukkan ke tabel fontadmin (Sesuai SQL yang kamu run)
        const { error: adminError } = await supabase
          .from('fontadmin')
          .insert([{ id: data.user.id, email: email }]);
        
        if (adminError) alert("User created but fontadmin table insertion failed.");
        else alert("Admin registered! Please log in.");
        setIsRegister(false);
      }
    } else {
      // Login Biasa
      const { error, data } = await supabase.auth.signInWithPassword({ email, password });
      if (error) alert(error.message);
      else if (data.session) navigate('/backstage');
    }
    setLoading(false);
  };

  return (
    <div className="max-w-md mx-auto my-20 p-8 border border-[var(--rule)] bg-[var(--surface)]">
      <h2 className="text-3xl font-normal uppercase mb-6 border-b border-[var(--rule)] pb-2 tracking-tight">
        {isRegister ? 'Register Admin' : 'Admin Access'}
      </h2>
      <form onSubmit={handleAuth} className="space-y-4 text-sm"> {/* FIXED: Gunakan handleAuth */}
        <div>
          <label className="block mb-1 font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">Email Address</label>
          <input 
            type="email" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            className="w-full border border-[var(--rule)] p-3 outline-none font-bold focus:border-[var(--accent)] transition-colors uppercase text-xs" 
            placeholder="ADMIN@SUBQI.STUDIO"
            required 
          />
        </div>
        <div>
          <label className="block mb-1 font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">Password</label>
          <input 
            type="password" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            className="w-full border border-[var(--rule)] p-3 outline-none font-bold focus:border-[var(--accent)] transition-colors text-xs" 
            required 
          />
        </div>
        <button 
          disabled={loading} 
          className="w-full bg-[var(--ink)] text-[var(--canvas)] p-4 font-bold uppercase hover:bg-[var(--accent)] transition-all"
        >
          {loading ? 'Processing...' : isRegister ? 'Create Admin Account' : 'Enter Dashboard'}
        </button>
      </form>

      {/* FIXED: Tambahkan tombol toggle untuk mendaftarkan admin baru */}
      
    </div>
  );
};

export default Login;
