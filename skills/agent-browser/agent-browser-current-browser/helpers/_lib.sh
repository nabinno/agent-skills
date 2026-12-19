# Shared by bundled helpers: source "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/../_lib.sh"
# cb sets CB and CB_SESSION when it runs a helper; set them yourself to run one by hand.
: "${CB:?CB env var required (path to cb)}"; : "${CB_SESSION:?CB_SESSION env var required}"
# cb eval prints JSON; strip the quotes and \n escapes for readable output.
unquote() { node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{d=d.trim();try{const v=JSON.parse(d);process.stdout.write((typeof v==="string"?v:d)+"\n")}catch(e){process.stdout.write(d+"\n")}})'; }
# jstr <string>: JSON-encode an argument for embedding in JS.
jstr() { node -e 'process.stdout.write(JSON.stringify(process.argv[1]))' "$1"; }
cbe() { "$CB" "$CB_SESSION" "$@"; }
# JS snippet defining sel(el) (short CSS selector for an element) and vis(el) (is it visible).
SEL_JS='const sel=e=>{if(e.id&&document.querySelectorAll("#"+CSS.escape(e.id)).length===1)return "#"+CSS.escape(e.id);for(const a of ["data-qa","name","aria-label","data-testid"]){const v=e.getAttribute(a);if(v&&!/[\n\r\\]/.test(v)){const s=e.tagName.toLowerCase()+"["+a+"=\""+v.replace(/"/g,"\\\"")+"\"]";if(document.querySelectorAll(s).length===1)return s}}const p=[];let n=e;while(n&&n.nodeType===1&&p.length<6){let i=1,s=n;while((s=s.previousElementSibling))if(s.tagName===n.tagName)i++;p.unshift(n.tagName.toLowerCase()+":nth-of-type("+i+")");if(n.id){p[0]="#"+CSS.escape(n.id);break}n=n.parentElement}return p.join(">")};const vis=e=>{const r=e.getBoundingClientRect();const st=getComputedStyle(e);return st.visibility!=="hidden"&&st.display!=="none"&&(r.width>0||r.height>0||e.tagName==="INPUT")};'
