import React,{useState,useEffect}from'react';
import{useAuth}from'../context/AuthContext';
import{useBot}from'../hooks/useBot';
import CandlestickChart from'../components/CandlestickChart';
import PnLChart from'../components/PnLChart';
import s from'./Dashboard.module.css';

const TABS=['Dashboard','Trades','Statistics','Settings','MT5 Connect'];

function Metric({label,value,sub,color,glow}){
  return<div className={s.metric}>
    <div className={s.mlabel}>{label}</div>
    <div className={s.mvalue} style={{color:color||'var(--t0)',textShadow:glow?`0 0 12px ${color}`:undefined}}>{value}</div>
    {sub&&<div className={s.msub}>{sub}</div>}
  </div>;
}

function IndRow({label,value,bar,barCol,valCol,extra}){
  return<div className={s.indRow}>
    <span className={s.indLabel}>{label}</span>
    <div className={s.indRight}>
      {bar!=null&&<div className={s.barWrap}><div className={s.barFill} style={{width:`${Math.max(0,Math.min(100,bar))}%`,background:barCol||'var(--b)'}}/></div>}
      <span className={s.indVal} style={{color:valCol}}>{value}</span>
      {extra&&<span className={s.indExtra}>{extra}</span>}
    </div>
  </div>;
}

export default function Dashboard(){
  const{user,logout,updateSettings}=useAuth();
  const bot=useBot(user);
  const[tab,setTab]=useState('Dashboard');
  const[showClose,setShowClose]=useState(false);
  const[connectForm,setConnectForm]=useState({token:bot.settings.apiToken||'',accountId:bot.settings.accountId||''});
  const[connecting,setConnecting]=useState(false);

  // Save settings to user profile
  useEffect(()=>{updateSettings(bot.settings);},[bot.settings]);// eslint-disable-line

  const ind=bot.signal.indicators||{};
  const sig=bot.signal;
  const sigColor=sig.action==='BUY'?'var(--g)':sig.action==='SELL'?'var(--r)':'var(--t2)';
  const priceDiff=bot.currentPrice-bot.prevPrice;
  const wr=bot.winRate;

  const doConnect=async()=>{
    setConnecting(true);
    bot.setSettings({apiToken:connectForm.token,accountId:connectForm.accountId,mode:'live'});
    await bot.connectMT5(connectForm.token,connectForm.accountId);
    setConnecting(false);
  };

  return(
    <div className={s.root}>
      {/* ── TOPBAR ── */}
      <header className={s.topbar}>
        <div className={s.topLeft}>
          <div className={s.logo}>
            <svg width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" fill="none" stroke="var(--gold)" strokeWidth="1.5"/><text x="14" y="19" textAnchor="middle" fill="var(--gold)" fontSize="12" fontWeight="700">Au</text></svg>
            <span>Gold Scalper Pro</span>
          </div>
          <div className={s.priceTicker}>
            <span className={s.priceMain}>${bot.currentPrice.toFixed(2)}</span>
            <span className={s.priceDiff} style={{color:priceDiff>=0?'var(--g)':'var(--r)'}}>{priceDiff>=0?'▲':'▼'}{Math.abs(priceDiff).toFixed(2)}</span>
            <span className={s.spreadBadge}>Bid {bot.spread.bid} / Ask {bot.spread.ask}</span>
          </div>
        </div>
        <div className={s.topRight}>
          <div className={`${s.statusPill} ${bot.botRunning?s.running:''}`}>
            <span className={s.statusDot}/>{bot.botRunning?'BOT RUNNING':'BOT IDLE'}
          </div>
          <div className={`${s.modePill} ${bot.mtConnected?s.live:''}`}>
            {bot.mtConnected?'● LIVE MT5':'○ DEMO'}
          </div>
          <div className={s.userMenu}>
            <span className={s.userName}>{user?.name}</span>
            <button className={s.logoutBtn} onClick={logout}>Sign Out</button>
          </div>
        </div>
      </header>

      {/* ── METRICS ── */}
      <div className={s.metrics}>
        <Metric label="Balance" value={`$${bot.balance.toLocaleString('en',{minimumFractionDigits:2})}`}/>
        <Metric label="Equity" value={`$${bot.equity.toLocaleString('en',{minimumFractionDigits:2})}`} color={bot.equity>=bot.balance?'var(--g)':'var(--r)'}/>
        <Metric label="Today P&L" value={`${bot.pnlToday>=0?'+':''}$${bot.pnlToday.toFixed(2)}`} color={bot.pnlToday>=0?'var(--g)':'var(--r)'} glow/>
        <Metric label="Win Rate" value={`${wr}%`} sub={`${bot.wins}W / ${bot.losses}L`} color={wr>=60?'var(--g)':wr>=45?'var(--amb)':'var(--r)'}/>
        <Metric label="Profit Factor" value={bot.profitFactor} color={parseFloat(bot.profitFactor)>=1.5?'var(--g)':'var(--t1)'}/>
        <Metric label="Real Gold" value={`$${bot.realGold.toFixed(2)}`} sub="XAU/USD" color="var(--gold)"/>
      </div>

      {/* ── TABS ── */}
      <nav className={s.tabs}>
        {TABS.map(t=><button key={t} className={`${s.tabBtn} ${tab===t?s.active:''}`} onClick={()=>setTab(t)}>{t}</button>)}
        <div className={s.tabSpacer}/>
        <button className={`${s.actionBtn} ${s.buy}`} onClick={()=>bot.manualOrder('BUY')}>▲ Manual BUY</button>
        <button className={`${s.actionBtn} ${s.sell}`} onClick={()=>bot.manualOrder('SELL')}>▼ Manual SELL</button>
        {bot.openTrade&&<button className={`${s.actionBtn} ${s.closeBtn}`} onClick={()=>setShowClose(true)}>✕ Close Trade</button>}
      </nav>

      {/* ══ DASHBOARD TAB ══ */}
      {tab==='Dashboard'&&<div className={s.dash}>
        <div className={s.dashMain}>
          {/* Chart */}
          <div className={s.chartCard}>
            <div className={s.chartHeader}>
              <span className={s.chartTitle}>XAU/USD · {bot.settings.timeframe}M · Real Candlesticks</span>
              <div className={s.chartMeta}>
                <span>TF {bot.settings.timeframe}M</span>
                <span>Strategy: {bot.settings.strategy}</span>
                {bot.openTrade&&<span style={{color:'var(--amb)'}}>TRADE OPEN #{bot.openTrade.id}</span>}
              </div>
            </div>
            <div className={s.chartBody}>
              <CandlestickChart candles={bot.candles} currentPrice={bot.currentPrice} openTrade={bot.openTrade} ema9={ind.e9||bot.currentPrice} ema21={ind.e21||bot.currentPrice}/>
            </div>
          </div>

          {/* Indicators */}
          <div className={s.indCard}>
            <div className={s.cardTitle}>Technical Indicators</div>
            <IndRow label="RSI (14)" value={ind.rsiV?.toFixed(1)||'—'} bar={ind.rsiV} barCol={ind.rsiV<35?'var(--g)':ind.rsiV>65?'var(--r)':'var(--b)'} valCol={ind.rsiV<35?'var(--g)':ind.rsiV>65?'var(--r)':undefined}/>
            <IndRow label="MACD" value={ind.macdV?.hist!=null?(ind.macdV.hist>=0?'+':'')+ind.macdV.hist.toFixed(3):'—'} valCol={ind.macdV?.hist>=0?'var(--g)':'var(--r)'} extra={ind.macdV?.hist>=0?'BULL':'BEAR'}/>
            <IndRow label="EMA 9 / 21" value={ind.e9?`${ind.e9.toFixed(2)} / ${ind.e21.toFixed(2)}`:'—'} valCol={ind.e9>ind.e21?'var(--g)':'var(--r)'} extra={ind.e9>ind.e21?'Golden X':'Death X'}/>
            <IndRow label="Bollinger" value={ind.bbV?.pct?.toFixed(0)+'%'||'—'} bar={ind.bbV?.pct} barCol={ind.bbV?.pct<30?'var(--g)':ind.bbV?.pct>70?'var(--r)':'var(--b)'} valCol={ind.bbV?.pct<20?'var(--g)':ind.bbV?.pct>80?'var(--r)':undefined} extra={ind.bbV?.pct<30?'Lower':ind.bbV?.pct>70?'Upper':'Mid'}/>
            <IndRow label="ATR (14)" value={ind.atrV?.toFixed(3)||'—'}/>
            <IndRow label="Stochastic" value={ind.stochV?.toFixed(1)||'—'} bar={ind.stochV} barCol={ind.stochV<25?'var(--g)':ind.stochV>75?'var(--r)':'var(--b)'} valCol={ind.stochV<25?'var(--g)':ind.stochV>75?'var(--r)':undefined}/>
            <IndRow label="Williams %R" value={ind.wrV?.toFixed(1)||'—'} valCol={ind.wrV<-80?'var(--g)':ind.wrV>-20?'var(--r)':undefined}/>
            <IndRow label="CCI (20)" value={ind.cciV?.toFixed(1)||'—'} valCol={ind.cciV<-130?'var(--g)':ind.cciV>130?'var(--r)':undefined}/>
            <IndRow label="Supertrend" value={ind.stV?.trend?.toUpperCase()||'—'} valCol={ind.stV?.trend==='bullish'?'var(--g)':'var(--r)'} extra={ind.stV?.flip?'⚡ FLIP!':undefined}/>
            <IndRow label="Price Trend" value={ind.ptV?.dir?.toUpperCase()||'—'} valCol={ind.ptV?.dir==='up'?'var(--g)':ind.ptV?.dir==='down'?'var(--r)':undefined} extra={ind.ptV?.strength?(ind.ptV.strength*100).toFixed(0)+'%':undefined}/>
            <IndRow label="Pattern" value={ind.patV?.name||'—'} valCol={ind.patV?.bias==='bullish'?'var(--g)':ind.patV?.bias==='bearish'?'var(--r)':undefined}/>
          </div>
        </div>

        <div className={s.dashSide}>
          {/* Signal */}
          <div className={s.signalCard}>
            <div className={s.cardTitle}>AI Signal Engine</div>
            <div className={s.sigMain} style={{color:sigColor,textShadow:`0 0 20px ${sigColor}55`}}>{sig.action}</div>
            <div className={s.confWrap}>
              <div className={s.confBar}><div className={s.confFill} style={{width:`${sig.confidence}%`,background:sigColor}}/></div>
              <span className={s.confTxt}>{sig.confidence}% confidence</span>
            </div>
            <div className={s.sigReason}>{sig.reason}</div>
            <div className={s.sigScore}>Score: {sig.score>0?'+':''}{sig.score} / 20</div>

            {bot.openTrade&&(
              <div className={s.openTrade}>
                <div className={s.otHeader}>
                  <span className={`${s.otBadge} ${bot.openTrade.type==='BUY'?s.buyBadge:s.sellBadge}`}>{bot.openTrade.type} #{bot.openTrade.id}</span>
                  <span className={s.otLot}>{bot.openTrade.lot} lot</span>
                  {bot.settings.trailingStop&&<span className={s.trailBadge}>⟳ TRAIL</span>}
                </div>
                <div className={s.otGrid}>
                  <div><span className={s.otL}>Entry</span><span className={s.otV}>{bot.openTrade.openPrice}</span></div>
                  <div><span className={s.otL}>Current</span><span className={s.otV}>{bot.currentPrice.toFixed(2)}</span></div>
                  <div><span className={s.otL} style={{color:'var(--g)'}}>TP</span><span className={s.otV} style={{color:'var(--g)'}}>{bot.openTrade.tp}</span></div>
                  <div><span className={s.otL} style={{color:'var(--r)'}}>SL</span><span className={s.otV} style={{color:'var(--r)'}}>{bot.openTrade.sl}</span></div>
                  <div><span className={s.otL}>Float P&L</span>
                    <span className={s.otV} style={{color:(bot.openTrade.type==='BUY'?bot.currentPrice>bot.openTrade.openPrice:bot.currentPrice<bot.openTrade.openPrice)?'var(--g)':'var(--r)'}}>
                      {(bot.openTrade.type==='BUY'?(bot.currentPrice-bot.openTrade.openPrice):(bot.openTrade.openPrice-bot.currentPrice)*bot.openTrade.lot*100>=0?'+':'')}{((bot.openTrade.type==='BUY'?(bot.currentPrice-bot.openTrade.openPrice):(bot.openTrade.openPrice-bot.currentPrice))*bot.openTrade.lot*100).toFixed(2)}
                    </span>
                  </div>
                  <div><span className={s.otL}>Conf.</span><span className={s.otV}>{bot.openTrade.confidence}%</span></div>
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className={s.ctrlCard}>
            <div className={s.cardTitle}>Bot Controls</div>
            <div className={s.ctrlGrid}>
              <button className={`${s.bigBtn} ${s.startBtn}`} onClick={bot.startBot} disabled={bot.botRunning}>▶ Start</button>
              <button className={`${s.bigBtn} ${s.stopBtn}`} onClick={bot.stopBot} disabled={!bot.botRunning}>■ Stop</button>
            </div>
            <button className={`${s.bigBtn} ${s.resetBtn}`} style={{width:'100%',marginTop:6}} onClick={bot.resetAll}>↺ Reset Session</button>

            <div className={s.quickSet}>
              <div className={s.qRow}><label>Lot</label><input type="number" value={bot.settings.lot} step="0.01" min="0.01" onChange={e=>bot.setSettings({lot:e.target.value})}/></div>
              <div className={s.qRow}><label>TF</label>
                <select value={bot.settings.timeframe} onChange={e=>bot.setSettings({timeframe:e.target.value})}>
                  <option value="1">1 Min</option><option value="5">5 Min</option><option value="15">15 Min</option>
                </select>
              </div>
              <div className={s.qRow}><label>Strategy</label>
                <select value={bot.settings.strategy} onChange={e=>bot.setSettings({strategy:e.target.value})}>
                  <option>Trend Follow</option><option>Mean Revert</option><option>Breakout</option>
                </select>
              </div>
              <div className={s.qRow}>
                <label>Trailing Stop</label>
                <div className={`${s.toggle} ${bot.settings.trailingStop?s.on:''}`} onClick={()=>bot.setSettings({trailingStop:!bot.settings.trailingStop})}>
                  <div className={s.toggleThumb}/>
                </div>
              </div>
            </div>
          </div>

          {/* Log */}
          <div className={s.logCard}>
            <div className={s.cardTitle}>System Log</div>
            <div className={s.logBox}>
              {bot.logs.slice(0,40).map((l,i)=>(
                <div key={i} className={`${s.logLine} ${l.includes('TP')?s.win:l.includes('SL')||l.includes('✗')?s.loss:l.includes('BOT')||l.includes('MT5')?s.info:''}`}>{l}</div>
              ))}
            </div>
          </div>
        </div>
      </div>}

      {/* ══ TRADES TAB ══ */}
      {tab==='Trades'&&<div className={s.content}>
        <div className={s.contentHead}><span className={s.cardTitle}>Trade History</span><span className={s.count}>{bot.trades.length} trades</span></div>
        {bot.trades.length===0?<div className={s.empty}>No trades yet — start the bot or place a manual order</div>:(
          <div style={{overflowX:'auto'}}>
            <table className={s.table}>
              <thead><tr><th>#</th><th>Type</th><th>Open</th><th>Close</th><th>TP</th><th>SL</th><th>Lot</th><th>Conf</th><th>P&L</th><th>Status</th><th>Time</th></tr></thead>
              <tbody>
                {bot.trades.map(t=>(
                  <tr key={t.id}>
                    <td>{t.id}</td>
                    <td><span className={`${s.badge} ${t.type==='BUY'?s.buyBadge:s.sellBadge}`}>{t.type}</span></td>
                    <td className={s.mono}>{t.openPrice}</td>
                    <td className={s.mono}>{t.closePrice||'—'}</td>
                    <td className={s.mono} style={{color:'var(--g)'}}>{t.tp}</td>
                    <td className={s.mono} style={{color:'var(--r)'}}>{t.sl}</td>
                    <td className={s.mono}>{t.lot}</td>
                    <td className={s.mono}>{t.confidence}%</td>
                    <td className={s.mono} style={{color:t.pnl==null?'var(--t2)':t.pnl>=0?'var(--g)':'var(--r)'}}>
                      {t.pnl!=null?`${t.pnl>=0?'+':''}$${t.pnl.toFixed(2)}`:'—'}
                    </td>
                    <td><span className={`${s.badge} ${t.status==='OPEN'?s.openBadge:t.status==='TP'?s.tpBadge:t.status==='SL'?s.slBadge:s.manualBadge}`}>{t.status}</span></td>
                    <td className={`${s.mono} ${s.timeCol}`}>{new Date(t.openedAt).toLocaleTimeString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>}

      {/* ══ STATISTICS TAB ══ */}
      {tab==='Statistics'&&<div className={s.content}>
        <div className={s.statsGrid}>
          <Metric label="Total Trades" value={bot.wins+bot.losses}/>
          <Metric label="Wins" value={bot.wins} color="var(--g)"/>
          <Metric label="Losses" value={bot.losses} color="var(--r)"/>
          <Metric label="Win Rate" value={`${bot.winRate}%`} color={bot.winRate>=60?'var(--g)':'var(--amb)'}/>
          <Metric label="Total Profit" value={`+$${bot.totalWinAmt.toFixed(2)}`} color="var(--g)"/>
          <Metric label="Total Loss" value={`-$${bot.totalLossAmt.toFixed(2)}`} color="var(--r)"/>
          <Metric label="Net P&L" value={`${bot.pnlToday>=0?'+':''}$${bot.pnlToday.toFixed(2)}`} color={bot.pnlToday>=0?'var(--g)':'var(--r)'}/>
          <Metric label="Profit Factor" value={bot.profitFactor} color={parseFloat(bot.profitFactor)>=1.5?'var(--g)':'var(--amb)'}/>
          <Metric label="Avg Win" value={bot.wins?`+$${(bot.totalWinAmt/bot.wins).toFixed(2)}`:'—'} color="var(--g)"/>
          <Metric label="Avg Loss" value={bot.losses?`-$${(bot.totalLossAmt/bot.losses).toFixed(2)}`:'—'} color="var(--r)"/>
        </div>
        <div className={s.pnlChartWrap}>
          <div className={s.cardTitle} style={{marginBottom:12}}>Cumulative P&L</div>
          <div style={{height:180}}><PnLChart pnlHistory={bot.pnlHistory}/></div>
        </div>
      </div>}

      {/* ══ SETTINGS TAB ══ */}
      {tab==='Settings'&&<div className={s.content}>
        <div className={s.setGrid}>
          {[{l:'Lot Size',k:'lot',t:'number',step:.01,min:.01,max:10},
            {l:'Take Profit (pips)',k:'tpPips',t:'number',step:1,min:5,max:300},
            {l:'Stop Loss (pips)',k:'slPips',t:'number',step:1,min:3,max:150},
            {l:'Max Trades / Day',k:'maxTrades',t:'number',step:1,min:1,max:100},
            {l:'Min Confidence (%)',k:'minConf',t:'number',step:1,min:50,max:95},
            {l:'Risk per Trade (%)',k:'riskPct',t:'number',step:.1,min:.1,max:10},
            {l:'Trailing Stop (pips)',k:'trailPips',t:'number',step:1,min:3,max:50},
          ].map(f=>(
            <div key={f.k} className={s.setField}>
              <label>{f.l}</label>
              <input type={f.t} value={bot.settings[f.k]} step={f.step} min={f.min} max={f.max} onChange={e=>bot.setSettings({[f.k]:e.target.value})}/>
            </div>
          ))}
          <div className={s.setField}>
            <label>Timeframe</label>
            <select value={bot.settings.timeframe} onChange={e=>bot.setSettings({timeframe:e.target.value})}>
              <option value="1">1 Minute</option><option value="5">5 Minutes</option><option value="15">15 Minutes</option>
            </select>
          </div>
          <div className={s.setField}>
            <label>Strategy</label>
            <select value={bot.settings.strategy} onChange={e=>bot.setSettings({strategy:e.target.value})}>
              <option>Trend Follow</option><option>Mean Revert</option><option>Breakout</option>
            </select>
          </div>
          <div className={s.setField}>
            <label>Trailing Stop</label>
            <div className={`${s.toggle} ${bot.settings.trailingStop?s.on:''}`} onClick={()=>bot.setSettings({trailingStop:!bot.settings.trailingStop})} style={{marginTop:4}}>
              <div className={s.toggleThumb}/>
            </div>
          </div>
        </div>
        <button className={`${s.bigBtn} ${s.startBtn}`} style={{marginTop:20,width:200}} onClick={()=>bot.addLog('[SETTINGS] Saved ✓')}>Save Settings</button>
      </div>}

      {/* ══ MT5 CONNECT TAB ══ */}
      {tab==='MT5 Connect'&&<div className={s.content}>
        <div className={s.connectBox}>
          <div className={s.connectTitle}>Connect Exness MT5 Account</div>

          {bot.mtConnected&&bot.mtInfo&&(
            <div className={s.connectedInfo}>
              <div className={s.connectedBadge}>✓ Connected to Live MT5</div>
              <div className={s.connectedGrid}>
                <div><span>Broker</span><b>{bot.mtInfo.broker||'Exness'}</b></div>
                <div><span>Balance</span><b style={{color:'var(--g)'}}>$t{bot.mtInfo.balance?.toFixed(2)}</b></div>
                <div><span>Equity</span><b>${bot.mtInfo.equity?.toFixed(2)}</b></div>
                <div><span>Leverage</span><b>1:{bot.mtInfo.leverage}</b></div>
                <div><span>Server</span><b>{bot.mtInfo.server||'—'}</b></div>
                <div><span>Platform</span><b>{bot.mtInfo.platform||'MT5'}</b></div>
              </div>
            </div>
          )}

          <div className={s.connectSteps}>
            <div className={s.step}><span className={s.stepN}>1</span><div><b>Create MetaAPI account</b><p>Go to <a href="https://app.metaapi.cloud" target="_blank" rel="noreferrer">app.metaapi.cloud</a> → Sign up free</p></div></div>
            <div className={s.step}><span className={s.stepN}>2</span><div><b>Add your Exness MT5 account</b><p>Dashboard → Add Account → Enter MT5 login, password, Exness server</p></div></div>
            <div className={s.step}><span className={s.stepN}>3</span><div><b>Wait for sync</b><p>MetaAPI needs ~2 minutes to sync your account. Status must show "Deployed"</p></div></div>
            <div className={s.step}><span className={s.stepN}>4</span><div><b>Copy credentials below</b><p>API Token (top-right of MetaAPI dashboard) + Account ID (from account list)</p></div></div>
          </div>

          <div className={s.connectForm}>
            <div className={s.setField}>
              <label>MetaAPI Token</label>
              <input type="password" placeholder="eyJhbGciOiJSUzUxMiIsInR5..." value={connectForm.token} onChange={e=>setConnectForm(p=>({...p,token:e.target.value}))}/>
            </div>
            <div className={s.setField}>
              <label>MT5 Account ID</label>
              <input type="text" placeholder="abc123def456789..." value={connectForm.accountId} onChange={e=>setConnectForm(p=>({...p,accountId:e.target.value}))}/>
            </div>
            {bot.connectionError&&<div className={s.connErr}>{bot.connectionError}</div>}
            <button className={`${s.bigBtn} ${s.startBtn}`} style={{width:'100%',marginTop:8}} onClick={doConnect} disabled={connecting||!connectForm.token||!connectForm.accountId}>
              {connecting?<span className={s.spinner}/>:'🔗 Connect to MT5'}
            </button>
          </div>

          <div className={s.connectWarn}>
            ⚠ Only use a dedicated trading API key. Never share credentials. Always test on a demo account first. Trading involves substantial risk.
          </div>
        </div>
      </div>}

      {/* ── BOTTOM BAR ── */}
      <div className={s.bottomBar}>
        <span>Trades: {bot.wins+bot.losses}</span>
        <span>Win Rate: {bot.winRate}%</span>
        <span style={{color:bot.pnlToday>=0?'var(--g)':'var(--r)'}}>P&L: {bot.pnlToday>=0?'+':''}${bot.pnlToday.toFixed(2)}</span>
        <span>Real Gold: ${bot.realGold.toFixed(2)}</span>
        <span>Session auto-saved ✓</span>
      </div>

      {/* ── CLOSE CONFIRM MODAL ── */}
      {showClose&&(
        <div className={s.modalOverlay} onClick={()=>setShowClose(false)}>
          <div className={s.modal} onClick={e=>e.stopPropagation()}>
            <div className={s.modalTitle}>Close Trade #{bot.openTrade?.id}?</div>
            <div className={s.modalBody}>Close {bot.openTrade?.type} position at current market price ${bot.currentPrice.toFixed(2)}?</div>
            <div className={s.modalBtns}>
              <button className={`${s.bigBtn} ${s.stopBtn}`} onClick={()=>{bot.closeOpenTrade();setShowClose(false);}}>Confirm Close</button>
              <button className={`${s.bigBtn} ${s.resetBtn}`} onClick={()=>setShowClose(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
