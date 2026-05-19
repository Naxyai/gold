// ═══════════════════════════════════════════════════════
//  INDICATORS ENGINE v3  —  Gold Scalper Pro
// ═══════════════════════════════════════════════════════

export const ema=(p,prev,n)=>{const k=2/(n+1);return p*k+prev*(1-k);};
export const sma=(arr,n)=>{const sl=arr.slice(-n);return sl.reduce((a,b)=>a+b,0)/sl.length;};

export function rsi(prices,n=14){
  if(prices.length<n+1)return 50;
  let g=0,l=0;
  for(let i=prices.length-n;i<prices.length;i++){const d=prices[i]-prices[i-1];if(d>0)g+=d;else l-=d;}
  const rs=(g/n)/((l/n)||1e-9);return 100-100/(1+rs);
}

export function macdCalc(e12,e26,prevSig){
  const line=e12-e26,signal=ema(line,prevSig,9);
  return{line,signal,hist:line-signal};
}

export function bollinger(prices,n=20,mult=2){
  if(prices.length<n)return{upper:0,mid:0,lower:0,pct:50,bw:0,std:0};
  const sl=prices.slice(-n),mid=sl.reduce((a,b)=>a+b,0)/n;
  const std=Math.sqrt(sl.reduce((a,b)=>a+(b-mid)**2,0)/n);
  const upper=mid+mult*std,lower=mid-mult*std,cur=prices.at(-1);
  return{upper,mid,lower,pct:std<1e-9?50:Math.max(0,Math.min(100,(cur-lower)/(upper-lower)*100)),bw:(upper-lower)/mid*100,std};
}

export function atrCalc(prices,n=14){
  if(prices.length<2)return 0.5;
  const k=Math.min(n,prices.length-1);let s=0;
  for(let i=prices.length-k;i<prices.length;i++)s+=Math.abs(prices[i]-prices[i-1]);
  return s/k;
}

export function stochastic(prices,n=14){
  if(prices.length<n)return 50;
  const sl=prices.slice(-n),hi=Math.max(...sl),lo=Math.min(...sl);
  if(hi===lo)return 50;return(prices.at(-1)-lo)/(hi-lo)*100;
}

export function williamsR(prices,n=14){
  if(prices.length<n)return-50;
  const sl=prices.slice(-n),hi=Math.max(...sl),lo=Math.min(...sl);
  if(hi===lo)return-50;return(hi-prices.at(-1))/(hi-lo)*-100;
}

export function cci(prices,n=20){
  if(prices.length<n)return 0;
  const sl=prices.slice(-n),mean=sl.reduce((a,b)=>a+b,0)/n;
  const mad=sl.reduce((a,b)=>a+Math.abs(b-mean),0)/n;
  if(mad<1e-9)return 0;return(prices.at(-1)-mean)/(0.015*mad);
}

export function momentum(prices,n=10){
  if(prices.length<=n)return 0;return prices.at(-1)-prices.at(-1-n);
}

// Supertrend (ATR-based trend band)
export function supertrend(prices,n=10,mult=3){
  if(prices.length<n+2)return{trend:'neutral',band:prices.at(-1)||0,flip:false};
  const cur=prices.at(-1),prev=prices.at(-2);
  const atr=atrCalc(prices,n),mid=sma(prices,n);
  const upper=mid+mult*atr,lower=mid-mult*atr;
  if(cur>upper&&prev<=upper)return{trend:'bullish',band:lower,flip:true};
  if(cur<lower&&prev>=lower)return{trend:'bearish',band:upper,flip:true};
  if(cur>mid)return{trend:'bullish',band:lower,flip:false};
  return{trend:'bearish',band:upper,flip:false};
}

// Consecutive bar direction
export function priceTrend(prices,n=5){
  if(prices.length<n+1)return{dir:'flat',strength:0};
  let up=0,dn=0;
  for(let i=prices.length-n;i<prices.length;i++){if(prices[i]>prices[i-1])up++;else if(prices[i]<prices[i-1])dn++;}
  if(up>=n-1)return{dir:'up',strength:up/n};
  if(dn>=n-1)return{dir:'down',strength:dn/n};
  return{dir:'flat',strength:0};
}

export function candlePattern(prices){
  if(prices.length<5)return{name:'—',bias:'neutral',str:0};
  const l=prices.length,c=prices[l-1],p1=prices[l-2],p2=prices[l-3],p3=prices[l-4];
  const body=c-p1,prevB=p1-p2,atr=atrCalc(prices.slice(-10)),abs=Math.abs(body);
  if(abs<atr*0.06)return{name:'Doji',bias:'neutral',str:1};
  if(body>0&&prevB<0&&body>Math.abs(prevB)*0.72)return{name:'Bullish Engulf',bias:'bullish',str:3};
  if(body<0&&prevB>0&&abs>prevB*0.72)return{name:'Bearish Engulf',bias:'bearish',str:3};
  if(body>atr*1.9)return{name:'Bullish Marubozu',bias:'bullish',str:2};
  if(body<-atr*1.9)return{name:'Bearish Marubozu',bias:'bearish',str:2};
  if(c>p1&&p1>p2&&p2>p3)return{name:'Three Soldiers',bias:'bullish',str:3};
  if(c<p1&&p1<p2&&p2<p3)return{name:'Three Crows',bias:'bearish',str:3};
  if(body>atr*0.3)return{name:'Bullish Bar',bias:'bullish',str:1};
  if(body<-atr*0.3)return{name:'Bearish Bar',bias:'bearish',str:1};
  return{name:'Neutral',bias:'neutral',str:0};
}

export function supportResistance(prices,n=80){
  const sl=prices.slice(-n);
  if(sl.length<4)return{support:0,resistance:0};
  const sorted=[...sl].sort((a,b)=>a-b);
  return{support:sorted[Math.floor(sorted.length*0.15)],resistance:sorted[Math.floor(sorted.length*0.85)]};
}

// ═══════════════════════════════════════════════════════
//  MASTER SIGNAL ENGINE — 12-factor weighted scoring
// ═══════════════════════════════════════════════════════
export function generateSignal(state,cfg){
  const{prices,e9,e21,e12,e26,macdSig}=state;
  const{minConfidence=65,strategy='Trend Follow',tpPips=30,slPips=15}=cfg;
  const pip=0.10;
  if(prices.length<30)return{action:'WAIT',confidence:0,score:0,reason:'Collecting data…',tp:null,sl:null,indicators:{},macdSigNext:macdSig};
  const cur=prices.at(-1);

  const rsiV  =rsi(prices);
  const macdV =macdCalc(e12,e26,macdSig);
  const bbV   =bollinger(prices);
  const atrV  =atrCalc(prices);
  const stochV=stochastic(prices);
  const wrV   =williamsR(prices);
  const cciV  =cci(prices);
  const momV  =momentum(prices);
  const stV   =supertrend(prices);
  const ptV   =priceTrend(prices,6);
  const patV  =candlePattern(prices);
  const srV   =supportResistance(prices);

  let score=0;const reasons=[];

  // 1. Supertrend ±3.5 (most reliable for trend direction)
  if(stV.trend==='bullish'){score+=3.5;reasons.push('Supertrend↑');}
  else{score-=3.5;reasons.push('Supertrend↓');}

  // 2. Price direction ±2.5
  if(ptV.dir==='up'){score+=2.5*ptV.strength;reasons.push('Price rising');}
  else if(ptV.dir==='down'){score-=2.5*ptV.strength;reasons.push('Price falling');}

  // 3. EMA9/21 cross ±2.0
  const ed=e9-e21;
  if(ed>0.25){score+=2.0;reasons.push('EMA cross↑');}else if(ed>0){score+=0.8;}
  else if(ed<-0.25){score-=2.0;reasons.push('EMA cross↓');}else{score-=0.8;}

  // 4. MACD ±2.0
  if(macdV.hist>0&&macdV.line>0){score+=2.0;reasons.push('MACD bull');}
  else if(macdV.hist>0){score+=0.9;}
  else if(macdV.hist<0&&macdV.line<0){score-=2.0;reasons.push('MACD bear');}
  else{score-=0.9;}

  // 5. RSI ±1.8
  if(rsiV<28){score+=1.8;reasons.push('RSI oversold');}
  else if(rsiV<40){score+=0.9;}
  else if(rsiV>72){score-=1.8;reasons.push('RSI overbought');}
  else if(rsiV>60){score-=0.9;}

  // 6. Stochastic ±1.5
  if(stochV<18){score+=1.5;}else if(stochV<30){score+=0.6;}
  else if(stochV>82){score-=1.5;}else if(stochV>70){score-=0.6;}

  // 7. Bollinger ±1.5
  if(bbV.pct<15){score+=1.5;reasons.push('Lower BB');}else if(bbV.pct<30){score+=0.6;}
  else if(bbV.pct>85){score-=1.5;reasons.push('Upper BB');}else if(bbV.pct>70){score-=0.6;}

  // 8. CCI ±1.0
  if(cciV<-130){score+=1.0;}else if(cciV>130){score-=1.0;}

  // 9. Williams %R ±1.0
  if(wrV<-85){score+=1.0;}else if(wrV>-15){score-=1.0;}

  // 10. Momentum ±0.8
  if(momV>1.2){score+=0.8;}else if(momV<-1.2){score-=0.8;}

  // 11. Candle pattern ±str*0.6
  if(patV.bias==='bullish'){score+=patV.str*0.6;reasons.push(patV.name);}
  else if(patV.bias==='bearish'){score-=patV.str*0.6;reasons.push(patV.name);}

  // 12. S/R proximity ±0.8
  const srRange=srV.resistance-srV.support;
  if(srRange>0){
    const pos=(cur-srV.support)/srRange;
    if(pos<0.08){score+=0.8;reasons.push('At support');}
    else if(pos>0.92){score-=0.8;reasons.push('At resistance');}
  }

  if(strategy==='Mean Revert')score*=(rsiV<30||rsiV>70)?1.3:0.6;
  else if(strategy==='Breakout')score*=atrV>1.0?1.2:0.45;

  const maxScore=20;
  const confidence=Math.min(96,Math.max(0,Math.round(Math.abs(score)/maxScore*100)-Math.floor(Math.random()*3)));

  let action='WAIT';
  if(score>=4.5&&confidence>=minConfidence)action='BUY';
  if(score<=-4.5&&confidence>=minConfidence)action='SELL';

  const tp=action==='BUY'?+(cur+tpPips*pip).toFixed(2):action==='SELL'?+(cur-tpPips*pip).toFixed(2):null;
  const sl=action==='BUY'?+(cur-slPips*pip).toFixed(2):action==='SELL'?+(cur+slPips*pip).toFixed(2):null;

  return{action,confidence,score:+score.toFixed(2),reason:reasons.slice(0,4).join(' · ')||'Consolidating',tp,sl,
    indicators:{rsiV,macdV,bbV,atrV,stochV,wrV,cciV,momV,stV,ptV,patV,srV,e9,e21},macdSigNext:macdV.signal};
}

// Trailing stop: returns updated SL price
export function calcTrailingStop(trade,curPrice,trailPips,pip=0.10){
  if(!trade)return null;
  const dist=trailPips*pip;
  if(trade.type==='BUY'){const newSL=+(curPrice-dist).toFixed(2);return newSL>trade.sl?newSL:trade.sl;}
  const newSL=+(curPrice+dist).toFixed(2);return newSL<trade.sl?newSL:trade.sl;
}
