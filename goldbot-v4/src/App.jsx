import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';

function AppInner() {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:'100vh',background:'var(--bg0)'}}>
      <div style={{textAlign:'center'}}>
        <div style={{width:36,height:36,border:'2px solid var(--b1)',borderTopColor:'var(--gold)',borderRadius:'50%',animation:'spin .7s linear infinite',margin:'0 auto 16px'}}/>
        <div style={{color:'var(--t2)',fontSize:12,fontFamily:'var(--fm)'}}>Loading Gold Scalper Pro…</div>
      </div>
    </div>
  );
  return user ? <Dashboard /> : <AuthPage />;
}

export default function App() {
  return <AuthProvider><AppInner /></AuthProvider>;
}
