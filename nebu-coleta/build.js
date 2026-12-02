const fs=require('fs');
const ex=JSON.parse(fs.readFileSync('existing.json'));
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const dg=s=>(s||'').replace(/\D/g,'');
const exPhones=new Set(ex.map(e=>dg(e.t).slice(-10)).filter(x=>x.length>=10));
const exNames=new Set(ex.map(e=>norm(e.n)+'|'+norm(e.c)));
const cities=[['Natal','RN'],['São Miguel dos Milagres','AL'],['Maceió','AL'],['Japaratinga','AL'],['João Pessoa','PB']];
const motor=/hbook|hqbeds|soufoco|omnibees|letsbook|asksuite|fastbooking|reservas|booking\.|desbravador|cmnet|hotelbeds|stays\.net|avvio|wubook/;
const tipoOf=h=>{ if(!h) return 'nenhum'; if(/instagram\./.test(h)) return 'instagram'; if(/facebook\.|fb\.com/.test(h)) return 'facebook'; if(/linktr\.ee|linktree|beacons\.ai|bio\.site/.test(h)) return 'linktree'; if(/booking\.com/.test(h)) return 'booking'; if(/google\.|business\.site|g\.page|goo\.gl/.test(h)) return 'nenhum'; if(motor.test(h)) return 'motor de reservas'; return 'proprio'; };
let n=177, read=0, rows=[], stats={};
const seenP=new Set(), seenN=new Set();
for(const [city,uf] of cities){
  const raw=JSON.parse(fs.readFileSync('raw_'+city.replace(/\W/g,'_')+'.json'));
  for(const r of raw){
    if(read>=100) break;
    if(r.err||r.nomatch||!r.h1) continue;
    const ph=dg(r.phone).replace(/^55/,'');
    const nk=norm(r.h1)+'|'+norm(city);
    if(exNames.has(nk)||seenN.has(nk)||(ph.length>=10&&(exPhones.has(ph.slice(-10))||seenP.has(ph.slice(-10))))) continue;
    seenN.add(nk); if(ph.length>=10) seenP.add(ph.slice(-10));
    read++; stats[city]=(stats[city]||0)+1;
    let host=''; try{ host=r.web?new URL(r.web).hostname.replace(/^www\./,''):''; }catch(e){}
    const tipo=tipoOf(host);
    if(tipo==='proprio') continue;
    const ddd=ph.slice(0,2), num=ph.slice(2);
    const cel=num.length===9;
    const tel=ph.length>=10?`'(${ddd}) ${num.length===9?num.slice(0,5)+'-'+num.slice(5):num.slice(0,4)+'-'+num.slice(4)}`:'';
    const nota=r.rating, av=r.reviews?parseInt(r.reviews.replace(/\./g,'')):'';
    const q=av!==''&&parseFloat(nota.replace(',','.'))>=4.0&&av>=30;
    const obs=[];
    if(ph.length<10) obs.push('sem telefone no Maps'); else if(!cel) obs.push('so telefone fixo');
    if(/google\.|business\.site|g\.page/.test(host)) obs.push('site e pagina do Google');
    if(av!==''&&av>=30&&av<=35||nota==='4,0') obs.push('nota ou avaliacoes no limite');
    if(tipo==='motor de reservas') obs.push('confirmar dominio do motor de reservas'); if(!r.addr) obs.push('endereco incompleto');
    n++;
    rows.push([`NEBU-${String(n).padStart(3,'0')}`,'2026-12-02','hotel/pousada',r.h1,city,uf,(r.addr||'').replace(/^Endereço:\s*/,'').trim(),tel,cel?'sim':'nao',cel?`https://wa.me/55${ddd}${num}`:'',nota,av,host.replace(/\.(business\.site)$/,'.$1'),tipo,q?'sim':'nao','google_maps',q&&cel?'PENDENTE':'','','',obs.join('; ')]);
  }
}
fs.writeFileSync('rows.json',JSON.stringify(rows));
console.log('lidos',read,'gravar',rows.length,'qualificados',rows.filter(r=>r[14]==='sim').length,'pendente',rows.filter(r=>r[16]==='PENDENTE').length,stats);
