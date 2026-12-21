# -*- coding: utf-8 -*-
"""
生成「扁平 FA 结构」的轻智能 App Pack（.app）

背景：hvigor assembleApp 生成的 .app 内，entry-default.hap 是标准 FA HAP 结构
（zip 根目录直接是 config.json + assets/... + pack.info），与 assembleHap 单独产出的
Lite `.bin` 容器 HAP 不同。某些调试助手 / 签名站（如 HAP STORE「轻智能专区」）在选包时
只识别这种根目录带 config.json 的 HAP，否则报「请选择包含唯一轻智能模块的 APP 或 HAP」。

本脚本以 assembleApp 的官方产物为底：
  1. 取出其中的 entry-default.hap（扁平 FA 结构）
  2. config.json 保持 SDK 26 官方新格式 apiVersion 原样（与 HAP STORE 成功签名包一致，
     含 compileSdkVersion 等字段），只把 module.package 改为 bundleName
  3. 原样顺序重新打成 HAP，再装入 .app（entry-default.hap + pac.json + pack.info）
  4. 用同一调试证书签名并校验
输出到工作区根目录：函数计算器-v<版本>.app、函数计算器-signed.app；
并把未修改的官方 .app 另存为 函数计算器-v<版本>-official.app 作为对照。

前置：先执行 hvigorw assembleApp --mode project -p product=default -p buildMode=debug
用法：python tools/make_fa_app.py
"""
import hashlib
import io
import json
import os
import re
import shutil
import struct
import sys
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import repack_lite_hap as R

OFFICIAL_APP = os.path.join(R.ROOT, 'build', 'outputs', 'default',
                            'FunctionStudy-default-signed.app')
STAGE = os.path.join(R.ROOT, '_faapp_tmp')


def patch_config_text(t, bundle):
    """保留官方 apiVersion（新格式完整字段），仅改 module.package 为真实 bundleName"""
    t = re.sub(r'("package"\s*:\s*)"com\.example\.myapplication"',
               r'\1"%s"' % bundle, t)
    obj = json.loads(t)
    if obj['module'].get('package') != bundle:
        R.die('module.package 未改写成功: %s' % obj['module'].get('package'))
    api = obj['app'].get('apiVersion') or {}
    if 'compileSdkVersion' not in api or 'compatible' not in api or 'target' not in api:
        R.die('官方 apiVersion 字段不完整: %s' % json.dumps(api, ensure_ascii=False))
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')), api


def main():
    p12, cer, p7b, store_pwd, key_pwd = R.signing_files()
    if not os.path.exists(OFFICIAL_APP):
        R.die('找不到官方 .app: %s，请先执行 hvigorw assembleApp' % OFFICIAL_APP)

    if os.path.isdir(STAGE):
        shutil.rmtree(STAGE)
    os.makedirs(STAGE)

    # 1. 读官方 .app 内的扁平 hap
    with zipfile.ZipFile(OFFICIAL_APP) as za:
        hap_bytes = za.read('entry-default.hap')
        pac_bytes = za.read('pac.json')
        pack_info_bytes = za.read('pack.info')

    # 2. 读 config.json 拿 bundleName，并仅改写 module.package
    with zipfile.ZipFile(io.BytesIO(hap_bytes)) as zh:
        infos = zh.infolist()
        cfg = json.loads(zh.read('config.json').decode('utf-8'))
        bundle = cfg['app']['bundleName']
        new_cfg, api = patch_config_text(zh.read('config.json').decode('utf-8'), bundle)
        entries = [(i.filename, zh.read(i.filename), i.compress_type) for i in infos]
    if not entries or entries[0][0] != 'config.json':
        R.die('扁平 HAP 结构异常，首条目应为 config.json: %s' % (entries[0][0] if entries else None))

    # 3. 重打扁平 HAP
    hap_u = os.path.join(STAGE, 'entry-default.hap')
    with zipfile.ZipFile(hap_u, 'w', zipfile.ZIP_STORED) as z:
        for name, data, _ct in entries:
            if name == 'config.json':
                data = new_cfg.encode('utf-8')
            zi = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_STORED
            z.writestr(zi, data)

    # 4. 组装 .app（顺序与官方一致：entry-default.hap, pac.json, pack.info）
    app_u = os.path.join(STAGE, 'app-unsigned.app')
    with zipfile.ZipFile(app_u, 'w', zipfile.ZIP_STORED) as z:
        z.write(hap_u, 'entry-default.hap')
        z.writestr('pac.json', pac_bytes)
        z.writestr('pack.info', pack_info_bytes)

    app_s = os.path.join(STAGE, 'app-signed.app')
    R.run_java(['-jar', R.SIGN, 'sign-app', '-mode', 'localSign',
                '-keystoreFile', p12, '-keystorePwd', store_pwd,
                '-keyAlias', 'debugKey', '-keyPwd', key_pwd,
                '-signAlg', 'SHA256withECDSA', '-profileFile', p7b, '-appCertFile', cer,
                '-inForm', 'zip', '-inFile', app_u, '-outFile', app_s], '扁平 .app 签名')
    R.run_java(['-jar', R.SIGN, 'verify-app', '-inFile', app_s,
                '-outCertChain', os.path.join(STAGE, 'v.cer'),
                '-outProfile', os.path.join(STAGE, 'v.p7b')], '扁平 .app 签名校验')

    ver = cfg['app']['version']['name']
    sha = hashlib.sha256(open(app_s, 'rb').read()).hexdigest()
    size = os.path.getsize(app_s)
    shutil.copyfile(app_s, os.path.join(R.WORKSPACE, '函数计算器-v%s.app' % ver))
    shutil.copyfile(app_s, os.path.join(R.WORKSPACE, '函数计算器-signed.app'))
    shutil.copyfile(OFFICIAL_APP, os.path.join(R.WORKSPACE, '函数计算器-v%s-official.app' % ver))
    shutil.rmtree(STAGE, ignore_errors=True)
    print('[patch] bundle=%s apiVersion compatible=%s target=%s compileSdkVersion=%s'
          % (bundle, api.get('compatible'), api.get('target'), api.get('compileSdkVersion')))
    print('[done] 函数计算器-v%s.app (扁平 FA 结构) size=%d sha256=%s' % (ver, size, sha))


if __name__ == '__main__':
    main()
