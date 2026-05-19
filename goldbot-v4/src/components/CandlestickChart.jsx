import React,{useEffect,useRef,useCallback}from'react';

export default function CandlestickChart({candles,currentPrice,openTrade,ema9,ema21}){
  const containerRef=useRef(null);
  const chartRef=useRef(null);
  const candleSeriesRef=useRef(null);
  const ema9SeriesRef=useRef(null);
  const ema21SeriesRef=useRef(null);
  const tpLineRef=useRef(null);
  const slLineRef=useRef(null);

  const initChart=useCallback(async()=>{
    if(!containerRef.current)return;
    const{createChart}=await import('lightweight-charts');
    if(chartRef.current){chartRef.current.remove();chartRef.current=null;}

    const chart=createChart(containerRef.current,{
      layout:{background:{type:'Solid',color:'#070c18'},textColor:'#8fa0bc'},
      grid:{vertLines:{color:'rgba(255,255,255,0.04)'},horzLines:{color:'rgba(255,255,255,0.04)'}},
      crosshair:{mode:1},
      rightPriceScale:{borderColor:'rgba(255,255,255,0.1)',textColor:'#8fa0bc'},
      timeScale:{borderColor:'rgba(255,255,255,0.1)',textColor:'#8fa0bc',timeVisible:true,secondsVisible:false},
      width:containerRef.current.clientWidth,
      height:containerRef.current.clientHeight||340,
    });
    chartRef.current=chart;

    // Candlestick series
    const cs=chart.addCandlestickSeries({
      upColor:'#18d87a',downColor:'#ff3f63',
      borderUpColor:'#18d87a',borderDownColor:'#ff3f63',
      wickUpColor:'#18d87a',wickDownColor:'#ff3f63',
    });
    candleSeriesRef.current=cs;

    // EMA9 line
    const e9=chart.addLineSeries({color:'#4d9fff',lineWidth:1,priceLineVisible:false,crosshairMarkerVisible:false,lineStyle:2});
    ema9SeriesRef.current=e9;

    // EMA21 line
    const e21=chart.addLineSeries({color:'#a78bfa',lineWidth:1,priceLineVisible:false,crosshairMarkerVisible:false,lineStyle:3});
    ema21SeriesRef.current=e21;

    // Responsive resize
    const ro=new ResizeObserver(()=>{
      if(containerRef.current)chart.applyOptions({width:containerRef.current.clientWidth,height:containerRef.current.clientHeight||340});
    });
    ro.observe(containerRef.current);
    return()=>ro.disconnect();
  },[]);

  useEffect(()=>{
    let cleanup;
    initChart().then(c=>{cleanup=c;});
    return()=>{
      if(cleanup)cleanup();
      if(chartRef.current){chartRef.current.remove();chartRef.current=null;}
    };
  },[initChart]);

  // Update candles
  useEffect(()=>{
    if(!candleSeriesRef.current||!candles.length)return;
    const data=candles.map(c=>({
      time:Math.floor(c.time/1000),
      open:c.open,high:c.high,low:c.low,close:c.close
    }));
    try{candleSeriesRef.current.setData(data);}catch{}
  },[candles]);

  // Live current candle
  useEffect(()=>{
    if(!candleSeriesRef.current||!currentPrice)return;
    const now=Math.floor(Date.now()/1000);
    try{candleSeriesRef.current.update({time:now,open:currentPrice,high:currentPrice,low:currentPrice,close:currentPrice});}catch{}
  },[currentPrice]);

  // EMA lines
  useEffect(()=>{
    if(!ema9SeriesRef.current||!candles.length)return;
    const now=Math.floor(Date.now()/1000);
    try{
      ema9SeriesRef.current.update({time:now,value:ema9||currentPrice});
      ema21SeriesRef.current.update({time:now,value:ema21||currentPrice});
    }catch{}
  },[ema9,ema21,candles.length,currentPrice]);

  // TP/SL price lines
  useEffect(()=>{
    if(!candleSeriesRef.current)return;
    try{
      if(tpLineRef.current){candleSeriesRef.current.removePriceLine(tpLineRef.current);tpLineRef.current=null;}
      if(slLineRef.current){candleSeriesRef.current.removePriceLine(slLineRef.current);slLineRef.current=null;}
      if(openTrade){
        tpLineRef.current=candleSeriesRef.current.createPriceLine({price:openTrade.tp,color:'#18d87a',lineWidth:1,lineStyle:2,axisLabelVisible:true,title:'TP'});
        slLineRef.current=candleSeriesRef.current.createPriceLine({price:openTrade.sl,color:'#ff3f63',lineWidth:1,lineStyle:2,axisLabelVisible:true,title:'SL'});
      }
    }catch{}
  },[openTrade]);

  return(
    <div style={{position:'relative',width:'100%',height:'100%'}}>
      <div ref={containerRef} style={{width:'100%',height:'100%'}}/>
      <div style={{position:'absolute',top:8,left:10,display:'flex',gap:14,fontSize:10,fontFamily:'var(--fm)',pointerEvents:'none'}}>
        <span style={{color:'#4d9fff'}}>── EMA9</span>
        <span style={{color:'#a78bfa'}}>── EMA21</span>
        {openTrade&&<span style={{color:'#18d87a'}}>── TP</span>}
        {openTrade&&<span style={{color:'#ff3f63'}}>── SL</span>}
      </div>
    </div>
  );
}
