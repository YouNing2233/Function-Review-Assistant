import router from'@system.router';
function normalizeExpr(expr){
var s=expr?(''+expr):'';
s=s.split(' ').join('').split('\n').join('').split('\r').join('').split('\t').join('');
s=s.split('（').join('(').split('）').join(')').split('［').join('[').split('］').join(']');
s=s.split('｛').join('{').split('｝').join('}').split('；').join(';').split('，').join(',').split('．').join('.');
s=s.split('｜').join('|');
s=s.split('≥').join('>=').split('≤').join('<=').split('＞').join('>').split('＜').join('<').split('＝').join('=');
s=s.split('−').join('-').split('–').join('-').split('—').join('-');
s=s.split('×').join('*').split('·').join('*').split('÷').join('/').split('／').join('/');
s=s.split('²').join('^2').split('³').join('^3');
s=s.split('**').join('^');
s=s.split('√（').join('√(');
if(s.indexOf('f(x)=')===0){s=s.slice(5);}
if(s.indexOf('F(x)=')===0){s=s.slice(5);}
if(s.indexOf('y=')===0){s=s.slice(2);}
if(s.indexOf('Y=')===0){s=s.slice(2);}
return s;
}
function parseBound(s){
var t=(''+s).split(' ').join('').split('−').join('-');
if(t==='∞'||t==='+∞'||t==='inf'||t==='+inf'||t==='INF'){return Infinity;}
if(t==='-∞'||t==='-inf'||t==='-INF'){return-Infinity;}
if(t===''){return NaN;}
var v=+t;
return v;
}
function parseIntervals(d){
if(!d){return null;}
if(d==='R'||d==='r'){
return[{lo:-Infinity,hi:Infinity,lc:false,hc:false}];
}
var parts=d.split('∪');
var out=[];
var i=0;
for(i=0;i<parts.length;i++){
var p=parts[i];
if(p.length<5){return null;}
var c0=p.charAt(0);
var c1=p.charAt(p.length-1);
if((c0!=='('&&c0!=='[')||(c1!==')'&&c1!==']')){return null;}
var inner=p.substring(1,p.length-1);
var ci=inner.indexOf(',');
if(ci<=0||ci>=inner.length-1){return null;}
var loS=inner.substring(0,ci);
var hiS=inner.substring(ci+1);
if(hiS.indexOf(',')>=0||loS.indexOf(',')>=0){return null;}
var lo=parseBound(loS);
var hi=parseBound(hiS);
if(lo!==lo||hi!==hi){return null;}
if(lo===Infinity||hi===-Infinity||lo>=hi){return null;}
var lc=(c0==='[');
var hc=(c1===']');
if(lo===-Infinity){lc=false;}
if(hi===Infinity){hc=false;}
out.push({lo:lo,hi:hi,lc:lc,hc:hc});
}
return out.length>0?out:null;
}
function splitExprDomain(expr,domParam){
var s=normalizeExpr(expr);
var legacy={expr:s,domText:'',domInts:null};
var i;
for(i=1;i<s.length;i++){
var c=s.charAt(i);
if(c==='('||c==='['){
var rest=s.substring(i);
var ints=parseIntervals(rest);
if(ints){
var left=s.substring(0,i);
if(left!==''){
legacy={expr:left,domText:rest,domInts:ints};
break;
}
}
}
if(c==='∈'){
var l=s.substring(0,i);
var r=s.substring(i+1);
var ints2=parseIntervals(r);
if(ints2&&l!==''){
legacy={expr:l,domText:r,domInts:ints2};
break;
}
}
}
if(domParam!==undefined&&domParam!==null){
var dt=strTrim(''+domParam);
if(dt===''){
return{expr:legacy.expr,domText:'',domInts:null,domErr:''};
}
var ui=parseUserDomain(dt);
if(!ui){
return{expr:legacy.expr,domText:dt,domInts:null,domErr:'定义域写法有误：'+dt};
}
return{expr:legacy.expr,domText:domainText(ui),domInts:ui,domErr:''};
}
return{expr:legacy.expr,domText:legacy.domText,domInts:legacy.domInts,domErr:''};
}
function parseUserDomain(d){
var s=normalizeExpr(d);
if(!s){return null;}
if(s==='R'||s==='r'){return[{lo:-Infinity,hi:Infinity,lc:false,hc:false}];}
if(s.indexOf('x∈')===0){s=s.substring(2);}
var ints=parseIntervals(s);
if(ints){return ints;}
var pi=parseCondText(s);
if(pi&&pi.ints){return pi.ints;}
return null;
}
function tokenize(s){
var toks=[];
var i=0;
var n=s.length;
while(i<n){
var c=s.charAt(i);
if(c===' '){i++;continue;}
if((c>='0'&&c<='9')||c==='.'){
var j=i;
var dot=0;
while(j<n){
var d=s.charAt(j);
if(d>='0'&&d<='9'){j++;}
else if(d==='.'&&dot===0){dot=1;j++;}
else{break;}
}
var num=+s.substring(i,j);
if(num!==num){return{err:'数字写法有误'};}
toks.push({t:'num',v:num});
i=j;
continue;
}
if(c==='x'||c==='X'){toks.push({t:'x'});i++;continue;}
if((c>='a'&&c<='z')||(c>='A'&&c<='Z')){
var lc=c.toLowerCase();
if(lc==='a'&&i+2<n){
var w=s.substring(i,i+3).toLowerCase();
if(w==='abs'){toks.push({t:'absfn'});i+=3;continue;}
}
toks.push({t:'par',name:lc});
i++;
continue;
}
if(c==='|'){toks.push({t:'|'});i++;continue;}
if(c==='+'||c==='-'||c==='*'||c==='/'||c==='^'||c==='('||c===')'||c==='√'){
toks.push({t:c});
i++;
continue;
}
return{err:'不支持的符号「'+c+'」'};
}
return{toks:toks};
}
function pPeek(p){
if(p.pos<p.toks.length){return p.toks[p.pos];}
return null;
}
function pNext(p){
var t=p.toks[p.pos];
p.pos++;
return t;
}
function pStartsPrimary(t){
if(!t){return false;}
return t.t==='num'||t.t==='x'||t.t==='('||t.t==='√'||t.t==='|'||t.t==='par'||t.t==='absfn';
}
function pExpr(p){
var node=pTerm(p);
if(!node){return null;}
while(true){
var t=pPeek(p);
if(t&&(t.t==='+'||t.t==='-')){
pNext(p);
var r=pTerm(p);
if(!r){return null;}
node={t:'op',op:t.t,l:node,r:r};
}else{
break;
}
}
return node;
}
function pTerm(p){
var node=pUnary(p);
if(!node){return null;}
while(true){
var t=pPeek(p);
if(t&&(t.t==='*'||t.t==='/')){
pNext(p);
var r=pUnary(p);
if(!r){return null;}
node={t:'op',op:t.t,l:node,r:r};
}else if(t&&pStartsPrimary(t)&&!(t.t==='|'&&p.inBar>0)){
var r2=pUnary(p);
if(!r2){return null;}
node={t:'op',op:'*',l:node,r:r2};
}else{
break;
}
}
return node;
}
function pUnary(p){
var t=pPeek(p);
if(t&&(t.t==='-'||t.t==='+')){
pNext(p);
var a=pUnary(p);
if(!a){return null;}
if(t.t==='-'){return{t:'neg',a:a};}
return a;
}
return pPower(p);
}
function pPower(p){
var base=pAtom(p);
if(!base){return null;}
var t=pPeek(p);
if(t&&t.t==='^'){
pNext(p);
var ex=pUnary(p);
if(!ex){return null;}
return{t:'op',op:'^',l:base,r:ex};
}
return base;
}
function pAtom(p){
var t=pPeek(p);
if(!t){return null;}
if(t.t==='num'){pNext(p);return{t:'num',v:t.v};}
if(t.t==='x'){pNext(p);return{t:'x'};}
if(t.t==='par'){pNext(p);return{t:'par',name:t.name};}
if(t.t==='('){
pNext(p);
var e=pExpr(p);
if(!e){return null;}
var c=pPeek(p);
if(!c||c.t!==')'){return null;}
pNext(p);
return e;
}
if(t.t==='√'){
pNext(p);
var rad=pUnary(p);
if(!rad){return null;}
return{t:'sqrt',a:rad};
}
if(t.t==='|'){
pNext(p);
if(!p.inBar){p.inBar=0;}
p.inBar++;
var e1=pExpr(p);
p.inBar--;
if(!e1){return null;}
var bar=pPeek(p);
if(!bar||bar.t!=='|'){return null;}
pNext(p);
return{t:'abs',a:e1};
}
if(t.t==='absfn'){
pNext(p);
var lp=pPeek(p);
if(!lp||lp.t!=='('){return null;}
pNext(p);
var e2=pExpr(p);
if(!e2){return null;}
var rp=pPeek(p);
if(!rp||rp.t!==')'){return null;}
pNext(p);
return{t:'abs',a:e2};
}
return null;
}
function strTrim(s){
var a=0;
var b=s.length;
while(a<b&&s.charAt(a)===' '){a++;}
while(b>a&&s.charAt(b-1)===' '){b--;}
return s.substring(a,b);
}
function parseCondText(cond){
var c=normalizeExpr(cond);
if(c.indexOf('x')<0&&c.indexOf('X')<0){return{err:'条件中缺少 x：'+cond};}
var ix=c.indexOf('x');
if(ix<0){ix=c.indexOf('X');}
var ix2=c.indexOf('x',ix+1);
if(ix2>=0){return{err:'条件只能含一个 x：'+cond};}
ix2=c.indexOf('X',ix+1);
if(ix2>=0){return{err:'条件只能含一个 x：'+cond};}
var ii=c.indexOf('∈');
if(ii>=0){
var lx=c.substring(0,ii);
var rx=c.substring(ii+1);
if(lx!=='x'&&lx!=='X'){return{err:'条件写法有误：'+cond};}
var ints=parseIntervals(rx);
if(!ints){return{err:'区间写法有误：'+cond};}
return{ints:ints};
}
var leftS=strTrim(c.substring(0,ix));
var rightS=strTrim(c.substring(ix+1));
var cv=NaN;
var lo=-Infinity;
var hi=Infinity;
var lc=false;
var hc=false;
function constOf(s){
if(s===''){return NaN;}
return parseBound(s);
}
function opHead(s){
if(s.indexOf('<=')===0){return{op:'<=',rest:strTrim(s.substring(2))};}
if(s.indexOf('>=')===0){return{op:'>=',rest:strTrim(s.substring(2))};}
if(s.charAt(0)==='<'){return{op:'<',rest:strTrim(s.substring(1))};}
if(s.charAt(0)==='>'){return{op:'>',rest:strTrim(s.substring(1))};}
if(s.charAt(0)==='='){return{op:'=',rest:strTrim(s.substring(1))};}
return null;
}
function opTail(s){
var n=s.length;
if(n>=2&&s.substring(n-2)==='<='){return{op:'<=',rest:strTrim(s.substring(0,n-2))};}
if(n>=2&&s.substring(n-2)==='>='){return{op:'>=',rest:strTrim(s.substring(0,n-2))};}
if(s.charAt(n-1)==='<'){return{op:'<',rest:strTrim(s.substring(0,n-1))};}
if(s.charAt(n-1)==='>'){return{op:'>',rest:strTrim(s.substring(0,n-1))};}
if(s.charAt(n-1)==='='){return{op:'=',rest:strTrim(s.substring(0,n-1))};}
return null;
}
if(leftS===''&&rightS!==''){
var ph=opHead(rightS);
if(!ph){return{err:'条件写法有误：'+cond};}
cv=constOf(ph.rest);
if(cv!==cv){return{err:'条件端点有误：'+cond};}
if(ph.op==='<='){hi=cv;hc=true;}
else if(ph.op==='<'){hi=cv;hc=false;}
else if(ph.op==='>='){lo=cv;lc=true;}
else if(ph.op==='>'){lo=cv;lc=false;}
else{lo=cv;hi=cv;lc=true;hc=true;}
}else if(rightS===''&&leftS!==''){
var st=opTail(leftS);
if(!st){return{err:'条件写法有误：'+cond};}
cv=constOf(st.rest);
if(cv!==cv){return{err:'条件端点有误：'+cond};}
if(st.op==='<='){lo=cv;lc=true;}
else if(st.op==='<'){lo=cv;lc=false;}
else if(st.op==='>='){hi=cv;hc=true;}
else if(st.op==='>'){hi=cv;hc=false;}
else{lo=cv;hi=cv;lc=true;hc=true;}
}else if(leftS!==''&&rightS!==''){
var st2=opTail(leftS);
var ph2=opHead(rightS);
if(!st2||!ph2){return{err:'条件写法有误：'+cond};}
if(!(st2.op==='<'||st2.op==='<=')||!(ph2.op==='<'||ph2.op==='<=')){
return{err:'双向条件写法有误：'+cond};
}
var lv=constOf(st2.rest);
var hv=constOf(ph2.rest);
if(lv!==lv||hv!==hv){return{err:'条件端点有误：'+cond};}
lo=lv;lc=(st2.op==='<=');
hi=hv;hc=(ph2.op==='<=');
}else{
return{err:'条件写法有误：'+cond};
}
if(lo===-Infinity){lc=false;}
if(hi===Infinity){hc=false;}
if(lo>hi){return{err:'条件范围为空：'+cond};}
if(lo===hi&&!(lc&&hc)){return{err:'条件范围为空：'+cond};}
if(lo===hi&&(lo===Infinity||lo===-Infinity)){return{err:'条件范围无效：'+cond};}
return{ints:[{lo:lo,hi:hi,lc:lc,hc:hc}]};
}
function condTextOf(ints){
if(!ints||ints.length===0){return'无解';}
var s='';
var i;
for(i=0;i<ints.length;i++){
var iv=ints[i];
var one;
if(iv.lo===-Infinity&&iv.hi===Infinity){one='x∈R';}
else if(iv.lo===-Infinity){one='x'+(iv.hc?'≤':'<')+fmtB(iv.hi);}
else if(iv.hi===Infinity){one='x'+(iv.lc?'≥':'>')+fmtB(iv.lo);}
else if(iv.lo===iv.hi){one='x='+fmtB(iv.lo);}
else{one=fmtB(iv.lo)+(iv.lc?'≤':'<')+'x'+(iv.hc?'≤':'<')+fmtB(iv.hi);}
s=s+(i>0?' 或 ':'')+one;
}
return s;
}
function parsePieceText(s){
var t=normalizeExpr(s);
if(t.length>0&&t.charAt(0)==='{'&&t.charAt(t.length-1)==='}'){
t=t.substring(1,t.length-1);
}
var raw=t.split(';');
var brs=[];
var k,i;
for(k=0;k<raw.length;k++){
var seg=strTrim(raw[k]);
if(seg===''){continue;}
var cond='';
var ex='';
if(seg.charAt(seg.length-1)===')'){
var depth=0;
var j=seg.length-1;
var pos=-1;
for(;j>=0;j--){
var ch=seg.charAt(j);
if(ch===')'){depth++;}
else if(ch==='('){depth--;if(depth===0){pos=j;break;}}
}
if(pos>0){
var inner=seg.substring(pos+1,seg.length-1);
if((inner.indexOf('x')>=0||inner.indexOf('X')>=0)&&
(inner.indexOf('<')>=0||inner.indexOf('>')>=0||inner.indexOf('=')>=0||inner.indexOf('∈')>=0)){
cond=inner;
ex=strTrim(seg.substring(0,pos));
}
}
}
if(cond===''){
var ci=-1;
for(i=0;i<seg.length;i++){if(seg.charAt(i)===','){ci=i;}}
if(ci>0){
var right=strTrim(seg.substring(ci+1));
if((right.indexOf('x')>=0||right.indexOf('X')>=0)&&
(right.indexOf('<')>=0||right.indexOf('>')>=0||right.indexOf('=')>=0||right.indexOf('∈')>=0)){
cond=right;
ex=strTrim(seg.substring(0,ci));
}
}
}
if(cond===''||ex===''){
return{ast:null,err:'第'+(brs.length+1)+'段缺少条件，应写成 表达式(条件)，如 x^2(x≥0); -x(x<0)'};
}
var pi=parseCondText(cond);
if(pi.err){return{ast:null,err:'第'+(brs.length+1)+'段'+pi.err};}
var pe=parseExprText(ex);
if(!pe.ast){return{ast:null,err:'第'+(brs.length+1)+'段解析式有误：'+pe.err};}
brs.push({e:pe.ast,ints:pi.ints});
}
if(brs.length===0){return{ast:null,err:'分段函数为空'};}
return{ast:{t:'piece',br:brs},err:''};
}
function parseFuncText(s){
var t=normalizeExpr(s);
if(t===''){return{ast:null,err:'解析式为空'};}
if(t.indexOf(';')>=0||t.charAt(0)==='{'||t.indexOf('<')>=0||t.indexOf('>')>=0||t.indexOf('=')>=0||t.indexOf('∈')>=0){
return parsePieceText(t);
}
return parseExprText(t);
}
function parseExprText(s){
if(!s){return{ast:null,err:'解析式为空'};}
var tk=tokenize(s);
if(tk.err){return{ast:null,err:tk.err};}
if(tk.toks.length===0){return{ast:null,err:'解析式为空'};}
var p={toks:tk.toks,pos:0};
var ast=pExpr(p);
if(!ast){return{ast:null,err:'语法有误，检查括号或运算符'};}
if(p.pos!==p.toks.length){return{ast:null,err:'语法有误，有多余字符'};}
return{ast:ast,err:''};
}
function powNum(a,b){
if(b===Math.floor(b)&&b>-60&&b<60){return Math.pow(a,b);}
if(a<0){return NaN;}
return Math.pow(a,b);
}
function evalAst(node,x,env){
if(!node){return NaN;}
if(node.t==='num'){return node.v;}
if(node.t==='x'){return x;}
if(node.t==='tv'){return NaN;}
if(node.t==='par'){
if(env&&env[node.name]!==undefined){return env[node.name];}
return NaN;
}
if(node.t==='neg'){return-evalAst(node.a,x,env);}
if(node.t==='abs'){
var av=evalAst(node.a,x,env);
if(av!==av){return NaN;}
return Math.abs(av);
}
if(node.t==='sqrt'){
var a=evalAst(node.a,x,env);
if(a<0){return NaN;}
return Math.sqrt(a);
}
if(node.t==='piece'){
var brs=node.br;
var i,j;
for(i=0;i<brs.length;i++){
var br=brs[i];
var hit=false;
for(j=0;j<br.ints.length;j++){
var iv=br.ints[j];
if((x>iv.lo||(x===iv.lo&&iv.lc))&&(x<iv.hi||(x===iv.hi&&iv.hc))){hit=true;break;}
}
if(hit){return evalAst(br.e,x,env);}
}
return NaN;
}
var l=evalAst(node.l,x,env);
var r=evalAst(node.r,x,env);
if(node.op==='+'){return l+r;}
if(node.op==='-'){return l-r;}
if(node.op==='*'){return l*r;}
if(node.op==='/'){return l/r;}
if(node.op==='^'){return powNum(l,r);}
return NaN;
}
function isDef(ast,x){
var v=evalAst(ast,x);
return(typeof v==='number')&&(v===v)&&(v!==Infinity)&&(v!==-Infinity);
}
function numStr(v){
if(v===0){return'0';}
if(v===Infinity){return'+∞';}
if(v===-Infinity){return'-∞';}
var av=v<0?-v:v;
var s;
if(av>=0.0001&&av<10000000&&v!==Math.floor(v)){
s=''+(Math.round(v*10000)/10000);
}else{
s=''+v;
}
return s.split('-').join('−');
}
function fmtB(v){
if(v===Infinity){return'+∞';}
if(v===-Infinity){return'−∞';}
return numStr(v);
}
function domainText(ints){
if(!ints||ints.length===0){return'∅';}
var i=0;
if(ints.length===1&&ints[0].lo===-Infinity&&ints[0].hi===Infinity){return'R';}
if(ints.length===2&&ints[0].lo===-Infinity&&ints[1].hi===Infinity&&
ints[0].hi===ints[1].lo&&!ints[0].hc&&!ints[1].lc){
return'{x|x≠'+fmtB(ints[0].hi)+'}';
}
var s='';
for(i=0;i<ints.length;i++){
var it=ints[i];
s=s+(it.lc?'[':'(')+fmtB(it.lo)+','+fmtB(it.hi)+(it.hc?']':')');
if(i<ints.length-1){s=s+'∪';}
}
return s;
}
function sampleValues(){
var arr=[];
var small=[0.000001,0.000002,0.000005,0.00001,0.00002,0.00005,0.0001,0.0002,0.0005,0.001,0.002,0.005,0.01,0.02,0.05];
var big=[50,100,1000,10000,1000000,1000000000];
var i,k,v;
arr.push(0);
for(i=0;i<small.length;i++){
arr.push(small[i]);
arr.push(-small[i]);
}
for(k=0;k<=400;k++){
v=k*0.05;
arr.push(v);
arr.push(-v);
}
for(i=0;i<big.length;i++){
arr.push(big[i]);
arr.push(-big[i]);
}
arr.sort(function(a,b){return a-b;});
return arr;
}
function refineBoundary(ast,u,v){
var i;
var mid;
for(i=0;i<70;i++){
mid=(u+v)/2;
if(mid===u||mid===v){break;}
if(isDef(ast,mid)){v=mid;}else{u=mid;}
}
return(u+v)/2;
}
function snapNum(b){
if(b!==b){return b;}
var best=b;
var bestQ=1000000000;
var q,p,c,err,tol;
tol=0.000001*(Math.abs(b)+1);
for(q=1;q<=12;q++){
p=Math.round(b*q);
c=p/q;
err=Math.abs(c-b);
if(err<tol&&q<bestQ){
bestQ=q;
best=c;
}
}
return best;
}
function computeDomain(ast){
var s=sampleValues();
var n=s.length;
var flags=[];
var i;
for(i=0;i<n;i++){flags.push(isDef(ast,s[i]));}
var ints=[];
i=0;
while(i<n){
if(!flags[i]){i++;continue;}
var j=i;
while(j+1<n&&flags[j+1]){j++;}
var lo,lc,hi,hc;
if(i===0){
lo=-Infinity;
lc=false;
}else{
lo=snapNum(refineBoundary(ast,s[i-1],s[i]));
lc=isDef(ast,lo);
}
if(j===n-1){
hi=Infinity;
hc=false;
}else{
hi=snapNum(refineBoundary(ast,s[j+1],s[j]));
hc=isDef(ast,hi);
}
if(lo===hi){
if(lc&&hc){ints.push({lo:lo,hi:hi,lc:true,hc:true});}
}else if(lo<hi){
ints.push({lo:lo,hi:hi,lc:lc,hc:hc});
}
i=j+1;
}
return ints;
}
function isSubsetInts(userInts,natInts){
var i=0;
var j=0;
for(i=0;i<userInts.length;i++){
var u=userInts[i];
var ok=false;
for(j=0;j<natInts.length;j++){
var n=natInts[j];
var loOk=(u.lo>n.lo)||(u.lo===n.lo&&(n.lc||!u.lc));
var hiOk=(u.hi<n.hi)||(u.hi===n.hi&&(n.hc||!u.hc));
if(loOk&&hiOk){ok=true;break;}
}
if(!ok){return false;}
}
return true;
}
function ivInDomain(domInts,lo,hi){
var i=0;
for(i=0;i<domInts.length;i++){
var it=domInts[i];
if(lo>=it.lo&&hi<=it.hi){
if(lo===it.lo&&hi===it.hi&&lo===hi){continue;}
return true;
}
}
return false;
}
function inAnyInterval(ints,x){
var i=0;
for(i=0;i<ints.length;i++){
var it=ints[i];
var loOk=(x>it.lo)||(x===it.lo&&it.lc);
var hiOk=(x<it.hi)||(x===it.hi&&it.hc);
if(loOk&&hiOk){return true;}
}
return false;
}
function mapT(t,lo,hi){
var fLo=(lo!==-Infinity);
var fHi=(hi!==Infinity);
if(fLo&&fHi){return lo+(hi-lo)*t;}
if(fLo){return lo+t/(1-t);}
if(fHi){return hi-(1-t)/t;}
return t/(1-t)-(1-t)/t;
}
function precOf(n){
if(!n){return 0;}
if(n.t==='op'){
if(n.op==='+'||n.op==='-'){return 1;}
if(n.op==='*'||n.op==='/'){return 2;}
if(n.op==='^'){return 4;}
}
if(n.t==='neg'){return 3;}
if(n.t==='sqrt'||n.t==='abs'){return 5;}
if(n.t==='piece'){return 0;}
return 6;
}
function astStr(n,neg){
if(!n){return'';}
if(n.t==='num'){return numStr(n.v);}
if(n.t==='x'){return neg?'(−x)':'x';}
if(n.t==='tv'){return't';}
if(n.t==='par'){return n.name;}
if(n.t==='neg'){
return'−'+astSub(n.a,3,neg);
}
if(n.t==='abs'){
return'|'+astStr(n.a,false)+'|';
}
if(n.t==='sqrt'){
return'√'+astSub(n.a,5,neg);
}
if(n.t==='piece'){
var ps='';
var q;
for(q=0;q<n.br.length;q++){
if(q>0){ps+='；';}
ps+=astStr(n.br[q].e,false)+'('+condTextOf(n.br[q].ints)+')';
}
return ps;
}
var p=precOf(n);
var l,r;
if(n.op==='^'){
l=astSub(n.l,6,neg);
r=astSub(n.r,5,neg);
}else if(n.op==='*'){
l=astSub(n.l,2,neg);
r=astSub(n.r,3,neg);
}else if(n.op==='/'){
l=astSub(n.l,2,neg);
r=astSub(n.r,4,neg);
}else if(n.op==='-'){
l=astSub(n.l,1,neg);
r=astSub(n.r,2,neg);
}else{
l=astSub(n.l,1,neg);
r=astSub(n.r,2,neg);
}
var opTxt=n.op;
if(n.op==='*'){opTxt='·';}
if(n.op==='-'){opTxt='−';}
return l+opTxt+r;
}
function astSub(c,minPrec,neg){
var cprec=precOf(c);
var s=astStr(c,neg);
if(cprec<minPrec){return'('+s+')';}
return s;
}
function shorten(s,n){
if(!s){return'';}
if(s.length<=n){return s;}
return s.slice(0,n-1)+'…';
}
function readParams(){
if(typeof router.getParams==='function'){
try{
return router.getParams();
}catch(e){
return null;
}
}
return null;
}
function collectParams(n,out){
if(!out){out=[];}
if(!n){return out;}
if(n.t==='par'){
if(out.indexOf(n.name)<0){out.push(n.name);}
return out;
}
if(n.t==='neg'||n.t==='sqrt'||n.t==='abs'){
return collectParams(n.a,out);
}
if(n.t==='piece'){
var i;
for(i=0;i<n.br.length;i++){collectParams(n.br[i].e,out);}
return out;
}
if(n.t==='op'){
collectParams(n.l,out);
collectParams(n.r,out);
}
return out;
}
function parseParamEnv(text){
var env={};
var s=normalizeExpr(text);
if(!s){return env;}
var parts=s.split(',');
var i;
for(i=0;i<parts.length;i++){
var seg=strTrim(parts[i]);
if(seg===''){continue;}
var eq=seg.indexOf('=');
if(eq<=0){continue;}
var name=strTrim(seg.substring(0,eq)).toLowerCase();
var valTxt=strTrim(seg.substring(eq+1));
if(name.length!==1||name<'a'||name>'z'||name==='x'){continue;}
var pe=parseExprText(valTxt);
if(!pe.ast){continue;}
var val=evalAst(pe.ast,0,{});
if(val===val&&val!==Infinity&&val!==-Infinity){env[name]=val;}
}
return env;
}
function bindAst(n,env){
if(!n){return n;}
if(n.t==='par'){
var v=1;
if(env&&env[n.name]!==undefined){v=env[n.name];}
return{t:'num',v:v};
}
if(n.t==='neg'||n.t==='sqrt'||n.t==='abs'){
return{t:n.t,a:bindAst(n.a,env)};
}
if(n.t==='piece'){
var brs=[];
var i;
for(i=0;i<n.br.length;i++){
brs.push({e:bindAst(n.br[i].e,env),ints:n.br[i].ints});
}
return{t:'piece',br:brs};
}
if(n.t==='op'){
return{t:'op',op:n.op,l:bindAst(n.l,env),r:bindAst(n.r,env)};
}
return n;
}
function applyParams(ast,text){
var names=collectParams(ast,[]);
var env=parseParamEnv(text);
var defs=[];
var i;
for(i=0;i<names.length;i++){
if(env[names[i]]===undefined){
env[names[i]]=1;
defs.push(names[i]);
}
}
return{ast:bindAst(ast,env),names:names,defs:defs,env:env};
}
function astHas(n,tp){
if(!n){return false;}
if(n.t===tp){return true;}
if(n.t==='neg'||n.t==='sqrt'||n.t==='abs'){return astHas(n.a,tp);}
if(n.t==='piece'){
var i;
for(i=0;i<n.br.length;i++){if(astHas(n.br[i].e,tp)){return true;}}
return false;
}
if(n.t==='op'){return astHas(n.l,tp)||astHas(n.r,tp);}
return false;
}
function hasVarNode(n){
if(!n){return false;}
if(n.t==='x'){return true;}
if(n.t==='num'||n.t==='par'||n.t==='tv'){return false;}
if(n.t==='neg'||n.t==='sqrt'||n.t==='abs'){return hasVarNode(n.a);}
if(n.t==='piece'){
var i;
for(i=0;i<n.br.length;i++){if(hasVarNode(n.br[i].e)){return true;}}
return false;
}
return hasVarNode(n.l)||hasVarNode(n.r);
}
function pZap(p){
var r=[];
var i;
for(i=0;i<p.length;i++){
var v=p[i];
if(Math.abs(v)<1e-9){v=0;}
r.push(v);
}
while(r.length>1&&r[r.length-1]===0){r.pop();}
return r;
}
function pAdd(a,b){
var n=Math.max(a.length,b.length);
var r=[];
var i;
for(i=0;i<n;i++){
r.push((i<a.length?a[i]:0)+(i<b.length?b[i]:0));
}
return pZap(r);
}
function pSub(a,b){
var n=Math.max(a.length,b.length);
var r=[];
var i;
for(i=0;i<n;i++){
r.push((i<a.length?a[i]:0)-(i<b.length?b[i]:0));
}
return pZap(r);
}
function pMul(a,b){
var r=[];
var i,j;
for(i=0;i<a.length+b.length-1;i++){r.push(0);}
for(i=0;i<a.length;i++){
if(a[i]===0){continue;}
for(j=0;j<b.length;j++){r[i+j]=r[i+j]+a[i]*b[j];}
}
return pZap(r);
}
function pScale(a,k){
var r=[];
var i;
for(i=0;i<a.length;i++){r.push(a[i]*k);}
return pZap(r);
}
function pPow(a,n){
var r=[1];
var i;
for(i=0;i<n;i++){r=pMul(r,a);}
return r;
}
function pIsZero(a){
var r=pZap(a);
return r.length===1&&r[0]===0;
}
function pEval(a,x){
var v=0;
var i;
for(i=a.length-1;i>=0;i--){v=v*x+a[i];}
return v;
}
function toRat(n){
if(!n){return null;}
if(n.t==='num'){return{p:[n.v],q:[1]};}
if(n.t==='x'){return{p:[0,1],q:[1]};}
if(n.t==='neg'){
var a0=toRat(n.a);
if(!a0){return null;}
return{p:pScale(a0.p,-1),q:a0.q};
}
if(n.t==='sqrt'){
if(hasVarNode(n.a)){return null;}
var cv=evalAst(n.a,0);
if(!(cv>=0)){return null;}
return{p:[Math.sqrt(cv)],q:[1]};
}
var A=toRat(n.l);
if(!A){return null;}
var B=toRat(n.r);
if(!B){return null;}
if(n.op==='+'){return{p:pAdd(pMul(A.p,B.q),pMul(B.p,A.q)),q:pMul(A.q,B.q)};}
if(n.op==='-'){return{p:pSub(pMul(A.p,B.q),pMul(B.p,A.q)),q:pMul(A.q,B.q)};}
if(n.op==='*'){return{p:pMul(A.p,B.p),q:pMul(A.q,B.q)};}
if(n.op==='/'){
if(pIsZero(B.p)){return null;}
return{p:pMul(A.p,B.q),q:pMul(A.q,B.p)};
}
if(n.op==='^'){
if(hasVarNode(n.r)){return null;}
var ev=evalAst(n.r,0);
if(ev!==ev||ev===Infinity||ev===-Infinity){return null;}
var er=Math.round(ev);
if(Math.abs(ev-er)>1e-9||er>8||er<-8){return null;}
if(pIsZero(A.p)){return{p:[0],q:[1]};}
if(er>=0){return{p:pPow(A.p,er),q:pPow(A.q,er)};}
if(pIsZero(A.q)){return null;}
return{p:pPow(A.q,-er),q:pPow(A.p,-er)};
}
return null;
}
function nStr(v){
var r=Math.round(v*10000)/10000;
if(Math.abs(r)<0.00005){return'0';}
return(''+r).split('-').join('−');
}
function eqNum(a,b){
return Math.abs(a-b)<0.000001*(Math.abs(a)+Math.abs(b)+1);
}
function supChar(k){
if(k===2){return'²';}
if(k===3){return'³';}
if(k===4){return'⁴';}
if(k===5){return'⁵';}
if(k===6){return'⁶';}
return'^'+k;
}
function xPow(k,sub,sq){
if(k===0){return'';}
if(!sq){return'x'+sub+(k===1?'':supChar(k));}
var w=Math.floor(k/2);
var h=k%2;
var s='';
if(w>0){s='x'+sub+(w===1?'':supChar(w));}
if(h===1){s=s+'√x'+sub;}
return s;
}
function pMulti(p){
var n=0;
var i;
for(i=0;i<p.length;i++){
if(Math.abs(p[i])>1e-8){n++;}
}
return n>1;
}
function pStr(p,sub,sq){
var s='';
var first=true;
var i;
for(i=p.length-1;i>=0;i--){
var c=p[i];
if(Math.abs(c)<1e-8){continue;}
var co=nStr(Math.abs(c));
var v=xPow(i,sub,sq);
var body;
if(v===''){body=co;}
else if(co==='1'){body=v;}
else{body=co+v;}
if(first){
s=(c<0?'−':'')+body;
first=false;
}else{
s=s+(c<0?'−':'+')+body;
}
}
return first?'0':s;
}
function pWrap(p,sub,sq){
var s=pStr(p,sub,sq);
return pMulti(p)?'('+s+')':s;
}
function substX(n,rep){
if(!n){return n;}
if(n.t==='x'){return rep;}
if(n.t==='neg'||n.t==='sqrt'||n.t==='abs'){
return{t:n.t,a:substX(n.a,rep)};
}
if(n.t==='op'){
return{t:'op',op:n.op,l:substX(n.l,rep),r:substX(n.r,rep)};
}
return n;
}
function pNegX(P){
var r=[];
var i;
for(i=0;i<P.length;i++){
r.push(i%2===1?-P[i]:P[i]);
}
return pZap(r);
}
function isNearInt(v){
return Math.abs(v-Math.round(v))<1e-7;
}
function gcdNum(a,b){
a=Math.abs(Math.round(a));
b=Math.abs(Math.round(b));
while(b){
var t=a%b;
a=b;
b=t;
}
return a||1;
}
function ratReduce(P,Q){
P=pZap(P);
Q=pZap(Q);
if(Q.length>0&&Q[Q.length-1]<0){
P=pScale(P,-1);
Q=pScale(Q,-1);
}
var allInt=true;
var i;
for(i=0;i<P.length;i++){
if(!isNearInt(P[i])){allInt=false;break;}
}
if(allInt){
for(i=0;i<Q.length;i++){
if(!isNearInt(Q[i])){allInt=false;break;}
}
}
if(allInt){
var g=0;
for(i=0;i<P.length;i++){
var pv=Math.round(P[i]);
if(pv!==0){g=gcdNum(g,Math.abs(pv));}
}
for(i=0;i<Q.length;i++){
var qv=Math.round(Q[i]);
if(qv!==0){g=gcdNum(g,Math.abs(qv));}
}
if(g>1){
P=pScale(P,1/g);
Q=pScale(Q,1/g);
}
}
return{p:P,q:Q};
}
function ratToTxt(rr){
var r=ratReduce(rr.p,rr.q);
var P=r.p;
var Q=r.q;
if(P.length===1&&Math.abs(P[0])<1e-9){return'0';}
var ps=pStr(P,'',false);
if(Q.length===1){
var qc=Q[0];
if(Math.abs(qc-1)<1e-9){return ps;}
var pb=pMulti(P)?'('+ps+')':ps;
return pb+'/'+nStr(qc);
}
var qs=pStr(Q,'',false);
var p2=pMulti(P)?'('+ps+')':ps;
var q2=(Q.length>1)?'('+qs+')':qs;
return p2+'/'+q2;
}
function wrapMath(s,maxLen){
var lines=[];
var cur='';
var i;
for(i=0;i<s.length;i++){
var ch=s.charAt(i);
if(cur.length>=maxLen&&(ch==='+'||ch==='−')){
lines.push(cur);
cur=ch;
}else{
cur+=ch;
}
}
if(cur!==''){lines.push(cur);}
if(lines.length===0){lines.push('0');}
return lines;
}
function substPoly(R,a,b,d){
var out=[0];
var k,j;
for(k=0;k<R.length;k++){
var c=R[k];
if(Math.abs(c)<1e-12){continue;}
var powA=Math.pow(a,d-k);
var comb=1;
for(j=0;j<=k;j++){
if(j>0){comb=comb*(k-j+1)/j;}
var coeff=c*comb*Math.pow(-b,k-j)*powA;
if(out.length<=j){
while(out.length<=j){out.push(0);}
}
out[j]+=coeff;
}
}
return pZap(out);
}
function linCoef(n){
if(!n){return null;}
if(n.t==='num'){return{a:0,b:n.v};}
if(n.t==='x'){return{a:1,b:0};}
if(n.t==='neg'){
var u=linCoef(n.a);
if(!u){return null;}
return{a:-u.a,b:-u.b};
}
if(n.t==='op'){
if(n.op==='+'){
var A1=linCoef(n.l);
var B1=linCoef(n.r);
if(!A1||!B1){return null;}
return{a:A1.a+B1.a,b:A1.b+B1.b};
}
if(n.op==='-'){
var A2=linCoef(n.l);
var B2=linCoef(n.r);
if(!A2||!B2){return null;}
return{a:A2.a-B2.a,b:A2.b-B2.b};
}
if(n.op==='*'){
var A3=linCoef(n.l);
var B3=linCoef(n.r);
if(!A3||!B3){return null;}
if(Math.abs(A3.a)<1e-12){
return{a:A3.b*B3.a,b:A3.b*B3.b};
}
if(Math.abs(B3.a)<1e-12){
return{a:B3.b*A3.a,b:B3.b*A3.b};
}
return null;
}
if(n.op==='/'){
var A4=linCoef(n.l);
var B4=linCoef(n.r);
if(!A4||!B4){return null;}
if(Math.abs(B4.a)>1e-12||Math.abs(B4.b)<1e-12){return null;}
return{a:A4.a/B4.b,b:A4.b/B4.b};
}
if(n.op==='^'){
var A5=linCoef(n.l);
var B5=linCoef(n.r);
if(!A5||!B5){return null;}
if(Math.abs(B5.a)>1e-12){return null;}
var ev=Math.round(B5.b);
if(Math.abs(ev-B5.b)>1e-9||ev<0||ev>2){return null;}
if(ev===0){return{a:0,b:1};}
if(ev===1){return A5;}
if(Math.abs(A5.a)<1e-12){return{a:0,b:A5.b*A5.b};}
return null;
}
}
return null;
}
function linInvTxt(a,b){
var A=1/a;
var B=-b/a;
var q;
for(q=1;q<=12;q++){
var Ai=A*q;
var Bi=B*q;
if(isNearInt(Ai)&&isNearInt(Bi)){
Ai=Math.round(Ai);
Bi=Math.round(Bi);
if(Ai===0){return nStr(Bi/q);}
var body;
if(Ai===1){body='t';}
else if(Ai===-1){body='−t';}
else{body=nStr(Ai)+'t';}
if(Bi!==0){
body+=(Bi>0?'+':'−')+nStr(Math.abs(Bi));
}
if(q===1){return body;}
return'('+body+')/'+q;
}
}
return A===1?('t'+(B===0?'':(B>0?'+':'−')+nStr(Math.abs(B)))):'';
}
function buildParity(gText,isOdd,sideIdx){
var g=parseFuncText(gText);
if(!g.ast){return{err:g.err||'解析式有误'};}
if(astHas(g.ast,'piece')){
return{err:'已知段请填单一解析式（不含分段）'};
}
var ast=g.ast;
var gTxt=astStr(ast,false);
var rr=toRat(ast);
var evenMirror;
var oddMirror;
var approx=false;
if(rr){
var mp={p:pNegX(rr.p),q:pNegX(rr.q)};
evenMirror=ratToTxt(mp);
oddMirror=ratToTxt({p:pScale(mp.p,-1),q:mp.q});
}else{
var sub=substX(ast,{t:'neg',a:{t:'x'}});
evenMirror=astStr(sub,false);
oddMirror='−('+evenMirror+')';
approx=true;
}
var sides=['x>0','x<0','x≥0','x≤0'];
var sideName=sides[sideIdx];
var originPos=(sideIdx===0||sideIdx===2);
var includesZero=(sideIdx===2||sideIdx===3);
var brs=[];
if(originPos){
if(isOdd){
brs.push({e:gTxt,c:'x>0'});
brs.push({e:'0',c:'x=0'});
brs.push({e:oddMirror,c:'x<0'});
}else{
if(includesZero){
brs.push({e:gTxt,c:'x≥0'});
}else{
brs.push({e:gTxt,c:'x>0'});
}
brs.push({e:evenMirror,c:'x<0'});
}
}else{
if(isOdd){
brs.push({e:oddMirror,c:'x>0'});
brs.push({e:'0',c:'x=0'});
brs.push({e:gTxt,c:'x<0'});
}else{
if(includesZero){
brs.push({e:evenMirror,c:'x>0'});
brs.push({e:gTxt,c:'x≤0'});
}else{
brs.push({e:evenMirror,c:'x>0'});
brs.push({e:gTxt,c:'x<0'});
}
}
}
var resExpr='';
var lines=['f(x) ='];
var i;
for(i=0;i<brs.length;i++){
if(i>0){resExpr+=';';}
resExpr+=brs[i].e+'('+brs[i].c+')';
lines.push(brs[i].e+'   ('+brs[i].c+')');
}
var kindTxt=isOdd?'奇函数':'偶函数';
var gShort=shorten(gTxt,14);
var evenShort=shorten(evenMirror,14);
var oddShort=shorten(oddMirror,14);
var steps=[];
steps.push('1 R 上'+kindTxt+'；'+sideName+' 时 f(x)='+gShort);
var mirSide=originPos?'x<0':'x>0';
var negMirSide=originPos?'−x>0':'−x<0';
steps.push('2 设 '+mirSide+'，则 '+negMirSide+'；f(−x)='+evenShort);
if(isOdd){
steps.push('3 奇函数：f(x)=−f(−x)='+oddShort);
steps.push('4 定义在 R 上 ⇒ f(0)=0');
}else{
steps.push('3 偶函数：f(x)=f(−x)='+evenShort);
if(includesZero){
steps.push('4 已知段含 x=0，f(0)='+shorten(gTxt,12));
}else{
steps.push('4 偶函数且只给 '+sideName+'，f(0) 待定');
}
}
steps.push('5 综上得分段解析式');
var subTxt=kindTxt+'构造 · 共 '+brs.length+' 段';
if(approx){subTxt+=' · 保留 g(−x)';}
if(isOdd){subTxt+=' · f(0)=0';}
else if(!includesZero){subTxt+=' · f(0)待定';}
return{
resTitle:'求解析式 · 奇偶构造',
resSub:subTxt,
resLines:lines,
resSteps:steps,
resExpr:resExpr
};
}
function buildSub(innerText,rhsText){
var ia=parseFuncText(innerText);
if(!ia.ast){return{err:'内层解析式有误：'+ia.err};}
var lc=linCoef(ia.ast);
if(!lc||Math.abs(lc.a)<1e-12){
return{err:'内层 g(x) 须为一次式，如 x+1、2x−1'};
}
var ra=parseFuncText(rhsText);
if(!ra.ast){return{err:'右边解析式有误：'+ra.err};}
if(astHas(ra.ast,'piece')){
return{err:'右边暂不支持分段，请填整式或分式'};
}
var rr=toRat(ra.ast);
if(!rr){return{err:'右边暂只支持整式或分式（不含根式/绝对值）'};}
var a=lc.a;
var b=lc.b;
var d=Math.max(rr.p.length-1,rr.q.length-1);
if(d<0){d=0;}
var NP=substPoly(rr.p,a,b,d);
var NQ=substPoly(rr.q,a,b,d);
var fTxt=ratToTxt(ratReduce(NP,NQ));
var innerTxt=astStr(ia.ast,false);
var invTxt=linInvTxt(a,b);
if(invTxt===''){
return{err:'反解 x 的系数过于复杂，请换用简单一次式'};
}
var lines=['f(x) ='];
var wrapped=wrapMath(fTxt,20);
var i;
for(i=0;i<wrapped.length;i++){lines.push(wrapped[i]);}
var steps=[];
var iShort=shorten(innerTxt,12);
var invShort=shorten(invTxt,10);
steps.push('1 令 t='+iShort+'，则 x='+invShort);
steps.push('2 用 x='+invShort+' 替换右边 h(x) 中的 x');
steps.push('3 化简并换回 x：f(x)='+shorten(fTxt,16));
steps.push('4 检验：f('+shorten(innerTxt,10)+') 与原式一致');
return{
resTitle:'求解析式 · 换元法',
resSub:'换元 t='+iShort+'，x='+invShort,
resLines:lines,
resSteps:steps,
resExpr:fTxt
};
}
function pieceIntsFull(){
return[{lo:-Infinity,hi:Infinity,lc:false,hc:false}];
}
function intContains(iv,v){
if(v<iv.lo||v>iv.hi){return false;}
if(v===iv.lo&&!iv.lc){return false;}
if(v===iv.hi&&!iv.hc){return false;}
return true;
}
function pieceOverlap(A,B){
var i;
var j;
for(i=0;i<A.length;i++){
for(j=0;j<B.length;j++){
var a=A[i];
var b=B[j];
var lo=a.lo>b.lo?a.lo:b.lo;
var hi=a.hi<b.hi?a.hi:b.hi;
if(lo<hi){return true;}
if(lo===hi&&intContains(a,lo)&&intContains(b,lo)){return true;}
}
}
return false;
}
function mergeInts(list){
var arr=[];
var i;
for(i=0;i<list.length;i++){arr.push(list[i]);}
for(i=1;i<arr.length;i++){
var cur=arr[i];
var j=i-1;
while(j>=0&&(arr[j].lo>cur.lo||(arr[j].lo===cur.lo&&!arr[j].lc&&cur.lc))){
arr[j+1]=arr[j];
j--;
}
arr[j+1]=cur;
}
var out=[];
for(i=0;i<arr.length;i++){
var it=arr[i];
if(out.length===0){
out.push({lo:it.lo,hi:it.hi,lc:it.lc,hc:it.hc});
continue;
}
var last=out[out.length-1];
var join=false;
if(it.lo<last.hi){join=true;}
else if(it.lo===last.hi&&(last.hc||it.lc)){join=true;}
if(join){
if(it.hi>last.hi){last.hi=it.hi;last.hc=it.hc;}
else if(it.hi===last.hi){last.hc=last.hc||it.hc;}
}else{
out.push({lo:it.lo,hi:it.hi,lc:it.lc,hc:it.hc});
}
}
return out;
}
function pieceCondText(ints){
if(ints.length===1){return condTextOf(ints);}
return'x∈'+domainText(ints);
}
function buildPiece(segs){
var brs=[];
var allInts=[];
var i;
for(i=0;i<segs.length;i++){
var no=i+1;
var eRaw=strTrim((''+segs[i].e)||'');
var rRaw=strTrim((''+segs[i].r)||'');
if(eRaw===''&&rRaw===''){
var j;
for(j=i+1;j<segs.length;j++){
if(strTrim((''+segs[j].e)||'')!==''||strTrim((''+segs[j].r)||'')!==''){
return{err:'请按顺序填写：第'+no+'段为空'};
}
}
break;
}
if(eRaw===''){return{err:'第'+no+'段还缺解析式'};}
if(rRaw===''){return{err:'第'+no+'段还缺取值范围'};}
var pe=parseExprText(normalizeExpr(eRaw));
if(!pe.ast){return{err:'第'+no+'段解析式有误：'+pe.err};}
var nr=normalizeExpr(rRaw);
var pi;
if(nr==='R'||nr==='r'){
pi={ints:pieceIntsFull(),err:''};
}else{
pi=parseCondText(nr);
}
if(pi.err){return{err:'第'+no+'段范围有误：'+pi.err};}
var k;
for(k=0;k<brs.length;k++){
if(pieceOverlap(brs[k].ints,pi.ints)){
return{err:'第'+(k+1)+'段与第'+no+'段范围重叠'};
}
}
var eTxt=astStr(pe.ast,false);
var cTxt=pieceCondText(pi.ints);
brs.push({e:eTxt,cond:cTxt,ints:pi.ints});
for(k=0;k<pi.ints.length;k++){allInts.push(pi.ints[k]);}
}
if(brs.length===0){return{err:'请先填第1段的解析式和范围'};}
var lines=[];
var steps=[];
var exprParts=[];
for(i=0;i<brs.length;i++){
var b=brs[i];
var one=b.e+', '+b.cond;
if(one.length>24){
lines.push(b.e+',');
lines.push('  '+b.cond);
}else{
lines.push(one);
}
exprParts.push(b.e+'('+b.cond+')');
steps.push('第'+(i+1)+'段 f(x)='+shorten(b.e,11)+' ('+shorten(b.cond,10)+')');
}
steps.push('检验：各段范围互不重叠');
var domTxt=domainText(mergeInts(allInts));
steps.push('定义域 = 并集：'+domTxt);
return{
isPiece:true,
resTitle:'求解析式 · 分段函数',
resSub:'共 '+brs.length+' 段 · 定义域 '+domTxt,
resLines:lines,
resSteps:steps,
resExpr:exprParts.join(';')
};
}
function solveCut(s){
if(!s){return'';}
return s.slice(0,s.length-1);
}
export default{
data:{
pageTitle:'求解析式',
subtitle:'',
isPiece:true,
isParity:false,
isSub:false,
pieceOn:true,
pieceOff:false,
parOn:false,
parOff:true,
subOn:false,
subOff:true,
odd:true,
sideIdx:0,
parName:'奇函数',
sideName:'x>0',
gxLabel:'当 x>0 时 f(x) =',
gx:'',
hx:'',
fx:'',
e1:'',
r1:'',
e2:'',
r2:'',
e3:'',
r3:'',
hasGx:false,
gxEmpty:true,
hasHx:false,
hxEmpty:true,
hasFx:false,
fxEmpty:true,
hasE1:false,
e1Empty:true,
hasR1:false,
r1Empty:true,
hasE2:false,
e2Empty:true,
hasR2:false,
r2Empty:true,
hasE3:false,
e3Empty:true,
hasR3:false,
r3Empty:true,
focus:'e1',
gxMark:'○',
hxMark:'○',
fxMark:'○',
m1e:'●',
m1r:'○',
m2e:'○',
m2r:'○',
m3e:'○',
m3r:'○',
hasErr:false,
errText:'',
inputView:true,
hasResult:false,
isPieceRes:false,
isOtherRes:false,
brk1:false,
brk2:false,
brk3:false,
brk4:false,
brk5:false,
brk6:false,
resTitle:'',
resSub:'',
resLines:[],
resSteps:[],
resExpr:''
},
onInit:function(){
this.isPiece=true;
this.isParity=false;
this.isSub=false;
this.odd=true;
this.sideIdx=0;
this.parName='奇函数';
this.sideName='x>0';
this.gxLabel='当 x>0 时 f(x) =';
this.subtitle='填 1~3 段解析式与范围 → 答题卡格式';
this.focus='e1';
this.inputView=true;
this.hasResult=false;
this.hasErr=false;
this.isPieceRes=false;
this.isOtherRes=false;
this.refresh();
},
refresh:function(){
this.hasGx=(this.gx!=='');
this.gxEmpty=(this.gx==='');
this.hasHx=(this.hx!=='');
this.hxEmpty=(this.hx==='');
this.hasFx=(this.fx!=='');
this.fxEmpty=(this.fx==='');
this.hasE1=(this.e1!=='');
this.e1Empty=(this.e1==='');
this.hasR1=(this.r1!=='');
this.r1Empty=(this.r1==='');
this.hasE2=(this.e2!=='');
this.e2Empty=(this.e2==='');
this.hasR2=(this.r2!=='');
this.r2Empty=(this.r2==='');
this.hasE3=(this.e3!=='');
this.e3Empty=(this.e3==='');
this.hasR3=(this.r3!=='');
this.r3Empty=(this.r3==='');
var f=this.focus;
this.gxMark=(f==='gx')?'●':'○';
this.hxMark=(f==='hx')?'●':'○';
this.fxMark=(f==='fx')?'●':'○';
this.m1e=(f==='e1')?'●':'○';
this.m1r=(f==='r1')?'●':'○';
this.m2e=(f==='e2')?'●':'○';
this.m2r=(f==='r2')?'●':'○';
this.m3e=(f==='e3')?'●':'○';
this.m3r=(f==='r3')?'●':'○';
this.pieceOn=this.isPiece;
this.pieceOff=!this.isPiece;
this.parOn=this.isParity;
this.parOff=!this.isParity;
this.subOn=this.isSub;
this.subOff=!this.isSub;
},
switchPiece:function(){
this.isPiece=true;
this.isParity=false;
this.isSub=false;
this.subtitle='填 1~3 段解析式与范围 → 答题卡格式';
this.focus='e1';
this.hasResult=false;
this.inputView=true;
this.hasErr=false;
this.isPieceRes=false;
this.isOtherRes=false;
this.refresh();
},
switchParity:function(){
this.isPiece=false;
this.isParity=true;
this.isSub=false;
this.subtitle='奇偶性 + 一段解析式 → 求 f(x)';
this.focus='gx';
this.hasResult=false;
this.inputView=true;
this.hasErr=false;
this.isPieceRes=false;
this.isOtherRes=false;
this.refresh();
},
switchSub:function(){
this.isPiece=false;
this.isParity=false;
this.isSub=true;
this.subtitle='已知 f(g(x)) = h(x) → 换元求 f(x)';
this.focus='hx';
this.hasResult=false;
this.inputView=true;
this.hasErr=false;
this.isPieceRes=false;
this.isOtherRes=false;
this.refresh();
},
toggleParity:function(){
this.odd=!this.odd;
this.parName=this.odd?'奇函数':'偶函数';
this.hasErr=false;
this.refresh();
},
toggleSide:function(){
this.sideIdx=(this.sideIdx+1)%4;
var names=['x>0','x<0','x≥0','x≤0'];
this.sideName=names[this.sideIdx];
this.gxLabel='当 '+this.sideName+' 时 f(x) =';
this.hasErr=false;
this.refresh();
},
focusGx:function(){
if(!this.isParity){return;}
this.focus='gx';
this.refresh();
},
focusHx:function(){
if(!this.isSub){return;}
this.focus='hx';
this.refresh();
},
focusFx:function(){
if(!this.isSub){return;}
this.focus='fx';
this.refresh();
},
pe1:function(){this.pickSeg('e1');},
pr1:function(){this.pickSeg('r1');},
pe2:function(){this.pickSeg('e2');},
pr2:function(){this.pickSeg('r2');},
pe3:function(){this.pickSeg('e3');},
pr3:function(){this.pickSeg('r3');},
pickSeg:function(k){
if(!this.isPiece){return;}
this.focus=k;
this.refresh();
},
onKey:function(ch){
if(!ch){return;}
var f=this.focus;
if(this.isPiece){
if(f==='e1'){this.e1=this.e1+ch;}
else if(f==='r1'){this.r1=this.r1+ch;}
else if(f==='e2'){this.e2=this.e2+ch;}
else if(f==='r2'){this.r2=this.r2+ch;}
else if(f==='e3'){this.e3=this.e3+ch;}
else if(f==='r3'){this.r3=this.r3+ch;}
}else if(f==='gx'&&this.isParity){
this.gx=this.gx+ch;
}else if(f==='hx'&&this.isSub){
this.hx=this.hx+ch;
}else if(f==='fx'&&this.isSub){
this.fx=this.fx+ch;
}
this.hasErr=false;
this.refresh();
},
onBackspace:function(){
var f=this.focus;
if(this.isPiece){
if(f==='e1'){this.e1=solveCut(this.e1);}
else if(f==='r1'){this.r1=solveCut(this.r1);}
else if(f==='e2'){this.e2=solveCut(this.e2);}
else if(f==='r2'){this.r2=solveCut(this.r2);}
else if(f==='e3'){this.e3=solveCut(this.e3);}
else if(f==='r3'){this.r3=solveCut(this.r3);}
}else if(f==='gx'&&this.isParity){
this.gx=solveCut(this.gx);
}else if(f==='hx'&&this.isSub){
this.hx=solveCut(this.hx);
}else if(f==='fx'&&this.isSub){
this.fx=solveCut(this.fx);
}
this.hasErr=false;
this.refresh();
},
onClear:function(){
var f=this.focus;
if(this.isPiece){
if(f==='e1'){this.e1='';}
else if(f==='r1'){this.r1='';}
else if(f==='e2'){this.e2='';}
else if(f==='r2'){this.r2='';}
else if(f==='e3'){this.e3='';}
else if(f==='r3'){this.r3='';}
}else if(f==='gx'&&this.isParity){
this.gx='';
}else if(f==='hx'&&this.isSub){
this.hx='';
}else if(f==='fx'&&this.isSub){
this.fx='';
}
this.hasErr=false;
this.refresh();
},
onHome:function(){
router.replace({uri:'pages/home/home'});
},
onSolve:function(){
var r;
if(this.isPiece){
r=buildPiece([
{e:this.e1,r:this.r1},
{e:this.e2,r:this.r2},
{e:this.e3,r:this.r3}
]);
}else if(this.isParity){
if(this.gx===''){
this.errText='请先填已知段解析式，如 x^2+2x';
this.hasErr=true;
return;
}
r=buildParity(this.gx,this.odd,this.sideIdx);
}else{
if(this.hx===''||this.fx===''){
this.errText='请填 g(x) 与 h(x)，如 x+1 与 x^2+2x';
this.hasErr=true;
return;
}
r=buildSub(this.hx,this.fx);
}
if(r.err){
this.errText=r.err;
this.hasErr=true;
return;
}
this.hasErr=false;
this.hasResult=true;
this.inputView=false;
this.resTitle=r.resTitle;
this.resSub=r.resSub;
this.resLines=r.resLines;
this.resSteps=r.resSteps;
this.resExpr=r.resExpr||'';
this.isPieceRes=(r.isPiece===true);
this.isOtherRes=!this.isPieceRes;
if(this.isPieceRes){
var n=r.resLines.length;
this.brk1=(n===1);
this.brk2=(n===2);
this.brk3=(n===3);
this.brk4=(n===4);
this.brk5=(n===5);
this.brk6=(n>=6);
}
},
onReset:function(){
this.hasResult=false;
this.inputView=true;
this.hasErr=false;
this.refresh();
},
onAnalyze:function(){
if(this.resExpr){
router.replace({uri:'pages/result/result',params:{expr:this.resExpr,dom:'',par:''}});
}
},
k0:function(){this.onKey('0');},
k1:function(){this.onKey('1');},
k2:function(){this.onKey('2');},
k3:function(){this.onKey('3');},
k4:function(){this.onKey('4');},
k5:function(){this.onKey('5');},
k6:function(){this.onKey('6');},
k7:function(){this.onKey('7');},
k8:function(){this.onKey('8');},
k9:function(){this.onKey('9');},
kdot:function(){this.onKey('.');},
kx:function(){this.onKey('x');},
klp:function(){this.onKey('(');},
krp:function(){this.onKey(')');},
kpow:function(){this.onKey('^');},
ksqrt:function(){this.onKey('√');},
kbar:function(){this.onKey('|');},
kplus:function(){this.onKey('+');},
kminus:function(){this.onKey('−');},
kmul:function(){this.onKey('*');},
kdiv:function(){this.onKey('/');},
kcomma:function(){this.onKey(',');},
keq:function(){this.onKey('=');},
klt:function(){this.onKey('<');},
kgt:function(){this.onKey('>');},
kle:function(){this.onKey('≤');},
kge:function(){this.onKey('≥');},
kin:function(){this.onKey('∈');}
};
