# -*- coding: utf-8 -*-
"""v1.0.14 新页面生成器：把公共解析/数值引擎与页面逻辑合并为自包含的页面 JS，
并写出 dom / zero / ext 三个过程页面的 HML 与 CSS（与 proof 页同款版式）。

用法（在 FunctionStudy 目录下）：
    python tools/gen_v14.py
然后正常执行 hvigor assembleHap，再 repack。
"""
import os
import sys

sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = os.path.join(ROOT, 'entry', 'src', 'main', 'js', 'MainAbility', 'pages')
SRC = os.path.join(ROOT, 'tools', 'src_v14')
SRC15 = os.path.join(ROOT, 'tools', 'src_v15')


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read().replace('\r\n', '\n')


def extract_func(src, name):
    key = 'function ' + name + '('
    i = src.find(key)
    if i < 0:
        raise RuntimeError('missing function ' + name)
    j = src.find('{', i)
    depth = 0
    k = j
    n = len(src)
    state = None
    while k < n:
        c = src[k]
        if state:
            if c == '\\':
                k += 2
                continue
            if c == state:
                state = None
        else:
            if c in "'\"":
                state = c
            elif c == '/' and k + 1 < n and src[k + 1] == '/':
                k = src.find('\n', k)
                if k < 0:
                    raise RuntimeError('unterminated comment in ' + name)
                continue
            elif c == '/' and k + 1 < n and src[k + 1] == '*':
                k = src.find('*/', k) + 2
                continue
            elif c == '{':
                depth += 1
            elif c == '}':
                depth -= 1
                if depth == 0:
                    return src[i:k + 1]
        k += 1
    raise RuntimeError('unbalanced function ' + name)


ENGINE_NAMES = [
    'normalizeExpr', 'parseBound', 'parseIntervals', 'splitExprDomain', 'parseUserDomain',
    'tokenize', 'pPeek', 'pNext', 'pStartsPrimary', 'pExpr', 'pTerm',
    'pUnary', 'pPower', 'pAtom', 'strTrim', 'parseCondText', 'condTextOf',
    'parsePieceText', 'parseFuncText', 'parseExprText', 'powNum', 'evalAst',
    'isDef', 'numStr', 'fmtB', 'domainText', 'sampleValues',
    'refineBoundary', 'snapNum', 'computeDomain', 'isSubsetInts',
    'ivInDomain', 'inAnyInterval', 'mapT', 'precOf', 'astStr', 'astSub',
    'shorten', 'readParams', 'collectParams', 'parseParamEnv', 'bindAst',
    'applyParams', 'astHas'
]
POLY_NAMES = [
    'hasVarNode', 'pZap', 'pAdd', 'pSub', 'pMul', 'pScale', 'pPow',
    'pIsZero', 'pEval', 'toRat', 'nStr', 'eqNum', 'supChar', 'xPow',
    'pMulti', 'pStr', 'pWrap'
]


def compact(text):
    lines = [ln.lstrip(' \t') for ln in text.replace('\r\n', '\n').split('\n')]
    lines = [ln for ln in lines if ln.strip() != '']
    return '\n'.join(lines) + '\n'


def minjs(src):
    """保守压缩：去注释/缩进/运算符两侧空白，保留字符串与换行（防 ASI 问题）。"""
    s = src.replace('\r\n', '\n')
    out = []
    i = 0
    n = len(s)
    st = None
    while i < n:
        c = s[i]
        if st:
            out.append(c)
            if c == '\\' and i + 1 < n:
                out.append(s[i + 1])
                i += 2
                continue
            if c == st:
                st = None
            i += 1
            continue
        if c in "'\"":
            st = c
            out.append(c)
            i += 1
            continue
        if c == '/' and i + 1 < n and s[i + 1] == '/':
            j = s.find('\n', i)
            if j < 0:
                break
            i = j
            continue
        if c == '/' and i + 1 < n and s[i + 1] == '*':
            j = s.find('*/', i + 2)
            if j < 0:
                break
            i = j + 2
            continue
        out.append(c)
        i += 1
    s = ''.join(out)
    out = []
    i = 0
    n = len(s)
    st = None
    ws = ''

    def isw(ch):
        return ch.isalnum() or ch in '_$'

    while i < n:
        c = s[i]
        if st:
            out.append(c)
            if c == '\\' and i + 1 < n:
                out.append(s[i + 1])
                i += 2
                continue
            if c == st:
                st = None
            i += 1
            continue
        if c in "'\"":
            if ws:
                if '\n' in ws:
                    out.append('\n')
                else:
                    p = out[-1] if out else ''
                    if p and ((isw(p) and isw(c)) or (p == c and p in '+-')):
                        out.append(' ')
                ws = ''
            st = c
            out.append(c)
            i += 1
            continue
        if c in ' \t\r\n':
            ws += c
            i += 1
            continue
        if ws:
            p = out[-1] if out else ''
            if '\n' in ws:
                out.append('\n')
            else:
                if p and ((isw(p) and isw(c)) or (p == c and p in '+-')):
                    out.append(' ')
            ws = ''
        out.append(c)
        i += 1
    res = ''.join(out)
    res = '\n'.join(ln.strip() for ln in res.split('\n'))
    while '\n\n' in res:
        res = res.replace('\n\n', '\n')
    return res.strip() + '\n'


def build_js(engine, poly, page_name):
    logic = read(os.path.join(SRC, page_name + '.js'))
    parts = ["import router from '@system.router';", '', '// ===== 解析与数值分析引擎（与 result/fill/proof 同源） =====']
    parts.append(engine)
    if page_name in ('zero', 'ext'):
        parts.append('// ===== 多项式工具（与 proof 同源） =====')
        parts.append(poly)
        parts.append(read(os.path.join(SRC, 'common.js')))
    parts.append(logic)
    return minjs('\n'.join(parts))


HML_TMPL = '''<div class="container">
  <text class="title">{{{{pageTitle}}}}</text>

  <div class="your-box">
    <text class="your-text">{{{{yourInput}}}}</text>
  </div>

  <div class="steps-box">
    <div class="pstep" if="{{{{h1}}}}">
      <text class="pl1">{{{{a1}}}}</text>
      <text class="pl2" if="{{{{c1}}}}">{{{{b1}}}}</text>
    </div>
    <div class="pstep" if="{{{{h2}}}}">
      <text class="pl1">{{{{a2}}}}</text>
      <text class="pl2" if="{{{{c2}}}}">{{{{b2}}}}</text>
    </div>
    <div class="pstep" if="{{{{h3}}}}">
      <text class="pl1">{{{{a3}}}}</text>
      <text class="pl2" if="{{{{c3}}}}">{{{{b3}}}}</text>
    </div>
    <div class="pstep" if="{{{{h4}}}}">
      <text class="pl1">{{{{a4}}}}</text>
      <text class="pl2" if="{{{{c4}}}}">{{{{b4}}}}</text>
    </div>
    <div class="pstep" if="{{{{h5}}}}">
      <text class="pl1">{{{{a5}}}}</text>
      <text class="pl2" if="{{{{c5}}}}">{{{{b5}}}}</text>
    </div>
    <div class="pstep" if="{{{{h6}}}}">
      <text class="pl1">{{{{a6}}}}</text>
      <text class="pl2" if="{{{{c6}}}}">{{{{b6}}}}</text>
    </div>
  </div>

  <div class="verdict">
    <text class="v1">{{{{v1}}}}</text>
    <text class="v2">{{{{v2}}}}</text>
  </div>

  <div class="footer">
    {footer}
  </div>
</div>
'''

FOOTERS = {
    'dom': '''<div class="foot2">
    <div class="btn-ghost" onclick="onHome"><text class="btn-text">主页</text></div>
    <div class="btn-ghost" onclick="onBack"><text class="btn-text">重输</text></div>
  </div>''',
    'zero': '''<div class="footer">
    <div class="btn-ghost" onclick="onBack"><text class="btn-text">返回</text></div>
  </div>''',
    'ext': '''<div class="footer">
    <div class="btn-ghost" onclick="onBack"><text class="btn-text">返回修改</text></div>
  </div>'''
}

EXTRA_CSS = {
    'dom': '''.foot2 {
  width: 340px;
  height: 34px;
  margin-top: 2px;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
}
''',
    'zero': '',
    'ext': ''
}


def main():
    result_src = read(os.path.join(PAGES, 'result', 'result.js'))
    proof_src = read(os.path.join(PAGES, 'proof', 'proof.js'))
    engine = '\n'.join(extract_func(result_src, n) for n in ENGINE_NAMES)
    poly = '\n'.join(extract_func(proof_src, n) for n in POLY_NAMES)
    proof_hml = read(os.path.join(PAGES, 'proof', 'proof.hml'))
    proof_css = read(os.path.join(PAGES, 'proof', 'proof.css'))
    # 用 proof 的步骤卡结构生成（去掉 calc-box）
    i0 = proof_hml.find('<div class="steps-box">')
    i1 = proof_hml.find('<div class="verdict">')
    steps_block = proof_hml[i0:i1].rstrip() + '\n\n  '
    hml_head = '''<div class="container">
  <text class="title">{{pageTitle}}</text>

  <div class="your-box">
    <text class="your-text">{{yourInput}}</text>
  </div>

  '''
    hml_tail = '''<div class="verdict">
    <text class="v1">{{v1}}</text>
    <text class="v2">{{v2}}</text>
  </div>

  {footer}
</div>
'''
    base_css = proof_css
    # 去掉 proof.css 里 calc-box / calc-text（新页面没有这一行）
    for block in [
        '.calc-box {\n  width: 354px;\n  height: 27px;\n  margin-top: 3px;\n  background-color: #1c1610;\n  border-radius: 10px;\n  justify-content: center;\n  align-items: center;\n  padding-left: 4px;\n  padding-right: 4px;\n}\n',
        '.calc-text {\n  font-size: 14px;\n  height: 20px;\n  color: #ffcc7a;\n  text-align: center;\n}\n'
    ]:
        base_css = base_css.replace(block, '')
    total = []
    for name in ('dom', 'zero', 'ext'):
        js = build_js(engine, poly, name)
        size = len(js.encode('utf-8'))
        if size > 47 * 1024:
            raise RuntimeError('%s.js too large: %d' % (name, size))
        d = os.path.join(PAGES, name)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, name + '.js'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(js)
        hml = hml_head + steps_block + hml_tail.replace('{footer}', FOOTERS[name])
        with open(os.path.join(d, name + '.hml'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(hml)
        css = base_css
        if EXTRA_CSS[name]:
            css = css + '\n' + EXTRA_CSS[name]
        with open(os.path.join(d, name + '.css'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(css)
        total.append('%s.js=%d' % (name, size))
    # 求解析式页：引擎 + 多项式工具 + 求解逻辑
    solve_logic = read(os.path.join(SRC15, 'solve.js'))
    solve_js = minjs('\n'.join([
        "import router from '@system.router';",
        '',
        '// ===== 解析与数值分析引擎（与 result/fill/proof 同源） =====',
        engine,
        '// ===== 多项式工具（与 proof 同源） =====',
        poly,
        solve_logic
    ]))
    ssize = len(solve_js.encode('utf-8'))
    if ssize > 47 * 1024:
        raise RuntimeError('solve.js too large: %d' % ssize)
    sd = os.path.join(PAGES, 'solve')
    os.makedirs(sd, exist_ok=True)
    with open(os.path.join(sd, 'solve.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(solve_js)
    total.append('solve.js=%d' % ssize)
    print('[gen_v14] engine=%d poly=%d  %s' % (len(compact(engine).encode()), len(compact(poly).encode()), ' '.join(total)))


if __name__ == '__main__':
    main()
