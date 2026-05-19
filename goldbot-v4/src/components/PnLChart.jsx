import React from'react';
import{AreaChart,Area,XAxis,YAxis,Tooltip,ResponsiveContainer,ReferenceLine}from'recharts';

const Tip=({active,payload})=>{
  if(!active||!payload?.length)return null;
  const v=payload[0]?.value;
  return<div style={{background:'#0c1220',border:'1px solid rgba(255,255,255,.1)',borderRadius:6,padding:'5px 10px',fontSize:11,fontFamily:'var(--fm)'}}>
    <span style={{color:v>=0?'#18d87a':'#ff3f63'}}>{v>=0?'+':''}${v?.toFixed(2)}</span>
  </div>;
};

export default function PnLChart({pnlHistory}){
  const last=pnlHistory.at(-1)?.v||0;
  const col=last>=0?'#18d87a':'#ff3f63';
  return(
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={pnlHistory} margin={{top:4,right:4,left:0,bottom:0}}>
        <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor={col} stopOpacity={.18}/>
          <stop offset="95%" stopColor={col} stopOpacity={0}/>
        </linearGradient></defs>
        <XAxis dataKey="t" hide/>
        <YAxis hide/>
        <Tooltip content={<Tip/>}/>
        <ReferenceLine y={0} stroke="rgba(255,255,255,.08)" strokeWidth={1}/>
        <Area type="monotone" dataKey="v" stroke={col} strokeWidth={1.5} fill="url(#pg)" dot={false} animationDuration={0}/>
      </AreaChart>
    </ResponsiveContainer>
  );
}
