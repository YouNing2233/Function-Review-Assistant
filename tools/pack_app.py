# -*- coding: utf-8 -*-
"""
把已修补签名的 HAP 再包成 App Pack（.app，zip 内为 entry-default.hap + pac.json + pack.info）
并用同一套调试证书签名。用于只接受「APP 或 HAP」的调试助手。

前置：先运行 python tools/repack_lite_hap.py 生成修补后的 entry-default-signed.hap。
用法：python tools/pack_app.py
输出：根目录 函数计算器-v<版本>.app 与 函数计算器-signed.app
"""
import hashlib
import json
import os
import shutil
import sys
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import repack_lite_hap as R

APP_DIR = os.path.join(R.ROOT, 'build', 'outputs', 'default')
STAGE = os.path.join(R.ROOT, '_app_tmp')


def main():
    p12, cer, p7b, store_pwd, key_pwd = R.signing_files()
    hap = os.path.join(R.OUT_DIR, 'entry-default-signed.hap')
    if not os.path.exists(hap):
        R.die('找不到 ' + hap + '，请先运行 tools/repack_lite_hap.py')
    pac = os.path.join(APP_DIR, 'pac.json')
    pack_info = os.path.join(APP_DIR, 'pack.info')
    if not os.path.exists(pack_info):
        R.die('找不到 ' + pack_info + '，请先执行 hvigor assembleApp 生成 pac.json / pack.info')
    if not os.path.exists(pac):
        pac = os.path.join(STAGE, 'pac.json')
        open(pac, 'w', encoding='utf-8').write('{"dataProcess":[],"specialAPIs":[]}')

    if os.path.isdir(STAGE):
        shutil.rmtree(STAGE)
    os.makedirs(STAGE)
    app_u = os.path.join(STAGE, 'FunctionStudy-default-unsigned.app')
    app_s = os.path.join(STAGE, 'FunctionStudy-default-signed.app')

    # 按官方 .app 的条目顺序与存储方式（不压缩）写 zip
    with zipfile.ZipFile(app_u, 'w', zipfile.ZIP_STORED) as z:
        z.write(hap, 'entry-default.hap')
        z.write(pac, 'pac.json')
        z.write(pack_info, 'pack.info')
    print('[ok] 组装 .app (%d bytes)' % os.path.getsize(app_u))

    R.run_java(['-jar', R.SIGN, 'sign-app', '-mode', 'localSign',
                '-keystoreFile', p12, '-keystorePwd', store_pwd,
                '-keyAlias', 'debugKey', '-keyPwd', key_pwd,
                '-signAlg', 'SHA256withECDSA', '-profileFile', p7b, '-appCertFile', cer,
                '-inForm', 'zip', '-inFile', app_u, '-outFile', app_s], '.app 签名')

    R.run_java(['-jar', R.SIGN, 'verify-app', '-inFile', app_s,
                '-outCertChain', os.path.join(STAGE, 'v.cer'),
                '-outProfile', os.path.join(STAGE, 'v.p7b')], '.app 签名校验')

    sha = hashlib.sha256(open(app_s, 'rb').read()).hexdigest()
    size = os.path.getsize(app_s)
    shutil.copyfile(app_s, os.path.join(R.WORKSPACE, '函数计算器-signed.app'))
    ver = None
    with zipfile.ZipFile(app_s) as z:
        z.extract('entry-default.hap', STAGE)
    with zipfile.ZipFile(os.path.join(STAGE, 'entry-default.hap')) as h:
        b = h.read('entry-default-signed.bin')
    import re
    m = re.search(rb'"name":\s*"([0-9.]+)"', b)
    if m:
        ver = m.group(1).decode()
        shutil.copyfile(app_s, os.path.join(R.WORKSPACE, '函数计算器-v%s.app' % ver))
    shutil.rmtree(STAGE, ignore_errors=True)
    print('[done] 函数计算器-signed.app  size=%d  sha256=%s' % (size, sha))
    if ver:
        print('[done2] 函数计算器-v%s.app' % ver)


if __name__ == '__main__':
    main()
