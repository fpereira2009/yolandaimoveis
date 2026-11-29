export const meuDiaConfig = Object.freeze({
  levels: Object.freeze([1, 2, 3, 4, 5, 6]),
  insights: Object.freeze({ searches: 3, views: 10, contacts: 1, stock: 2 }),
  smallSample: Object.freeze({ views: 20, searches: 10 }),
  queue: Object.freeze({ desktop: 5, mobile: 3 }),
  followupDays: Object.freeze({'falou com o cliente':3,'sem resposta':1,'agendou visita':1})
});

export function readMeuDiaConfig(raw) {
  let input;
  try { input=JSON.parse(raw??'{}'); } catch { input={}; }
  const group=(name,max)=>Object.fromEntries(Object.entries(meuDiaConfig[name]).map(([key,fallback])=>{
    const value=input?.[name]?.[key];
    return [key,Number.isInteger(value)&&value>=0&&value<=max&&(name!=='queue'||value>0)?value:fallback];
  }));
  return {...meuDiaConfig,insights:group('insights',10000),smallSample:group('smallSample',10000),
    queue:group('queue',50),followupDays:group('followupDays',365)};
}
