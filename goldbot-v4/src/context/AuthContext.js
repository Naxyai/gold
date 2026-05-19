import React,{createContext,useContext,useState,useEffect,useCallback} from 'react';

const Ctx = createContext(null);
const STORAGE_KEY = 'gsp_user';

export function AuthProvider({children}){
  const [user,setUser] = useState(()=>{
    try{ const s=localStorage.getItem(STORAGE_KEY); return s?JSON.parse(s):null; }catch{return null;}
  });
  const [error,setError] = useState('');

  const login = useCallback((email,password)=>{
    setError('');
    // Load users from storage
    const users = JSON.parse(localStorage.getItem('gsp_users')||'[]');
    const u = users.find(x=>x.email===email);
    if(!u){ setError('No account found with that email'); return false; }
    if(u.password!==btoa(password)){ setError('Incorrect password'); return false; }
    const session = {id:u.id,email:u.email,name:u.name,settings:u.settings||{}};
    localStorage.setItem(STORAGE_KEY,JSON.stringify(session));
    setUser(session);
    return true;
  },[]);

  const register = useCallback((email,password,name)=>{
    setError('');
    if(!email||!password||password.length<6){ setError('Password must be at least 6 characters'); return false; }
    const users = JSON.parse(localStorage.getItem('gsp_users')||'[]');
    if(users.find(x=>x.email===email)){ setError('Email already registered'); return false; }
    const u = {id:Date.now().toString(),email,password:btoa(password),name:name||email.split('@')[0],settings:{},createdAt:new Date().toISOString()};
    users.push(u);
    localStorage.setItem('gsp_users',JSON.stringify(users));
    const session={id:u.id,email:u.email,name:u.name,settings:{}};
    localStorage.setItem(STORAGE_KEY,JSON.stringify(session));
    setUser(session);
    return true;
  },[]);

  const logout = useCallback(()=>{ localStorage.removeItem(STORAGE_KEY); setUser(null); },[]);

  const updateSettings = useCallback((settings)=>{
    setUser(prev=>{
      if(!prev)return prev;
      const updated={...prev,settings:{...prev.settings,...settings}};
      localStorage.setItem(STORAGE_KEY,JSON.stringify(updated));
      // Also update in users list
      const users=JSON.parse(localStorage.getItem('gsp_users')||'[]');
      const idx=users.findIndex(u=>u.id===prev.id);
      if(idx>=0){users[idx].settings={...users[idx].settings,...settings};localStorage.setItem('gsp_users',JSON.stringify(users));}
      return updated;
    });
  },[]);

  return <Ctx.Provider value={{user,error,setError,login,register,logout,updateSettings}}>{children}</Ctx.Provider>;
}

export const useAuth = ()=>useContext(Ctx);
