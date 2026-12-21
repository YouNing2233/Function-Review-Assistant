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
function gcdI(a,b){
a=Math.abs(Math.round(a));
b=Math.abs(Math.round(b));
while(b){
var t=a%b;
a=b;
b=t;
}
return a||1;
}
function fracStr(r){
if(Math.abs(r)<1e-10){return'0';}
var q,p;
for(q=1;q<=12;q++){
p=Math.round(r*q);
if(Math.abs(r-p/q)<1e-6*(Math.abs(r)+1)){
if(q===1){return(''+p).split('-').join('−');}
if(p<0){return'−'+(-p)+'/'+q;}
return p+'/'+q;
}
}
return'';
}
function fmtV(v){
if(Math.abs(v)<1e-10){return'0';}
var f=fracStr(v);
if(f!==''){return f;}
var r=Math.round(v*10000)/10000;
if(Math.abs(r)<0.00005){return'0';}
return(''+r).split('-').join('−');
}
function listJoin(arr,sep){
var s='';
var i;
for(i=0;i<arr.length;i++){
s=s+(i>0?sep:'')+arr[i];
}
return s;
}
function snapRoot(r){
if(r!==r||r===Infinity||r===-Infinity){return r;}
var s=snapNum(r);
if(Math.abs(s-r)<1e-5*(Math.abs(r)+1)){return s;}
return r;
}
function polyDeriv(p){
var d=[];
var i;
if(!p||p.length<=1){return[0];}
for(i=1;i<p.length;i++){d.push(i*p[i]);}
return pZap(d);
}
function pAbs(p,x){
var v=0;
var i;
var ax=Math.abs(x);
for(i=p.length-1;i>=0;i--){
v=v*ax+Math.abs(p[i]);
}
return v;
}
function bisectPoly(p,u,v){
var fu=pEval(p,u);
var i,m,fm;
for(i=0;i<80;i++){
m=(u+v)/2;
if(m===u||m===v){break;}
fm=pEval(p,m);
if(fm===0){return m;}
if(fu*fm<0){
v=m;
}else{
u=m;
fu=fm;
}
}
return(u+v)/2;
}
function dedupeSorted(arr,tol){
arr.sort(function(a,b){return a-b;});
var out=[];
var i;
for(i=0;i<arr.length;i++){
if(out.length===0||Math.abs(arr[i]-out[out.length-1])>tol*(Math.abs(arr[i])+1)){
out.push(arr[i]);
}
}
return out;
}
function polyRoots(p,depth){
p=pZap(p);
var n=p.length-1;
var out=[];
var i;
if(n<=0){return out;}
if(n===1){
out.push(-p[0]/p[1]);
return out;
}
if(n===2){
var a=p[2],b=p[1],c=p[0];
var D=b*b-4*a*c;
var sc=Math.abs(a)+Math.abs(b)+Math.abs(c)+1;
if(D<-1e-9*sc*sc){return out;}
if(D<=1e-9*sc*sc){
out.push(-b/(2*a));
return out;
}
var sd=Math.sqrt(D);
out.push((-b-sd)/(2*a));
out.push((-b+sd)/(2*a));
return out;
}
if(depth>24){return out;}
var crit=dedupeSorted(polyRoots(polyDeriv(p),depth+1),1e-9);
var B=1;
for(i=0;i<n;i++){
var q=Math.abs(p[i]/p[n]);
if(q>B){B=q;}
}
B=B+1;
var pts=[-B];
for(i=0;i<crit.length;i++){pts.push(crit[i]);}
pts.push(B);
for(i=0;i<pts.length;i++){
var x=pts[i];
if(Math.abs(pEval(p,x))<=1e-8*(pAbs(p,x)+1)){
out.push(x);
}
}
for(i=0;i+1<pts.length;i++){
var u=pts[i];
var v=pts[i+1];
var fu=pEval(p,u);
var fv=pEval(p,v);
if(Math.abs(fu)<=1e-8*(pAbs(p,u)+1)){continue;}
if(Math.abs(fv)<=1e-8*(pAbs(p,v)+1)){continue;}
if(fu*fv>0){continue;}
out.push(bisectPoly(p,u,v));
}
return dedupeSorted(out,1e-7);
}
function setSteps(pg,A,B,C){
var i;
for(i=0;i<6;i++){
var k=i+1;
pg['h'+k]=i<A.length;
pg['a'+k]=i<A.length?A[i]:'';
pg['b'+k]=i<B.length?B[i]:'';
pg['c'+k]=i<C.length?C[i]:false;
}
}
function ratRep(r){
var q,p;
for(q=1;q<=12;q++){
p=Math.round(r*q);
if(Math.abs(r-p/q)<1e-6*(Math.abs(r)+1)){
var g=gcdI(p,q);
var p2=Math.round(p/g);
var q2=Math.round(q/g);
return{p:p2,q:q2,r:p2/q2};
}
}
return null;
}
function facTerm(p,q){
if(p===0){return q===1?'x':(q+'x');}
var ax=(q===1)?'x':(q+'x');
if(p>0){return'('+ax+'−'+p+')';}
return'('+ax+'+'+(-p)+')';
}
function factorPoly(P,roots){
var poly=P.slice();
var lead=P[P.length-1];
var extra=1;
var terms=[];
var counts=[];
var i,k,j;
for(i=0;i<roots.length;i++){
var rp=ratRep(roots[i]);
if(!rp){continue;}
var cnt=0;
for(k=0;k<12;k++){
if(poly.length<=1){break;}
if(Math.abs(pEval(poly,rp.r))>1e-6*(pAbs(poly,rp.r)+1)){break;}
var n=poly.length-1;
var qq=[];
for(j=0;j<n;j++){qq.push(0);}
qq[n-1]=poly[n];
for(j=n-1;j>=1;j--){qq[j-1]=poly[j]+rp.r*qq[j];}
poly=pZap(qq);
extra=extra*rp.q;
cnt++;
}
if(cnt>0){
terms.push(facTerm(rp.p,rp.q));
counts.push(cnt);
}
}
if(terms.length===0){return'';}
var coef=lead/extra;
var s='';
if(Math.abs(coef-1)>1e-6){
var cv=Math.round(coef*1000)/1000;
if(Math.abs(cv-Math.round(cv))<1e-6){cv=Math.round(cv);}
s=nStr(cv);
}
var xt=[],xc=[],ot=[],oc=[];
for(i=0;i<terms.length;i++){
if(terms[i]==='x'){
xt.push(terms[i]);
xc.push(counts[i]);
}else{
ot.push(terms[i]);
oc.push(counts[i]);
}
}
terms=xt.concat(ot);
counts=xc.concat(oc);
for(i=0;i<terms.length;i++){
var tm=terms[i];
var ct=counts[i];
if(ct===1){
s=s+tm;
}else if(tm==='x'){
s=s+'x'+supChar(ct);
}else if(tm.charAt(0)==='('){
s=s+tm+supChar(ct);
}else{
s=s+'('+tm+')'+supChar(ct);
}
}
if(poly.length>1){
var remLead=poly[poly.length-1];
if(Math.abs(remLead)>1e-9){
var rm=pScale(poly,1/remLead);
var rm2=[];
for(i=0;i<rm.length;i++){
var v=rm[i];
if(Math.abs(v-Math.round(v))<1e-5){v=Math.round(v);}
rm2.push(v);
}
s=s+pWrap(rm2,'',false);
}
}
return s;
}
function sqFactor(D){
var Di=Math.round(D);
if(Math.abs(D-Di)>1e-6*(Math.abs(D)+1)){return null;}
var k=1;
var i;
for(i=Math.floor(Math.sqrt(Di));i>=2;i--){
if(Di%(i*i)===0){
k=i;
break;
}
}
return{k:k,d:Di/(k*k),Di:Di};
}
function surdPair(a,b,D){
var sf=sqFactor(D);
if(!sf||sf.d===1){return'';}
var ai=Math.round(a);
var bi=Math.round(b);
if(Math.abs(a-ai)>1e-7||Math.abs(b-bi)>1e-7){return'';}
if(ai<0){
ai=-ai;
bi=-bi;
}
var nB=-bi;
var kk=sf.k;
var den=2*ai;
var g=gcdI(gcdI(nB,kk),den);
nB=nB/g;
kk=kk/g;
den=den/g;
var sq=(kk===1?'':kk)+'√'+sf.d;
if(nB===0){
return(den===1)?('±'+sq):('±'+sq+'/'+den);
}
var body=((nB<0?'−':'')+Math.abs(nB))+'±'+sq;
return(den===1)?body:('('+body+')/'+den);
}
function dWrap(v){
var s=nStr(v);
return(v<0)?('('+s+')'):s;
}
function deltaStr(a,b,c,D){
return'b²−4ac = '+dWrap(b)+'²−4·'+dWrap(a)+'·'+dWrap(c)+' = '+nStr(D);
}
function rootsTxt(rs,maxN){
var arr=[];
var i;
for(i=0;i<rs.length&&i<maxN;i++){arr.push(fmtV(rs[i]));}
var s=listJoin(arr,'，');
if(rs.length>maxN){s=s+'…';}
return s;
}
function filterRoots(roots,Q,isFrac,domInts){
var keep=[];
var drop=[];
var i;
for(i=0;i<roots.length;i++){
var r=roots[i];
if(isFrac&&Math.abs(pEval(Q,r))<=1e-6*(pAbs(Q,r)+1)){
drop.push({x:r,why:'时分母为 0'});
}else if(!inAnyInterval(domInts,r)){
drop.push({x:r,why:'不在给定定义域内'});
}else{
keep.push(r);
}
}
return{keep:keep,drop:drop};
}
function dropLine(drop){
var s='';
var i;
for(i=0;i<drop.length;i++){
s=s+(i>0?'；':'')+'x='+fmtV(drop[i].x)+' '+drop[i].why+'，舍去';
}
return s;
}
function refineMinAbs(ast,u,v){
var i,m1,m2,a1,a2;
for(i=0;i<60;i++){
m1=u+(v-u)/3;
m2=v-(v-u)/3;
a1=Math.abs(evalAst(ast,m1));
a2=Math.abs(evalAst(ast,m2));
if(a1!==a1||a2!==a2){return NaN;}
if(a1<a2){v=m2;}else{u=m1;}
}
return(u+v)/2;
}
function collectBreaks(n,out){
if(!n){return;}
if(n.t==='piece'){
var i,j;
for(i=0;i<n.br.length;i++){
for(j=0;j<n.br[i].ints.length;j++){
var iv=n.br[i].ints[j];
if(iv.lo!==-Infinity){out.push(iv.lo);}
if(iv.hi!==Infinity){out.push(iv.hi);}
}
collectBreaks(n.br[i].e,out);
}
return;
}
if(n.t==='neg'||n.t==='sqrt'||n.t==='abs'){
collectBreaks(n.a,out);
return;
}
if(n.t==='op'){
collectBreaks(n.l,out);
collectBreaks(n.r,out);
}
}
function numericZeros(ast,domInts){
var roots=[];
var wits=[];
var i,k,p;
function pushR(r){
if(r!==r||r===Infinity||r===-Infinity){return;}
var s=snapRoot(r);
var fs=evalAst(ast,s);
var use=(isDef(ast,s)&&fs===fs&&Math.abs(fs)<1e-6)?s:r;
if(!isDef(ast,use)){return;}
if(!inAnyInterval(domInts,use)){return;}
var j;
for(j=0;j<roots.length;j++){
if(Math.abs(roots[j]-use)<1e-6*(Math.abs(use)+1)){return;}
}
roots.push(use);
}
for(i=0;i<domInts.length;i++){
var it=domInts[i];
var lo=it.lo;
var hi=it.hi;
if(lo!==-Infinity&&it.lc&&isDef(ast,lo)&&Math.abs(evalAst(ast,lo))<1e-9){pushR(lo);}
if(hi!==Infinity&&hi!==lo&&it.hc&&isDef(ast,hi)&&Math.abs(evalAst(ast,hi))<1e-9){pushR(hi);}
var grid=[];
var N=100;
for(k=1;k<=N;k++){grid.push(mapT(k/(N+1),lo,hi));}
var bps=[];
collectBreaks(ast,bps);
for(k=0;k<bps.length;k++){
var bp=bps[k];
if(bp>=lo&&bp<=hi&&bp!==lo&&bp!==hi){grid.push(bp);}
}
if(lo!==-Infinity){
for(p=1;p<=8;p++){
var d1=Math.pow(10,-p)*(1+Math.abs(lo));
if(hi===Infinity||lo+d1<hi){grid.push(lo+d1);}
}
}else{
for(p=1;p<=8;p++){grid.push(-Math.pow(10,p));}
}
if(hi!==Infinity){
for(p=1;p<=8;p++){
var d2=Math.pow(10,-p)*(1+Math.abs(hi));
if(lo===-Infinity||hi-d2>lo){grid.push(hi-d2);}
}
}else{
for(p=1;p<=8;p++){grid.push(Math.pow(10,p));}
}
grid.sort(function(a,b){return a-b;});
var xs=[];
var fs=[];
for(k=0;k<grid.length;k++){
var x=grid[k];
if(xs.length>0&&Math.abs(x-xs[xs.length-1])<1e-12){continue;}
if(!isDef(ast,x)){continue;}
var v=evalAst(ast,x);
if(v===Infinity||v===-Infinity||v!==v){continue;}
xs.push(x);
fs.push(v);
}
for(k=0;k<xs.length;k++){
if(Math.abs(fs[k])<1e-11){pushR(xs[k]);}
}
for(k=1;k<xs.length;k++){
var f0=fs[k-1];
var f1=fs[k];
if(f0*f1<0){
var a=xs[k-1];
var b=xs[k];
var fa=f0;
var m,fm,t;
for(t=0;t<70;t++){
m=(a+b)/2;
if(m===a||m===b){break;}
fm=evalAst(ast,m);
if(fm!==fm||fm===Infinity||fm===-Infinity){break;}
if(fa*fm<=0){b=m;}else{a=m;fa=fm;}
}
var rr=(a+b)/2;
if(isDef(ast,rr)&&Math.abs(evalAst(ast,rr))<1e-5*(Math.abs(f0)+Math.abs(f1)+1)){
pushR(rr);
wits.push({x1:xs[k-1],x2:xs[k],f1:f0,f2:f1});
}
}
}
for(k=1;k+1<xs.length;k++){
var a0=Math.abs(fs[k-1]);
var a1=Math.abs(fs[k]);
var a2=Math.abs(fs[k+1]);
if(a1<=a0&&a1<=a2){
if(a1<1e-10){
pushR(xs[k]);
}else{
var rm=refineMinAbs(ast,xs[k-1],xs[k+1]);
if(rm===rm&&isDef(ast,rm)&&Math.abs(evalAst(ast,rm))<1e-8){pushR(rm);}
}
}
}
}
roots.sort(function(a,b){return a-b;});
return{roots:roots,wits:wits};
}
function addCheckAndEnd(pg,A,B,C,roots,ansOverride,Q,isFrac,domInts,Qstr,domShort){
var fr=filterRoots(roots,Q,isFrac,domInts);
var k=A.length+1;
if(fr.keep.length===0){
if(fr.drop.length>0){
A.push(k+' 检验 '+dropLine(fr.drop));
B.push('零点必须使 f(x) 有意义');
C.push(true);
A.push((k+1)+' 结论 在定义域内无零点');
B.push('方程的解均被舍去');
C.push(true);
pg.v1='无零点';
pg.v2='f(x)=0 的解不在定义域内';
}else{
A.push(k+' 结论 在定义域内无零点');
B.push('方程 f(x)=0 无实数解');
C.push(true);
pg.v1='无零点';
pg.v2='方程 f(x)=0 无实数解';
}
return;
}
if(fr.drop.length>0){
A.push(k+' 检验 '+dropLine(fr.drop));
B.push('保留使 f(x) 有意义的根');
C.push(true);
}else{
A.push(k+' 检验 各根均使 f(x) 有意义');
B.push(isFrac?('分母 '+shorten(Qstr,14)+' ≠ 0 ✓'):'各根均在定义域内 ✓');
C.push(true);
}
k=A.length+1;
var ans=(fr.drop.length===0&&ansOverride!=='')?ansOverride:('x = '+rootsTxt(fr.keep,4));
A.push(k+' 结论 函数的零点为 '+shorten(ans,24));
B.push('即方程 f(x)=0 在定义域内的实数根');
C.push(true);
pg.v1='零点 '+shorten(ans,20);
pg.v2='定义域 '+domShort+' 内，共 '+fr.keep.length+' 个零点';
}
export default{
data:{
expr:'',
dom:'',
par:'',
pageTitle:'零点 · 求解过程',
yourInput:'',
h1:false,h2:false,h3:false,h4:false,h5:false,h6:false,
c1:false,c2:false,c3:false,c4:false,c5:false,c6:false,
a1:'',a2:'',a3:'',a4:'',a5:'',a6:'',
b1:'',b2:'',b3:'',b4:'',b5:'',b6:'',
v1:'',
v2:''
},
onInit:function(){
var p=readParams();
var expr=(p&&p.expr!==undefined&&p.expr!==null)?(''+p.expr):(this.expr||'');
var domP=(p&&p.dom!==undefined&&p.dom!==null)?(''+p.dom):undefined;
var parText=(p&&p.par!==undefined&&p.par!==null)?(''+p.par):(this.par||'');
this.expr=expr;
this.par=parText;
this.pageTitle='零点 · 求解过程';
var A=[],B=[],C=[];
var info=splitExprDomain(expr,domP);
this.dom=(domP===undefined)?info.domText:domP;
var parsed=parseFuncText(info.expr);
if(!parsed.ast){
this.yourInput='你输入：'+shorten(expr===''?'（空）':expr,22);
A.push('1 检查输入 解析式有误：'+parsed.err);
B.push('');
C.push(false);
this.v1='无法求零点';
this.v2='返回检查解析式后再试';
setSteps(this,A,B,C);
return;
}
parsed.ast=applyParams(parsed.ast,parText).ast;
var ast=parsed.ast;
var exprTxt=astStr(ast,false);
var natInts=computeDomain(ast);
var domInts=natInts;
var domText=domainText(natInts);
var hasUser=false;
var badDom=false;
if(!info.domErr&&info.domText&&info.domInts){
if(isSubsetInts(info.domInts,natInts)){
domInts=info.domInts;
domText=info.domText;
hasUser=true;
}else{
badDom=true;
}
}
var domShort=shorten(domText,16);
this.yourInput='f(x) = '+shorten(exprTxt,18)+'　求零点';
if(natInts.length===0){
A.push('1 看定义域 解析式对任何实数都无意义');
B.push('定义域为空集，无零点可言');
C.push(true);
this.v1='无零点';
this.v2='定义域为空集 ∅';
setSteps(this,A,B,C);
return;
}
var rr=toRat(ast);
if(rr){
var P=pZap(rr.p);
var Q=pZap(rr.q);
var isFrac=(Q.length>1);
var Qstr=pStr(Q,'',false);
var Pstr=pStr(P,'',false);
if(pIsZero(P)){
if(isFrac){
A.push('1 看解析式 分子恒为 0，分式化简后为 0');
B.push('定义域 '+domShort);
C.push(true);
}else{
A.push('1 看解析式 f(x) 恒等于 0');
B.push('对定义域内任意 x 都有 f(x)=0');
C.push(true);
}
A.push('2 结论 定义域内每个 x 都是零点');
B.push('零点集就是定义域 '+domShort);
C.push(true);
this.v1='恒为零函数';
this.v2='定义域内任意 x 都是零点';
}else if(P.length===1){
A.push('1 令 f(x)=0 方程化为 '+nStr(P[0])+' = 0');
B.push('常数不为 0，等式不成立');
C.push(true);
A.push('2 结论 方程无解，函数无零点');
B.push('f(x) 在定义域内恒不为 0');
C.push(true);
this.v1='无零点';
this.v2='f(x)=0 无实数解';
}else if(P.length===2){
var r0=snapRoot(-P[0]/P[1]);
var rTxt=fmtV(r0);
if(isFrac){
A.push('1 令 f(x)=0 分式为零 ⇔ 分子为 0');
B.push(Pstr+' = 0，且 '+shorten(Qstr,14)+' ≠ 0');
C.push(true);
}else{
A.push('1 令 f(x)=0 得方程 '+Pstr+' = 0');
B.push('一次方程，移项求解');
C.push(true);
}
A.push('2 求解 由 '+Pstr+' = 0 得 x = '+rTxt);
B.push('系数化为 1');
C.push(true);
addCheckAndEnd(this,A,B,C,[r0],'',Q,isFrac,domInts,Qstr,domShort);
}else if(P.length===3){
var a=P[2],b=P[1],c=P[0];
var D=b*b-4*a*c;
var sc=Math.abs(a)+Math.abs(b)+Math.abs(c)+1;
A.push('1 令 f(x)=0 '+(isFrac?'分式为零 ⇔ 分子为 0':('得方程 '+Pstr+' = 0')));
B.push(isFrac?('分子 '+shorten(Pstr,16)+' = 0，且分母 ≠ 0'):'一元二次方程，用求根公式');
C.push(true);
if(D<-1e-9*sc*sc){
A.push('2 算判别式 Δ '+deltaStr(a,b,c,D));
B.push('Δ < 0，方程无实数解');
C.push(true);
A.push('3 结论 函数无零点');
B.push('f(x) 的图象与 x 轴无交点');
C.push(true);
this.v1='无零点';
this.v2='Δ < 0，方程无实数解';
}else if(D<=1e-9*sc*sc){
var rq=snapRoot(-b/(2*a));
var fac0=factorPoly(P,[rq]);
A.push('2 算判别式 Δ '+deltaStr(a,b,c,D));
B.push('Δ = 0，方程有两个相等实根');
C.push(true);
A.push('3 求解 '+(fac0!==''?('因式分解 '+fac0+' = 0'):('x = −b/(2a) = '+fmtV(rq))));
B.push('得 x = '+fmtV(rq));
C.push(true);
addCheckAndEnd(this,A,B,C,[rq],'x = '+fmtV(rq),Q,isFrac,domInts,Qstr,domShort);
}else{
var sf=sqFactor(D);
var pairTxt=surdPair(a,b,D);
var sd=Math.sqrt(D);
var r1=snapRoot((-b-sd)/(2*a));
var r2=snapRoot((-b+sd)/(2*a));
if(r1>r2){
var tmp=r1;
r1=r2;
r2=tmp;
}
var roots=dedupeSorted([r1,r2],1e-7);
A.push('2 算判别式 Δ '+deltaStr(a,b,c,D));
B.push('Δ > 0，方程有两个不等实根');
C.push(true);
var facTxt=(sf&&sf.d===1)?factorPoly(P,roots):'';
var rsTxt=rootsTxt(roots,3);
if(pairTxt!==''){
A.push('3 求根公式 x = (−b±√Δ)/(2a) = '+pairTxt);
B.push('化简 √'+nStr(sf.Di)+' 后得此式');
}else if(facTxt!==''){
A.push('3 因式分解 '+facTxt+' = 0');
B.push('解得 x = '+rsTxt);
}else{
A.push('3 求解 由求根公式得 x = '+rsTxt);
B.push('Δ 为完全平方数，两根为有理数');
}
C.push(true);
var ansOv=(pairTxt!=='')?('x = '+pairTxt):'';
addCheckAndEnd(this,A,B,C,roots,ansOv,Q,isFrac,domInts,Qstr,domShort);
}
}else{
A.push('1 令 f(x)=0 '+(isFrac?'分式为零 ⇔ 分子为 0':('得方程 '+shorten(Pstr,20)+' = 0')));
B.push(isFrac?('分子 '+shorten(Pstr,18)+' = 0，且分母 ≠ 0'):'高次方程：先试有理根，再数值逼近');
C.push(true);
var pr=polyRoots(P,0);
var i;
for(i=0;i<pr.length;i++){pr[i]=snapRoot(pr[i]);}
pr=dedupeSorted(pr,1e-7);
var facTxt2=factorPoly(P,pr);
if(facTxt2.length>34){facTxt2='';}
if(pr.length===0){
A.push('2 求解 方程无实数根');
B.push('求根与数值扫描均未发现实根');
}else if(facTxt2!==''){
A.push('2 因式分解 '+facTxt2+' = 0');
B.push('试有理根后用因式除法降次');
}else{
A.push('2 求解 试有理根后用数值法求实根');
B.push('在根的存在区间内二分逼近');
}
C.push(true);
A.push('3 得实根 x = '+rootsTxt(pr,4));
B.push(pr.length===0?'方程无实数解':('共 '+pr.length+' 个实根'));
C.push(true);
addCheckAndEnd(this,A,B,C,pr,'',Q,isFrac,domInts,Qstr,domShort);
}
}else{
var nz=numericZeros(ast,domInts);
A.push('1 令 f(x)=0 在定义域 '+domShort+' 内解方程');
B.push('解析式含根式/绝对值/分段：零点存在定理 + 二分法');
C.push(true);
if(nz.roots.length===0){
A.push('2 试值 在定义域内按序取点计算 f(x)');
B.push('未见变号区间，也未见 f(x)=0 的点');
C.push(true);
A.push('3 结论 在定义域内无零点（数值判定）');
B.push('可再用零点存在定理验证');
C.push(true);
this.v1='无零点';
this.v2='定义域 '+domShort+' 内未发现实根';
}else{
var k2=2;
if(nz.wits.length>0){
var w0=nz.wits[0];
A.push('2 定号 f('+fmtV(w0.x1)+')='+fmtV(w0.f1)+'，f('+fmtV(w0.x2)+')='+fmtV(w0.f2));
B.push('异号 ⇒ 在 ('+fmtV(w0.x1)+', '+fmtV(w0.x2)+') 内有零点');
C.push(true);
}else{
A.push('2 试值 扫描发现使 f(x) 接近 0 的点');
B.push('在该点附近缩小范围逼近零点');
C.push(true);
}
k2=A.length+1;
var rFirst=nz.roots[0];
var isClean=(fracStr(rFirst)!=='')&&(Math.abs(evalAst(ast,rFirst))<1e-7);
var appr=isClean?'x = ':'x ≈ ';
A.push(k2+' 二分法 不断取中点缩小区间，得 '+appr+rootsTxt(nz.roots,3));
B.push('f('+fmtV(rFirst)+') = '+fmtV(evalAst(ast,rFirst)));
C.push(true);
A.push((k2+1)+' 结论 函数的零点为 '+appr+rootsTxt(nz.roots,3));
B.push('数值解，误差 < 10⁻⁶');
C.push(true);
this.v1='零点 '+appr+shorten(rootsTxt(nz.roots,2),16);
this.v2='零点存在定理 + 二分法（数值解）';
}
}
setSteps(this,A,B,C);
},
onBack:function(){
router.replace({uri:'pages/result/result',params:{expr:this.expr,dom:this.dom,par:this.par}});
}
};
