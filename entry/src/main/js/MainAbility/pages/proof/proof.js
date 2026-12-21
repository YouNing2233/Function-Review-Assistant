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
function isSymmetric(ints){
var i=0;
var j=0;
for(i=0;i<ints.length;i++){
var a=ints[i];
var found=false;
for(j=0;j<ints.length;j++){
var b=ints[j];
if(b.lo===-a.hi&&b.hi===-a.lo&&b.lc===a.hc&&b.hc===a.lc){
found=true;
break;
}
}
if(!found){return false;}
}
return true;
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
function inOpenIv(iv,x){
if(!iv){return true;}
if(x<=iv.lo){return false;}
if(x>=iv.hi){return false;}
return true;
}
function mapT(t,lo,hi){
var fLo=(lo!==-Infinity);
var fHi=(hi!==Infinity);
if(fLo&&fHi){return lo+(hi-lo)*t;}
if(fLo){return lo+t/(1-t);}
if(fHi){return hi-(1-t)/t;}
return t/(1-t)-(1-t)/t;
}
function pickTwo(ast,iv){
var nice=[1,2,0.5,3,4,0.25,1.5,0.1,0.75,5,10,0.2,0.05,0.01,-1,-2,-0.5,-3,-4,-0.25,-1.5,-0.1,-5,-10];
var got=[];
var i;
for(i=0;i<nice.length&&got.length<2;i++){
var x=nice[i];
if(inOpenIv(iv,x)&&isDef(ast,x)){got.push(x);}
}
if(got.length>=2){
got.sort(function(a,b){return a-b;});
return[got[0],got[1]];
}
var lo=iv?iv.lo:-Infinity;
var hi=iv?iv.hi:Infinity;
var pts=[];
var xx;
for(i=1;i<=40;i++){
xx=mapT(i/41,lo,hi);
if(isDef(ast,xx)){pts.push(xx);}
}
if(pts.length>=2){
return[pts[Math.floor(pts.length/3)],pts[Math.floor(pts.length*2/3)]];
}
return null;
}
function pickOne(ast,domInts){
var nice=[1,2,0.5,0.25,1.5,0.1,3,4,-1,-2,-0.5,-0.25,-1.5,-0.1,-3,5,10,0.01,0.05];
var i,k,x,it;
for(i=0;i<nice.length;i++){
if(inAnyInterval(domInts,nice[i])&&isDef(ast,nice[i])){return nice[i];}
}
for(i=0;i<domInts.length;i++){
it=domInts[i];
for(k=1;k<=40;k++){
x=mapT(k/41,it.lo,it.hi);
if(isDef(ast,x)){return x;}
}
}
return NaN;
}
function findAsymWitness(ast,domInts){
var cands=[1,2,0.5,3,4,0.25,1.5,0.1,5,10,-1,-2,-0.5,-3,-4,-0.25,-1.5,-0.1,-5,-10];
var i,k,x,it;
for(i=0;i<cands.length;i++){
x=cands[i];
if(inAnyInterval(domInts,x)&&isDef(ast,x)&&!inAnyInterval(domInts,-x)){return x;}
}
for(i=0;i<domInts.length;i++){
it=domInts[i];
for(k=1;k<=40;k++){
x=mapT(k/41,it.lo,it.hi);
if(isDef(ast,x)&&!inAnyInterval(domInts,-x)){return x;}
}
}
return NaN;
}
function monoCheck(ast,lo,hi){
var xs=[];
var fs=[];
var bad=0;
var i;
var N=41;
var x,t;
for(i=1;i<N;i++){
t=i/N;
x=mapT(t,lo,hi);
if(!isDef(ast,x)){bad++;continue;}
xs.push(x);
fs.push(evalAst(ast,x));
}
var m=xs.length;
var res={status:'none',dir:0,bad:bad,xs:xs,fs:fs,pos:0,neg:0,zero:0};
if(m===0){return res;}
var pos=0;
var neg=0;
var zero=0;
var dir=0;
var conflict=false;
var d,sc,j,dd;
for(i=1;i<m;i++){
d=fs[i]-fs[i-1];
sc=Math.abs(fs[i])+Math.abs(fs[i-1])+1;
if(Math.abs(d)<=1e-9*sc){
zero++;
}else if(d>0){
pos++;
if(dir===-1){conflict=true;}
dir=1;
}else{
neg++;
if(dir===1){conflict=true;}
dir=-1;
}
}
if(!conflict&&dir!==0){
for(i=0;i<m;i++){
j=(i*7+13)%m;
if(j>i){
dd=fs[j]-fs[i];
sc=Math.abs(fs[j])+Math.abs(fs[i])+1;
if(Math.abs(dd)>1e-9*sc){
if(dd>0&&dir<0){conflict=true;}
if(dd<0&&dir>0){conflict=true;}
}
}
}
}
res.pos=pos;
res.neg=neg;
res.zero=zero;
if(bad>0){res.status='gap';}
else if(conflict){res.status='mixed';}
else if(dir===0){res.status='flat';}
else{res.status='ok';res.dir=dir;}
return res;
}
function parityCheck(ast,domInts){
var sym=isSymmetric(domInts);
var res={sym:sym,kind:'neither',sampleX:NaN,fx:NaN,fmx:NaN,tried:0};
if(!sym){return res;}
var cands=[1,2,3,0.5,0.25,1.5,0.75,4,10,0.1,-1,-2,-0.5,-0.25,-1.5,-3,-4,-10,-0.1];
var xs=[];
var i,k,x,xx,it;
for(i=0;i<cands.length;i++){
x=cands[i];
if(isDef(ast,x)&&isDef(ast,-x)){xs.push(x);}
}
for(i=0;i<domInts.length;i++){
it=domInts[i];
for(k=1;k<=10;k++){
xx=mapT(k/11,it.lo,it.hi);
if(xx!==0&&isDef(ast,xx)&&isDef(ast,-xx)){xs.push(xx);}
}
}
if(xs.length===0){res.kind='unknown';return res;}
var evenOk=true;
var oddOk=true;
var f1,f2,tol;
for(i=0;i<xs.length;i++){
f1=evalAst(ast,xs[i]);
f2=evalAst(ast,-xs[i]);
tol=1e-9*(Math.abs(f1)+Math.abs(f2))+1e-12;
if(Math.abs(f2-f1)>tol){evenOk=false;}
if(Math.abs(f2+f1)>tol){oddOk=false;}
}
res.tried=xs.length;
res.sampleX=xs[0];
res.fx=evalAst(ast,xs[0]);
res.fmx=evalAst(ast,-xs[0]);
if(evenOk){res.kind='even';}
else if(oddOk){res.kind='odd';}
else{res.kind='neither';}
return res;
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
function needsSqrtVar(n){
if(!n){return false;}
if(n.t==='num'||n.t==='x'){return false;}
if(n.t==='neg'){return needsSqrtVar(n.a);}
if(n.t==='sqrt'){return hasVarNode(n.a)||needsSqrtVar(n.a);}
return needsSqrtVar(n.l)||needsSqrtVar(n.r);
}
function sqrtTransform(n){
if(!n){return null;}
if(n.t==='num'){return n;}
if(n.t==='x'){return{t:'op',op:'^',l:{t:'x'},r:{t:'num',v:2}};}
if(n.t==='neg'){
var an=sqrtTransform(n.a);
if(!an){return null;}
return{t:'neg',a:an};
}
if(n.t==='sqrt'){
if(n.a.t==='x'){return{t:'x'};}
if(!hasVarNode(n.a)){
var cv=evalAst(n.a,0);
if(!(cv>=0)){return null;}
return{t:'num',v:Math.sqrt(cv)};
}
return null;
}
var l=sqrtTransform(n.l);
if(!l){return null;}
var r=sqrtTransform(n.r);
if(!r){return null;}
return{t:'op',op:n.op,l:l,r:r};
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
function diffBiv(P,Q){
var n=Math.max(P.length,Q.length);
var D=[];
var i,j;
for(i=0;i<n;i++){
var row=[];
var pi=P[i]||0;
var qi=Q[i]||0;
for(j=0;j<n;j++){
row.push(pi*(Q[j]||0)-(P[j]||0)*qi);
}
D.push(row);
}
return D;
}
function divX1MinusX2(D,n){
var q=[];
var i,j,k;
for(i=0;i<n;i++){
var row=[];
for(j=0;j<n;j++){row.push(0);}
q.push(row);
}
var d=n-1;
for(j=0;j<n;j++){q[d-1][j]=D[d][j];}
for(k=d-1;k>=1;k--){
for(j=0;j<n;j++){
var sh=(j>0)?q[k][j-1]:0;
q[k-1][j]=D[k][j]+sh;
}
}
var S=[];
for(i=0;i<d;i++){S.push(q[i]);}
if(S.length===0){S=[[0]];}
for(i=0;i<S.length;i++){
for(j=0;j<S[i].length;j++){
if(Math.abs(S[i][j])<1e-7){S[i][j]=0;}
}
}
return S;
}
function biEval(S,x1,x2){
var n=S.length;
var v=0;
var p1=1;
var i,j;
for(i=0;i<n;i++){
var row=0;
var p2=1;
for(j=0;j<n;j++){
row=row+S[i][j]*p2;
p2=p2*x2;
}
v=v+row*p1;
p1=p1*x1;
}
return v;
}
function biSign(S,aN,bN){
var pairs=[[0.2,0.5],[0.35,0.8],[0.5,0.9],[0.15,0.35],[0.6,0.75]];
var got=0;
var i;
for(i=0;i<pairs.length;i++){
var x1=mapT(pairs[i][0],aN,bN);
var x2=mapT(pairs[i][1],aN,bN);
var v=biEval(S,x1,x2);
if(v!==v||Math.abs(v)<1e-9){continue;}
var s=(v>0)?1:-1;
if(got!==0&&got!==s){return 0;}
got=s;
}
return got;
}
function biNeg(S){
var R=[];
var i,j;
for(i=0;i<S.length;i++){
var row=[];
for(j=0;j<S[i].length;j++){row.push(-S[i][j]);}
R.push(row);
}
return R;
}
function biIsConst(S){
var i,j;
for(i=0;i<S.length;i++){
for(j=0;j<S[i].length;j++){
if(i===0&&j===0){continue;}
if(Math.abs(S[i][j])>1e-7){return false;}
}
}
return true;
}
function biLead(S){
var n=S.length;
var i,j;
for(i=n-1;i>=0;i--){
for(j=n-1;j>=0;j--){
if(Math.abs(S[i][j])>1e-7){return S[i][j];}
}
}
return 0;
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
function biStr(S,sq){
var n=S.length;
var s='';
var first=true;
var i,j;
for(i=n-1;i>=0;i--){
for(j=n-1;j>=0;j--){
var c=S[i][j];
if(Math.abs(c)<1e-7){continue;}
var vs=xPow(i,'₁',sq)+xPow(j,'₂',sq);
var co=nStr(Math.abs(c));
var body;
if(vs===''){body=co;}
else if(co==='1'){body=vs;}
else{body=co+vs;}
if(first){
s=(c<0?'−':'')+body;
first=false;
}else{
s=s+(c<0?'−':'+')+body;
}
}
}
return first?'0':s;
}
function biPhrase(S,sgn,sq){
var n=S.length;
var terms=[];
var i,j;
for(i=0;i<n;i++){
for(j=0;j<n;j++){
var c=S[i][j];
if(Math.abs(c)>1e-7){terms.push([i,j,c]);}
}
}
if(terms.length===0){return'';}
if(terms.length===1&&terms[0][0]===0&&terms[0][1]===0){return'';}
var rel=(sgn>0)?'>':'<';
if(!sq){
var hasOther=false;
var k11=0;
var c00=0;
for(i=0;i<terms.length;i++){
var t=terms[i];
if(t[0]===1&&t[1]===1){k11=t[2];}
else if(t[0]===0&&t[1]===0){c00=t[2];}
else{hasOther=true;}
}
if(!hasOther&&k11!==0){
var rel2=((sgn>0)===(k11>0))?'>':'<';
return'x₁x₂'+rel2+nStr(-c00/k11);
}
var hasO2=false;
var k10=0;
var k01=0;
var d00=0;
for(i=0;i<terms.length;i++){
var u=terms[i];
if(u[0]===1&&u[1]===0){k10=u[2];}
else if(u[0]===0&&u[1]===1){k01=u[2];}
else if(u[0]===0&&u[1]===0){d00=u[2];}
else{hasO2=true;}
}
if(!hasO2&&k10!==0&&eqNum(k10,k01)){
var rel1=((sgn>0)===(k10>0))?'>':'<';
return'x₁+x₂'+rel1+nStr(-d00/k10);
}
if(terms.length===3){
var v20=0;
var v11=0;
var v02=0;
var ok3=true;
for(i=0;i<terms.length;i++){
var w=terms[i];
if(w[0]===2&&w[1]===0){v20=w[2];}
else if(w[0]===1&&w[1]===1){v11=w[2];}
else if(w[0]===0&&w[1]===2){v02=w[2];}
else{ok3=false;}
}
if(ok3&&eqNum(v20,v11)&&eqNum(v11,v02)){return'x₁²+x₁x₂+x₂²'+rel+'0';}
}
if(terms.length===2){
var p20=0;
var p02=0;
var ok2=true;
for(i=0;i<terms.length;i++){
var z=terms[i];
if(z[0]===2&&z[1]===0){p20=z[2];}
else if(z[0]===0&&z[1]===2){p02=z[2];}
else{ok2=false;}
}
if(ok2&&eqNum(p20,p02)){return'x₁²+x₂²'+rel+'0';}
}
}
var txt=biStr(S,sq);
if(txt.length>14){return'其余因式'+rel+'0';}
return txt+rel+'0';
}
function facStr(S,sq){
if(biIsConst(S)){
var k=S[0][0];
if(eqNum(k,1)){return'(x₁−x₂)';}
if(eqNum(k,-1)){return'−(x₁−x₂)';}
return nStr(k)+'(x₁−x₂)';
}
var neg=biLead(S)<0;
var S2=neg?biNeg(S):S;
return(neg?'−':'')+'(x₁−x₂)('+biStr(S2,sq)+')';
}
function denParen(s){
if(s.charAt(0)==='('){return s;}
return'('+s+')';
}
function fracAt(P,Q,sub,sq){
var ps=pWrap(P,sub,sq);
if(Q.length===1){
if(eqNum(Q[0],1)){return ps;}
return ps+'/'+nStr(Q[0]);
}
return ps+'/'+pWrap(Q,sub,sq);
}
function mulPolyStr(A,subA,B,subB,sq){
if(A.length===1&&B.length===1){return nStr(A[0]*B[0]);}
if(B.length===1){return pWrap(pScale(A,B[0]),subA,sq);}
if(A.length===1){return pWrap(pScale(B,A[0]),subB,sq);}
return pWrap(A,subA,sq)+pWrap(B,subB,sq);
}
function qDenPhrase(Q){
var nz=0;
var i;
for(i=0;i<Q.length;i++){
if(Math.abs(Q[i])>1e-7){nz++;}
}
if(nz===1){return'x₁x₂>0';}
return'分母>0';
}
function givenCompact(v){
return(''+v).split(' ').join('');
}
function givenLine(aN,bN){
var aI=(aN===-Infinity);
var bI=(bN===Infinity);
if(!aI&&!bI){return'因为 '+givenCompact(fmtB(aN))+'<x₁<x₂<'+givenCompact(fmtB(bN));}
if(!aI){return'因为 '+givenCompact(fmtB(aN))+'<x₁<x₂';}
if(!bI){return'因为 x₁<x₂<'+givenCompact(fmtB(bN));}
return'因为 x₁<x₂';
}
function witnessPair(mc,want){
var xs=mc.xs;
var fs=mc.fs;
var i;
for(i=1;i<xs.length;i++){
var d=fs[i]-fs[i-1];
var sc=Math.abs(fs[i])+Math.abs(fs[i-1])+1;
if(Math.abs(d)<=1e-9*sc){continue;}
if((d>0&&want>0)||(d<0&&want<0)){
return[xs[i-1],xs[i],fs[i-1],fs[i]];
}
}
return null;
}
function buildMonoProof(ast,aN,bN,ivTxt,dir,domShort){
var sq=false;
var R=null;
if(needsSqrtVar(ast)){
var tAst=sqrtTransform(ast);
if(!tAst){return null;}
R=toRat(tAst);
sq=true;
}else{
R=toRat(ast);
}
if(!R){return null;}
var P=R.p;
var Q=R.q;
if(Q.length>1){
var lc=Q[Q.length-1];
if(Math.abs(lc)>1e-9&&!eqNum(lc,1)){
P=pScale(P,1/lc);
Q=pScale(Q,1/lc);
}
}else{
if(Math.abs(Q[0])<1e-9){return null;}
if(!eqNum(Q[0],1)){
P=pScale(P,1/Q[0]);
Q=[1];
}
}
P=pZap(P);
Q=pZap(Q);
var n=Math.max(P.length,Q.length);
var Dm=diffBiv(P,Q);
var S=divX1MinusX2(Dm,n);
var qOne=(Q.length===1);
var steps=[];
steps.push(['1 取值','任取 x₁, x₂ ∈ '+ivTxt+'，且 x₁ < x₂','定义域 '+domShort+'，区间内处处有意义']);
steps.push(['2 作差','f(x₁)−f(x₂) = '+fracAt(P,Q,'₁',sq)+'−'+fracAt(P,Q,'₂',sq),'']);
var numRaw='';
var denRaw='';
if(!qOne){
var T1=mulPolyStr(Q,'₂',P,'₁',sq);
var T2=mulPolyStr(Q,'₁',P,'₂',sq);
numRaw=T1+'−'+T2;
denRaw=mulPolyStr(Q,'₁',Q,'₂',sq);
steps.push(['3 通分','= ['+numRaw+'] / '+denParen(denRaw),'']);
}
var numFac=facStr(S,sq);
var sgnS=biSign(S,aN,bN);
if(sgnS===0){sgnS=(dir>0)?1:-1;}
var ds=-sgnS;
if(ds===0){ds=(dir>0)?-1:1;}
var stepNo=qOne?3:4;
var facL2='提取公因式 (x₁−x₂)';
if(sq){
var sumS='√x₁+√x₂';
var denAll;
if(qOne){denAll=sumS;}
else{denAll=denRaw+'('+sumS+')';}
steps.push([stepNo+' 分解','= '+numFac+' / ('+denAll+')',facL2+'，有理化']);
}else{
var suffix=qOne?'':' / '+denParen(denRaw);
steps.push([stepNo+' 分解','= '+numFac+suffix,facL2]);
}
var phr=['x₁−x₂<0'];
var sph=biPhrase(S,sgnS,sq);
if(sph!==''){phr.push(sph);}
if(sq){
if(qOne){phr.push('√x₁+√x₂>0');}
else{phr.push('√x₁,√x₂>0');}
}
if(!qOne&&!sq){phr.push(qDenPhrase(Q));}
var dr=(ds<0)?'<':'>';
steps.push([(stepNo+1)+' 定号',givenLine(aN,bN)+'，得 '+phr.join('，'),'所以 f(x₁)−f(x₂) '+dr+' 0，即 f(x₁) '+dr+' f(x₂)']);
var verb=(dir>0)?'增':'减';
steps.push([(stepNo+2)+' 结论','故 f(x) 在 '+ivTxt+' 上单调递'+verb,'对任意 x₁ < x₂ 均成立']);
return steps;
}
function shorten(s,n){
if(!s){return'';}
if(s.length<=n){return s;}
return s.slice(0,n-1)+'…';
}
var CUR=null;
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
function pushStep(A,B,C,label,l1,l2){
A.push(label+' '+l1);
B.push(l2?l2:'');
C.push(l2?true:false);
}
export default{
data:{
expr:'',
dom:'',
par:'',
kind:'mono',
values:[],
rawValues:[],
pageTitle:'单调性 · 五步推导',
yourInput:'',
hasCalc:false,
calcText:'',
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
var kind=(p&&(p.kind==='mono'||p.kind==='parity'))?p.kind:(this.kind||'mono');
var vals=(p&&p.values)?p.values:(this.values||[]);
this.expr=expr;
this.par=parText;
this.kind=kind;
this.rawValues=vals;
this.pageTitle=(kind==='mono')?'单调性 · 五步推导':'奇偶性 · 四步判定';
this.h1=false;this.h2=false;this.h3=false;this.h4=false;this.h5=false;this.h6=false;
this.c1=false;this.c2=false;this.c3=false;this.c4=false;this.c5=false;this.c6=false;
this.a1='';this.a2='';this.a3='';this.a4='';this.a5='';this.a6='';
this.b1='';this.b2='';this.b3='';this.b4='';this.b5='';this.b6='';
this.hasCalc=false;
this.calcText='';
this.yourInput='';
this.v1='';
this.v2='';
var info=splitExprDomain(expr,domP);
this.dom=(domP===undefined)?info.domText:domP;
var parsed=parseFuncText(info.expr);
if(!parsed.ast){
router.replace({uri:'pages/index/index'});
return;
}
parsed.ast=applyParams(parsed.ast,parText).ast;
var natInts=computeDomain(parsed.ast);
if(natInts.length===0){
router.replace({uri:'pages/index/index'});
return;
}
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
CUR={
ast:parsed.ast,
natInts:natInts,
domInts:domInts,
domText:domText,
hasUser:hasUser,
badDom:badDom,
exprTxt:astStr(parsed.ast,false)
};
var A=[];
var B=[];
var C=[];
var exprShort=shorten(CUR.exprTxt,14);
var domShort=shorten(domText,14);
if(kind==='mono'){
var aS=(vals.length>2&&typeof vals[2]==='string')?vals[2]:'';
var bS=(vals.length>3&&typeof vals[3]==='string')?vals[3]:'';
var aN=(aS!=='')?parseBound(aS):NaN;
var bN=(bS!=='')?parseBound(bS):NaN;
var haveRaw=(aS!==''&&bS!=='');
var intOk=haveRaw&&(aN===aN)&&(bN===bN)&&(aN<bN);
var bL=(vals.length>4&&vals[4]==='[')?'[':'(';
var bR=(vals.length>5&&vals[5]===']')?']':')';
if(aN===-Infinity){bL='(';}
if(bN===Infinity){bR=')';}
var ivRaw=bL+aS+', '+bS+bR;
var ivTxt=bL+fmtB(aN)+', '+fmtB(bN)+bR;
if(haveRaw&&!intOk){
this.yourInput='f(x)='+exprShort+'　'+ivRaw;
pushStep(A,B,C,'1 取值','区间端点需满足 a < b','当前 '+ivRaw+' 不构成区间');
this.v1='区间无效，无法判定';
this.v2='返回把左端点改小、右端点改大';
}else if(!haveRaw){
this.yourInput='f(x)='+exprShort+'　定义域 '+domShort;
pushStep(A,B,C,'1 取值','还没有填单调区间','返回上页填左端点 a 与右端点 b');
this.v1='区间未填，无法判定';
this.v2='填好区间后点查看推导';
}else if((bL==='['&&!inAnyInterval(domInts,aN))||(bR===']'&&!inAnyInterval(domInts,bN))){
this.yourInput='f(x)='+exprShort+'　'+ivTxt;
pushStep(A,B,C,'1 取值','闭端点不在定义域内：'+ivTxt,'f(x) 在该端点无意义，请改用开括号');
this.v1='端点无定义，区间无效';
this.v2='把无定义端的括号改回 ( 或 ) 再试';
}else if(!ivInDomain(domInts,aN,bN)){
this.yourInput='f(x)='+exprShort+'　'+ivTxt;
pushStep(A,B,C,'1 取值','区间 '+ivTxt+' 越出定义域','定义域 '+domShort+'，含无意义点');
pushStep(A,B,C,'2 作差','区间内存在未定义点','无法对任意 x₁<x₂ 作差');
this.v1='区间无效：含定义域外的点';
this.v2='把区间限制在同一段定义域内再试';
}else{
var mc=monoCheck(parsed.ast,aN,bN);
var pk=pickTwo(parsed.ast,{lo:aN,hi:bN});
var p1=pk?pk[0]:NaN;
var p2=pk?pk[1]:NaN;
var f1=(p1===p1)?evalAst(parsed.ast,p1):NaN;
var f2=(p2===p2)?evalAst(parsed.ast,p2):NaN;
var okVals=(f1===f1)&&(f2===f2)&&(f1!==Infinity)&&(f1!==-Infinity)&&(f2!==Infinity)&&(f2!==-Infinity);
if(!okVals||mc.status==='gap'||mc.status==='none'){
this.yourInput='f(x)='+exprShort+'　'+ivTxt;
pushStep(A,B,C,'1 取值','区间 '+ivTxt+' 内有未定义点','应用抽查发现 f(x) 在此区间不处处有意义');
pushStep(A,B,C,'2 作差','无法对任意 x₁<x₂ 作差','请把区间改到同一段定义域内');
this.v1='区间内含无定义点';
this.v2='定义域 '+domShort+'，请分区间取值';
}else if(mc.status==='flat'){
this.yourInput='f(x)='+exprShort+'　'+ivTxt;
pushStep(A,B,C,'1 取值','任取 x₁, x₂ ∈ '+ivTxt+'，且 x₁ < x₂','f(x) 在区间内处处有意义');
pushStep(A,B,C,'2 作差','f(x₁)−f(x₂) = '+numStr(f1)+' − '+numStr(f2)+' = 0','f(x₁) = f(x₂) = '+numStr(f1));
pushStep(A,B,C,'3 结论','故 f(x) 在 '+ivTxt+' 上为常值','f(x₁)=f(x₂) 恒成立，不增不减');
this.v1='在 '+ivTxt+' 上为常值';
this.v2='定义法：差恒为 0，函数值不随 x 变化';
this.hasCalc=false;
this.calcText='';
}else if(mc.status==='mixed'){
this.yourInput='f(x)='+exprShort+'　'+ivTxt;
var wp=witnessPair(mc,1);
var wn=witnessPair(mc,-1);
pushStep(A,B,C,'1 取值','在 '+ivTxt+' 内取两组点比较','抽查 40 组相邻点，差有正有负');
pushStep(A,B,C,'2 作差','f(x₁)−f(x₂) 的符号不唯一','正差 '+mc.pos+' 组，负差 '+mc.neg+' 组');
if(wn){
pushStep(A,B,C,'3 反例①','x₁='+numStr(wn[0])+'，x₂='+numStr(wn[1])+'：差='+numStr(wn[2]-wn[3])+'>0','f(x₁)>f(x₂)，不增');
}
if(wp){
pushStep(A,B,C,'4 反例②','x₁='+numStr(wp[0])+'，x₂='+numStr(wp[1])+'：差='+numStr(wp[2]-wp[3])+'<0','f(x₁)<f(x₂)，不减');
}
pushStep(A,B,C,'5 结论','故 f(x) 在 '+ivTxt+' 上不单调','应拆成若干单调区间分别证明');
this.v1='在 '+ivTxt+' 上不单调';
this.v2='抽查发现方向不一致，可缩小或拆分区间';
this.hasCalc=false;
this.calcText='';
}else{
var dir=mc.dir;
var verb=(dir>0)?'增':'减';
var symSteps=buildMonoProof(parsed.ast,aN,bN,ivTxt,dir,shorten(domText,18));
this.yourInput='f(x)='+exprShort+'　'+ivTxt;
if(symSteps){
var z;
for(z=0;z<symSteps.length;z++){
pushStep(A,B,C,symSteps[z][0],symSteps[z][1],symSteps[z][2]);
}
this.v1='在 '+ivTxt+' 上单调递'+verb;
this.v2=hasUser?('按输入定义域 '+shorten(domText,12)+' 判定'):'定义法：取值→作差→定号→结论';
this.hasCalc=false;
this.calcText='';
}else{
var signTxt=(dir>0)?'< 0':'> 0';
var cmpTxt=(dir>0)?'f(x₁) < f(x₂)':'f(x₁) > f(x₂)';
pushStep(A,B,C,'1 取值','任取 x₁, x₂ ∈ '+ivTxt+'，且 x₁ < x₂','应用自动取 x₁='+numStr(p1)+'，x₂='+numStr(p2));
pushStep(A,B,C,'2 作差','f(x₁)−f(x₂) = '+numStr(f1)+' − '+numStr(f2)+' = '+numStr(f1-f2),'差 '+signTxt);
pushStep(A,B,C,'3 抽样检验','区间内抽查 40 组相邻点','差均为'+(dir>0?'负':'正')+'，方向一致');
pushStep(A,B,C,'4 定号','差 '+signTxt+' ⇒ '+cmpTxt,(dir>0)?'函数值随 x 增大而增大':'函数值随 x 增大而减小');
pushStep(A,B,C,'5 结论','故 f(x) 在 '+ivTxt+' 上单调递'+verb,'对任意 x₁ < x₂ 均成立');
this.v1='在 '+ivTxt+' 上单调递'+verb;
this.v2=hasUser?('按输入定义域 '+shorten(domText,12)+' 判定'):'数值抽样验证（非有理结构）';
this.hasCalc=false;
this.calcText='';
}
}
}
}else{
var xs=(vals.length>0&&typeof vals[0]==='string')?vals[0]:'';
var xN=(xs!=='')?parseBound(xs):NaN;
var ps=parityCheck(parsed.ast,domInts);
this.yourInput='f(x)='+exprShort+'　x='+(xs!==''?xs:'—')+'　定义域 '+domShort;
var domNote=badDom?'输入定义域无效，按自然定义域':'由解析式自动分析';
if(!ps.sym){
var wx=NaN;
if(xN===xN&&isDef(parsed.ast,xN)&&!isDef(parsed.ast,-xN)){wx=xN;}
if(wx!==wx){wx=findAsymWitness(parsed.ast,domInts);}
if(wx!==wx){wx=pickOne(parsed.ast,domInts);}
pushStep(A,B,C,'1 求定义域','A = '+shorten(domText,20),domNote);
pushStep(A,B,C,'2 看对称性','取 x='+numStr(wx)+'∈A，−x∉A','定义域不关于原点对称 ✗');
pushStep(A,B,C,'3 算 f(−x)','跳过（前提不成立）','−x 不在定义域，代入无意义');
pushStep(A,B,C,'4 结论','非奇非偶','定义域不对称，一票否决');
this.v1='非奇非偶（定义域不对称）';
this.v2=badDom?'⚠ 输入定义域含无意义点，已按自然定义域':'判定四步：定义域→对称→f(−x)→结论';
this.hasCalc=true;
this.calcText='定义域不对称 ⇒ 直接判非奇非偶';
}else{
var sx=NaN;
var autoX=true;
if(xN===xN&&xN!==Infinity&&xN!==-Infinity&&isDef(parsed.ast,xN)&&isDef(parsed.ast,-xN)){
sx=xN;
autoX=false;
}
if(sx!==sx){
sx=ps.sampleX;
}
if(sx!==sx){
sx=pickOne(parsed.ast,domInts);
}
var fx=evalAst(parsed.ast,sx);
var fmx=evalAst(parsed.ast,-sx);
var kindTxt='非奇非偶';
var rel='f(−x) 与 ±f(x) 均不等';
if(ps.kind==='even'){kindTxt='偶函数';rel='f(−x) = f(x)';}
else if(ps.kind==='odd'){kindTxt='奇函数';rel='f(−x) = −f(x)';}
var negExpr=shorten(astStr(parsed.ast,true),20);
pushStep(A,B,C,'1 求定义域','A = '+shorten(domText,20),domNote);
pushStep(A,B,C,'2 看对称性','x∈A 时 −x∈A ✓','定义域关于原点对称，通过');
pushStep(A,B,C,'3 算 f(−x)','f(−x) = '+negExpr,(autoX?'自动取 x=':'取 x=')+numStr(sx)+'：f(−x)='+numStr(fmx)+'，f(x)='+numStr(fx));
pushStep(A,B,C,'4 结论',rel,kindTxt);
this.v1=kindTxt;
this.v2=badDom?'⚠ 输入定义域含无意义点，已按自然定义域':'判定四步：定义域→对称→f(−x)→结论';
this.hasCalc=true;
this.calcText='f(−x)='+numStr(fmx)+'，f(x)='+numStr(fx)+' ⇒ '+kindTxt;
}
}
this.a1=A.length>0?A[0]:'';
this.a2=A.length>1?A[1]:'';
this.a3=A.length>2?A[2]:'';
this.a4=A.length>3?A[3]:'';
this.a5=A.length>4?A[4]:'';
this.a6=A.length>5?A[5]:'';
this.b1=B.length>0?B[0]:'';
this.b2=B.length>1?B[1]:'';
this.b3=B.length>2?B[2]:'';
this.b4=B.length>3?B[3]:'';
this.b5=B.length>4?B[4]:'';
this.b6=B.length>5?B[5]:'';
this.c1=C.length>0?C[0]:false;
this.c2=C.length>1?C[1]:false;
this.c3=C.length>2?C[2]:false;
this.c4=C.length>3?C[3]:false;
this.c5=C.length>4?C[4]:false;
this.c6=C.length>5?C[5]:false;
this.h1=A.length>0;
this.h2=A.length>1;
this.h3=A.length>2;
this.h4=A.length>3;
this.h5=A.length>4;
this.h6=A.length>5;
},
onBack:function(){
router.replace({uri:'pages/fill/fill',params:{expr:this.expr,dom:this.dom,par:this.par,kind:this.kind,values:this.rawValues}});
}
};
