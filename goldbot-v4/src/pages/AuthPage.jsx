import React,{useState}from'react';
import{useAuth}from'../context/AuthContext';
import s from'./AuthPage.module.css';

export default function AuthPage(){
  const{login,register,error,setError}=useAuth();
  const[mode,setMode]=useState('login');
  const[form,setForm]=useState({email:'',password:'',name:'',confirm:''});
  const[loading,setLoading]=useState(false);
  const[localErr,setLocalErr]=useState('');

  const handle=async(e)=>{
    e.preventDefault();setLocalErr('');setError('');
    if(mode==='register'){
      if(form.password!==form.confirm){setLocalErr('Passwords do not match');return;}
      if(form.password.length<6){setLocalErr('Password must be at least 6 characters');return;}
    }
    setLoading(true);
    const ok=mode==='login'?await login(form.email,form.password):await register(form.email,form.password,form.name);
    setLoading(false);
    if(!ok&&!error)setLocalErr('Something went wrong');
  };

  const displayErr=localErr||error;

  return(
    <div className={s.root}>
      <div className={s.bg}>
        <div className={s.orb1}/><div className={s.orb2}/><div className={s.orb3}/>
      </div>
      <div className={s.card}>
        <div className={s.logo}>
          <svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="17" fill="none" stroke="#f5c842" strokeWidth="1.5"/><text x="18" y="24" textAnchor="middle" fill="#f5c842" fontSize="16" fontWeight="700">Au</text></svg>
          <div><div className={s.logoTitle}>Gold Scalper Pro</div><div className={s.logoSub}>Professional XAU/USD Trading Bot</div></div>
        </div>

        <div className={s.tabs}>
          <button className={`${s.tab} ${mode==='login'?s.active:''}`} onClick={()=>{setMode('login');setLocalErr('');setError('');}}>Sign In</button>
          <button className={`${s.tab} ${mode==='register'?s.active:''}`} onClick={()=>{setMode('register');setLocalErr('');setError('');}}>Create Account</button>
        </div>

        <form onSubmit={handle} className={s.form}>
          {mode==='register'&&(
            <div className={s.field}>
              <label>Full Name</label>
              <input placeholder="Your name" value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))}/>
            </div>
          )}
          <div className={s.field}>
            <label>Email</label>
            <input type="email" placeholder="you@example.com" required value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))}/>
          </div>
          <div className={s.field}>
            <label>Password</label>
            <input type="password" placeholder={mode==='register'?'Min 6 characters':'Your password'} required value={form.password} onChange={e=>setForm(p=>({...p,password:e.target.value}))}/>
          </div>
          {mode==='register'&&(
            <div className={s.field}>
              <label>Confirm Password</label>
              <input type="password" placeholder="Repeat password" required value={form.confirm} onChange={e=>setForm(p=>({...p,confirm:e.target.value}))}/>
            </div>
          )}
          {displayErr&&<div className={s.error}>{displayErr}</div>}
          <button type="submit" className={s.btn} disabled={loading}>
            {loading?<span className={s.spinner}/>:mode==='login'?'Sign In →':'Create Account →'}
          </button>
        </form>

        <div className={s.hint}>
          {mode==='login'?'New here? ':'Already have an account? '}
          <button className={s.link} onClick={()=>{setMode(m=>m==='login'?'register':'login');setLocalErr('');setError('');}}>
            {mode==='login'?'Create free account':'Sign in'}
          </button>
        </div>

        <div className={s.disclaimer}>
          ⚠ Trading involves significant risk. Demo mode available without real money.
        </div>
      </div>
    </div>
  );
}
