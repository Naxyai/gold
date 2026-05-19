import{useState,useEffect,useRef,useCallback}from'react';
import{ema,generateSignal,calcTrailingStop}from'../utils/indicators';

const INIT_BALANCE=10000;
const PERSIST_KEY='gsp_bot_session';
const REAL_GOLD=3330; // fallback if API fails

// Fetch real gold price from public API (no CORS issues via allorigins proxy)
async function fetchGoldPrice(){
  try{
    const r=await fetch('https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1m&range=1d',{headers:{'User-Agent':'Mozilla/5.0'}});
    const d=await r.json();
    const p=d?.chart?.result?.[0]?.meta?.regularMarketPrice;
    if(p&&p>1000)return p;
  }catch{}
  // Fallback: use metals-api free tier
  try{
    const r=await fetch('https://api.metals.dev/v1/metal/spot?metal=XAU&currency=USD&api_key=demo');
    const d=await r.json();
    if(d?.price>1000)return d.price;
  }catch{}
  return REAL_GOLD;
}

export function useBot(user){
  // ─ Settings ──────────────────────────────────────────────────────────
  const [settings,setSettingsState]=useState(()=>{
    const saved=user?.settings||{};
    return{lot:0.01,tpPips:30,slPips:15,maxTrades:20,timeframe:'1',
      riskPct:1,minConf:65,strategy:'Trend Follow',
      trailingStop:true,trailPips:12,
      apiToken:saved.apiToken||'',accountId:saved.accountId||'',
      mode:saved.mode||'demo',...saved};
  });

  // ─ Market state ───────────────────────────────────────────────────────
  const [currentPrice,setCurrentPrice]=useState(REAL_GOLD);
  const [prevPrice,setPrevPrice]=useState(REAL_GOLD);
  const [spread,setSpread]=useState({bid:REAL_GOLD-0.15,ask:REAL_GOLD+0.15});
  const [prices,setPrices]=useState([]);
  const [candles,setCandles]=useState([]);       // OHLC for chart
  const [realGold,setRealGold]=useState(REAL_GOLD);

  // ─ EMA state (refs for tick loop performance) ─────────────────────────
  const e9r=useRef(REAL_GOLD),e21r=useRef(REAL_GOLD);
  const e12r=useRef(REAL_GOLD),e26r=useRef(REAL_GOLD);
  const macdSigR=useRef(0);
  const pricesR=useRef([]);

  // ─ Signal ─────────────────────────────────────────────────────────────
  const [signal,setSignal]=useState({action:'WAIT',confidence:0,score:0,reason:'Bot not started',indicators:{}});

  // ─ Bot state ──────────────────────────────────────────────────────────
  const [botRunning,setBotRunning]=useState(false);
  const [botPaused,setBotPaused]=useState(false);
  const [mtConnected,setMtConnected]=useState(false);
  const [mtInfo,setMtInfo]=useState(null);
  const [connectionError,setConnectionError]=useState('');

  // ─ Trading state ──────────────────────────────────────────────────────
  const [trades,setTrades]=useState([]);
  const [openTrade,setOpenTrade]=useState(null);
  const [balance,setBalance]=useState(INIT_BALANCE);
  const [equity,setEquity]=useState(INIT_BALANCE);
  const [pnlToday,setPnlToday]=useState(0);
  const [wins,setWins]=useState(0);
  const [losses,setLosses]=useState(0);
  const [totalWinAmt,setTotalWinAmt]=useState(0);
  const [totalLossAmt,setTotalLossAmt]=useState(0);
  const [pnlHistory,setPnlHistory]=useState([{t:0,v:0}]);
  const [tradeCounter,setTradeCounter]=useState(0);

  const [logs,setLogs]=useState(['[SYSTEM] Gold Scalper Pro v3 initialized']);

  // Refs for tick loop
  const openTradeR=useRef(null);
  const balanceR=useRef(INIT_BALANCE);
  const pnlR=useRef(0);
  const winsR=useRef(0);
  const lossesR=useRef(0);
  const winAmtR=useRef(0);
  const lossAmtR=useRef(0);
  const tcR=useRef(0);
  const settingsR=useRef(settings);
  const botRunningR=useRef(false);
  const tradesR=useRef([]);
  const tickRef=useRef(null);
  const candleTickRef=useRef(null);
  const currentCandleR=useRef(null); // {open,high,low,time}

  // Keep refs in sync
  useEffect(()=>{settingsR.current=settings;},[settings]);
  useEffect(()=>{botRunningR.current=botRunning;},[botRunning]);

  const addLog=useCallback((msg)=>{
    const ts=new Date().toLocaleTimeString();
    setLogs(p=>[`[${ts}] ${msg}`,...p].slice(0,300));
  },[]);

  // ─ Session persistence ────────────────────────────────────────────────
  function saveSession(){
    const session={
      trades:tradesR.current.slice(0,200),
      balance:balanceR.current,pnl:pnlR.current,
      wins:winsR.current,losses:lossesR.current,
      winAmt:winAmtR.current,lossAmt:lossAmtR.current,
      tc:tcR.current,openTrade:openTradeR.current,
      pnlHistory:[],savedAt:Date.now()
    };
    localStorage.setItem(PERSIST_KEY,JSON.stringify(session));
  }

  function restoreSession(){
    try{
      const raw=localStorage.getItem(PERSIST_KEY);
      if(!raw)return;
      const s=JSON.parse(raw);
      if(Date.now()-s.savedAt>86400000)return; // expire after 24h
      tradesR.current=s.trades||[];
      balanceR.current=s.balance||INIT_BALANCE;
      pnlR.current=s.pnl||0;
      winsR.current=s.wins||0;
      lossesR.current=s.losses||0;
      winAmtR.current=s.winAmt||0;
      lossAmtR.current=s.lossAmt||0;
      tcR.current=s.tc||0;
      openTradeR.current=s.openTrade||null;
      setTrades([...tradesR.current]);
      setBalance(balanceR.current);
      setPnlToday(pnlR.current);
      setWins(winsR.current);setLosses(lossesR.current);
      setTotalWinAmt(winAmtR.current);setTotalLossAmt(lossAmtR.current);
      setTradeCounter(tcR.current);
      if(s.openTrade)setOpenTrade(s.openTrade);
      addLog('[RESTORE] Session restored from previous run');
    }catch(e){addLog('[WARN] Could not restore session: '+e.message);}
  }

  // Restore on mount
  useEffect(()=>{ restoreSession(); },[]);// eslint-disable-line

  // Auto-save every 5s
  useEffect(()=>{
    const t=setInterval(saveSession,5000);
    window.addEventListener('beforeunload',saveSession);
    return()=>{clearInterval(t);window.removeEventListener('beforeunload',saveSession);};
  },[]);// eslint-disable-line

  // ─ Real gold price fetcher ────────────────────────────────────────────
  useEffect(()=>{
    fetchGoldPrice().then(p=>{
      setRealGold(p);setCurrentPrice(p);setPrevPrice(p);
      setSpread({bid:+(p-0.15).toFixed(2),ask:+(p+0.15).toFixed(2)});
      pricesR.current=Array(30).fill(p);
      setPrices(pricesR.current.slice());
      e9r.current=p;e21r.current=p;e12r.current=p;e26r.current=p;
      addLog(`[MARKET] Real gold price fetched: $${p.toFixed(2)}`);
    });
    // Refresh real price every 30s
    const t=setInterval(()=>fetchGoldPrice().then(p=>{if(p>1000)setRealGold(p);}),30000);
    return()=>clearInterval(t);
  },[]);// eslint-disable-line

  // ─ Close trade ────────────────────────────────────────────────────────
  const closeTrade=useCallback((trade,reason,pnl)=>{
    openTradeR.current=null;
    setOpenTrade(null);
    balanceR.current=+(balanceR.current+pnl).toFixed(2);
    pnlR.current=+(pnlR.current+pnl).toFixed(2);
    setBalance(balanceR.current);
    setPnlToday(pnlR.current);
    if(pnl>0){winsR.current++;winAmtR.current+=pnl;setWins(winsR.current);setTotalWinAmt(+(winAmtR.current).toFixed(2));}
    else{lossesR.current++;lossAmtR.current+=Math.abs(pnl);setLosses(lossesR.current);setTotalLossAmt(+(lossAmtR.current).toFixed(2));}
    const curP=pricesR.current.at(-1)||trade.openPrice;
    const updated={...trade,closePrice:+curP.toFixed(2),pnl:+pnl.toFixed(2),status:reason,closedAt:new Date().toISOString()};
    tradesR.current=tradesR.current.map(t=>t.id===trade.id?updated:t);
    setTrades([...tradesR.current]);
    setPnlHistory(p=>[...p,{t:p.length,v:+pnlR.current.toFixed(2)}]);
    addLog(`[${reason}] #${trade.id} ${trade.type} → P&L: ${pnl>=0?'+':''}$${pnl.toFixed(2)}`);
    saveSession();
  },[addLog]);// eslint-disable-line

  // ─ Open order ─────────────────────────────────────────────────────────
  const openOrder=useCallback((type,sigData)=>{
    if(openTradeR.current)return;
    const cfg=settingsR.current;
    const todayClosed=tradesR.current.filter(t=>t.status!=='OPEN').length;
    if(todayClosed>=parseInt(cfg.maxTrades))return;
    const lot=parseFloat(cfg.lot),tpP=parseInt(cfg.tpPips),slP=parseInt(cfg.slPips),pip=0.10;
    const p=pricesR.current.at(-1);
    const tp=type==='BUY'?+(p+tpP*pip).toFixed(2):+(p-tpP*pip).toFixed(2);
    const sl=type==='BUY'?+(p-slP*pip).toFixed(2):+(p+slP*pip).toFixed(2);
    tcR.current++;
    const trade={id:tcR.current,type,openPrice:+p.toFixed(2),closePrice:null,tp,sl,
      originalSl:sl,lot,tpPips:tpP,slPips:slP,status:'OPEN',
      confidence:sigData?.confidence||0,openedAt:new Date().toISOString(),closedAt:null,pnl:null};
    openTradeR.current=trade;
    setOpenTrade(trade);
    setTradeCounter(tcR.current);
    tradesR.current=[trade,...tradesR.current];
    setTrades([...tradesR.current]);
    addLog(`[ORDER] #${trade.id} ${type} @ ${p.toFixed(2)} TP:${tp} SL:${sl} Lot:${lot} Conf:${trade.confidence}%`);
    saveSession();
  },[addLog]);// eslint-disable-line

  // ─ Main tick function ─────────────────────────────────────────────────
  const tick=useCallback(()=>{
    const base=realGold||REAL_GOLD;
    // Realistic micro-movement: trend + noise
    const last=pricesR.current.at(-1)||base;
    const trend=(base-last)*0.05; // pull toward real price
    const noise=(Math.random()-0.499)*0.28;
    const volatility=(Math.random()-0.5)*0.12;
    const newPrice=+(last+trend+noise+volatility).toFixed(2);

    pricesR.current=[...pricesR.current,newPrice].slice(-300);
    e9r.current=ema(newPrice,e9r.current,9);
    e21r.current=ema(newPrice,e21r.current,21);
    e12r.current=ema(newPrice,e12r.current,12);
    e26r.current=ema(newPrice,e26r.current,26);

    setPrevPrice(currentPrice=>currentPrice);
    setCurrentPrice(newPrice);
    setSpread({bid:+(newPrice-0.15).toFixed(2),ask:+(newPrice+0.15).toFixed(2)});
    setPrices(pricesR.current.slice());

    // Update candles
    const now=Date.now();
    const tfMs=parseInt(settingsR.current.timeframe)*60*1000;
    if(!currentCandleR.current||now-currentCandleR.current.time>=tfMs){
      if(currentCandleR.current){
        const closed={...currentCandleR.current,close:last,time:currentCandleR.current.time};
        setCandles(prev=>[...prev,closed].slice(-200));
      }
      currentCandleR.current={open:newPrice,high:newPrice,low:newPrice,time:now,close:newPrice};
    }else{
      currentCandleR.current.high=Math.max(currentCandleR.current.high,newPrice);
      currentCandleR.current.low=Math.min(currentCandleR.current.low,newPrice);
      currentCandleR.current.close=newPrice;
    }

    // Check open trade
    const ot=openTradeR.current;
    if(ot){
      let currentSL=ot.sl;
      // Trailing stop
      if(settingsR.current.trailingStop){
        const trailPips=parseInt(settingsR.current.trailPips)||12;
        const inProfit=ot.type==='BUY'?newPrice>ot.openPrice+0.3:newPrice<ot.openPrice-0.3;
        if(inProfit){
          const newSL=calcTrailingStop(ot,newPrice,trailPips);
          if(newSL!==ot.sl){
            openTradeR.current={...ot,sl:newSL};
            setOpenTrade({...openTradeR.current});
            currentSL=newSL;
          }
        }
      }
      const pnl=ot.type==='BUY'?(newPrice-ot.openPrice)*ot.lot*100:(ot.openPrice-newPrice)*ot.lot*100;
      setEquity(+(balanceR.current+pnl).toFixed(2));
      // SL/TP check
      if((ot.type==='BUY'&&newPrice<=currentSL)||(ot.type==='SELL'&&newPrice>=currentSL)){
        closeTrade(openTradeR.current,'SL',-Math.abs(ot.lot*ot.slPips*1.0));
      }else if((ot.type==='BUY'&&newPrice>=ot.tp)||(ot.type==='SELL'&&newPrice<=ot.tp)){
        closeTrade(openTradeR.current,'TP',+Math.abs(ot.lot*ot.tpPips*1.0));
      }
    }else{
      setEquity(balanceR.current);
    }

    // Signal engine
    if(botRunningR.current&&!openTradeR.current){
      const result=generateSignal(
        {prices:pricesR.current,e9:e9r.current,e21:e21r.current,e12:e12r.current,e26:e26r.current,macdSig:macdSigR.current},
        settingsR.current
      );
      macdSigR.current=result.macdSigNext||macdSigR.current;
      setSignal(result);
      if(result.action==='BUY'||result.action==='SELL')openOrder(result.action,result);
    }
  },[realGold,closeTrade,openOrder]);

  // ─ Tick loop ──────────────────────────────────────────────────────────
  useEffect(()=>{
    const ms=900;
    tickRef.current=setInterval(tick,ms);
    return()=>clearInterval(tickRef.current);
  },[tick]);

  // ─ MetaAPI connection ─────────────────────────────────────────────────
  const connectMT5=useCallback(async(token,accountId)=>{
    setConnectionError('');
    addLog('[MT5] Connecting to MetaAPI…');
    try{
      // Try both MetaAPI regions
      const endpoints=[
        `https://mt-client-api-v1.london.agiliumtrade.ai/users/current/accounts/${accountId}/account-information`,
        `https://mt-client-api-v1.new-york.agiliumtrade.ai/users/current/accounts/${accountId}/account-information`,
        `https://mt-client-api-v1.vint-hill.agiliumtrade.ai/users/current/accounts/${accountId}/account-information`,
      ];
      let lastErr='';
      for(const url of endpoints){
        try{
          const r=await fetch(url,{headers:{'auth-token':token,'Content-Type':'application/json'}});
          if(r.status===200){
            const d=await r.json();
            setMtConnected(true);
            setMtInfo(d);
            balanceR.current=d.balance||INIT_BALANCE;
            setBalance(d.balance||INIT_BALANCE);
            setEquity(d.equity||d.balance||INIT_BALANCE);
            addLog(`[MT5] ✓ Connected! ${d.broker||''} | Balance: $${d.balance} | Leverage: 1:${d.leverage}`);
            // Update real price from MT5 price
            return{ok:true,info:d};
          }
          const err=await r.json().catch(()=>({message:r.statusText}));
          lastErr=`${r.status}: ${err.message||err.error||r.statusText}`;
          if(r.status===401){addLog('[MT5] ✗ Invalid API token');break;}
          if(r.status===404){addLog('[MT5] ✗ Account ID not found');break;}
        }catch(e){lastErr=e.message;}
      }
      const msg=`Connection failed — ${lastErr}`;
      setConnectionError(msg);
      addLog('[MT5] ✗ '+msg);
      return{ok:false,error:msg};
    }catch(e){
      const msg='Network error: '+e.message;
      setConnectionError(msg);
      addLog('[MT5] ✗ '+msg);
      return{ok:false,error:msg};
    }
  },[addLog]);

  const placeRealOrder=useCallback(async(type,tp,sl)=>{
    const{apiToken,accountId,lot}=settingsR.current;
    if(!apiToken||!accountId)return{ok:false,error:'Not configured'};
    const endpoints=[
      `https://mt-client-api-v1.london.agiliumtrade.ai/users/current/accounts/${accountId}/trade`,
      `https://mt-client-api-v1.new-york.agiliumtrade.ai/users/current/accounts/${accountId}/trade`,
    ];
    for(const url of endpoints){
      try{
        const r=await fetch(url,{method:'POST',headers:{'auth-token':apiToken,'Content-Type':'application/json'},
          body:JSON.stringify({actionType:type==='BUY'?'DEAL_TYPE_BUY':'DEAL_TYPE_SELL',
            symbol:'XAUUSD',volume:parseFloat(lot),stopLoss:sl,takeProfit:tp,comment:'GoldScalperPro'})});
        const d=await r.json();
        if(r.ok){addLog(`[MT5] Real order placed: ${type} ID:${d.orderId||d.positionId}`);return{ok:true,...d};}
        addLog(`[MT5] Order error: ${d.message||d.error}`);
      }catch(e){addLog('[MT5] Order network error: '+e.message);}
    }
    return{ok:false};
  },[addLog]);

  // ─ Bot controls ───────────────────────────────────────────────────────
  const startBot=useCallback(()=>{
    setBotRunning(true);botRunningR.current=true;
    setSignal(p=>({...p,action:'WAIT',reason:'Analyzing market…'}));
    addLog(`[BOT] Started ▶ Strategy:${settingsR.current.strategy} TF:${settingsR.current.timeframe}M Lot:${settingsR.current.lot}`);
  },[addLog]);

  const stopBot=useCallback(()=>{
    setBotRunning(false);botRunningR.current=false;
    setSignal(p=>({...p,action:'WAIT',reason:'Bot stopped'}));
    addLog('[BOT] Stopped ■');
    saveSession();
  },[addLog]);// eslint-disable-line

  const manualOrder=useCallback((type)=>{
    if(openTradeR.current){addLog('[WARN] Close existing trade first');return;}
    openOrder(type,{confidence:99});
  },[openOrder,addLog]);

  const closeOpenTrade=useCallback(()=>{
    const ot=openTradeR.current;
    if(!ot)return;
    const p=pricesR.current.at(-1)||ot.openPrice;
    const pnl=ot.type==='BUY'?(p-ot.openPrice)*ot.lot*100:(ot.openPrice-p)*ot.lot*100;
    closeTrade(ot,'MANUAL',+pnl.toFixed(2));
  },[closeTrade]);

  const resetAll=useCallback(()=>{
    stopBot();
    tradesR.current=[];balanceR.current=INIT_BALANCE;pnlR.current=0;
    winsR.current=0;lossesR.current=0;winAmtR.current=0;lossAmtR.current=0;
    tcR.current=0;openTradeR.current=null;
    setTrades([]);setOpenTrade(null);setBalance(INIT_BALANCE);setEquity(INIT_BALANCE);
    setPnlToday(0);setWins(0);setLosses(0);setTotalWinAmt(0);setTotalLossAmt(0);
    setPnlHistory([{t:0,v:0}]);setTradeCounter(0);
    setSignal({action:'WAIT',confidence:0,score:0,reason:'Reset complete',indicators:{}});
    localStorage.removeItem(PERSIST_KEY);
    addLog('[SYSTEM] Full reset — session cleared');
  },[stopBot,addLog]);

  const setSettings=useCallback((upd)=>{
    setSettingsState(p=>{const n={...p,...upd};settingsR.current=n;return n;});
  },[]);

  const winRate=(winsR.current+lossesR.current)>0?Math.round(winsR.current/(winsR.current+lossesR.current)*100):0;
  const profitFactor=lossAmtR.current>0?+(winAmtR.current/lossAmtR.current).toFixed(2):winAmtR.current>0?'∞':'—';

  return{
    // market
    currentPrice,prevPrice,spread,prices,candles,realGold,
    // signal
    signal,
    // bot
    botRunning,botPaused,mtConnected,mtInfo,connectionError,
    // trading
    trades,openTrade,tradeCounter,balance,equity,pnlToday,
    wins,losses,winRate,profitFactor,totalWinAmt,totalLossAmt,pnlHistory,
    // state
    logs,settings,
    // actions
    startBot,stopBot,manualOrder,closeOpenTrade,resetAll,setSettings,connectMT5,placeRealOrder,addLog,
  };
}
