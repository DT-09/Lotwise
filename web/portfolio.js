(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dateValue = (value) => { const n=Date.parse(value || ""); return Number.isFinite(n) ? n : 0; };
  const prettyDate = (value) => value ? new Date(value).toLocaleDateString() : "—";
  async function loadPortfolio() {
    const status=$("portfolio-status"), button=$("portfolio-refresh");
    if (!status || !button) return;
    const token=sessionStorage.getItem("lotwise_token") || "";
    if (!token) { status.textContent="Sign in to load account portfolio data."; return; }
    button.disabled=true; status.textContent="Loading account records…";
    try {
      const headers={Authorization:"Bearer "+token};
      const [lots,events]=await Promise.all([
        fetch("/api/lots",{headers}).then(async r=>{if(!r.ok)throw new Error("Could not load lots.");return r.json();}),
        fetch("/api/audit",{headers}).then(async r=>{if(!r.ok)throw new Error("Could not load audit events.");return r.json();})
      ]);
      const now=Date.now(), cutoff=now-30*24*60*60*1000;
      const recent=events.filter(e=>dateValue(e.created)>=cutoff);
      const review=lots.filter(l=>["review_required","on_hold"].includes(l.status));
      const missing=lots.filter(l=>Number(l.document_count||0)===0);
      const completed=lots.filter(l=>["approved_by_reviewer","rejected_by_reviewer"].includes(l.status));
      const metric=(id,value)=>{const el=$(id);if(el)el.textContent=String(value);};
      metric("portfolio-total",lots.length);
      metric("portfolio-review",review.length);
      metric("portfolio-missing",missing.length);
      metric("portfolio-completed",completed.length);
      metric("portfolio-analyses",recent.filter(e=>e.action==="analysis_completed").length);
      metric("portfolio-decisions",recent.filter(e=>e.action==="human_disposition_recorded").length);
      const groups=new Map();
      for(const lot of lots){
        const name=lot.supplier_name||"Unassigned supplier";
        const g=groups.get(name)||{name,total:0,review:0,missing:0,latest:0};
        g.total++;
        if(["review_required","on_hold"].includes(lot.status))g.review++;
        if(Number(lot.document_count||0)===0)g.missing++;
        g.latest=Math.max(g.latest,dateValue(lot.updated||lot.created));
        groups.set(name,g);
      }
      const rows=[...groups.values()].sort((a,b)=>b.review-a.review||b.total-a.total||a.name.localeCompare(b.name));
      $("portfolio-suppliers").innerHTML=rows.length?rows.map(g=>'<tr><td>'+esc(g.name)+'</td><td>'+g.total+'</td><td>'+g.review+'</td><td>'+g.missing+'</td><td>'+esc(g.latest?prettyDate(new Date(g.latest).toISOString()):"—")+'</td></tr>').join(""):'<tr><td colspan="5">No supplier records yet.</td></tr>';
      const queue=lots.filter(l=>["review_required","on_hold","new"].includes(l.status)).sort((a,b)=>dateValue(a.created)-dateValue(b.created));
      $("portfolio-queue").innerHTML=queue.length?queue.slice(0,8).map(l=>'<tr><td>'+esc(l.lot_code)+'</td><td>'+esc(l.ingredient)+'</td><td>'+esc(l.supplier_name||"—")+'</td><td>'+esc(String(l.status||"").replaceAll("_"," "))+'</td><td>'+esc(prettyDate(l.created))+'</td></tr>').join(""):'<tr><td colspan="5">No open lots. New and unresolved lots will appear here.</td></tr>';
      status.textContent="Updated "+new Date().toLocaleTimeString()+" · "+recent.length+" audit events in the last 30 days.";
    } catch(error) {
      status.textContent=error.message||"Portfolio could not be loaded.";
    } finally { button.disabled=false; }
  }
  document.addEventListener("DOMContentLoaded",()=>{
    $("portfolio-refresh")?.addEventListener("click",loadPortfolio);
    if(sessionStorage.getItem("lotwise_token"))loadPortfolio();
  });
})();
