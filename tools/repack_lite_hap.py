# -*- coding: utf-8 -*-
"""
Lite Wearable HAP 打包后处理（v1.0.12 起：官方新格式 config + 参考包同款纯 zip 封装）

依据（对照 HAP STORE 云签名成功、在 GT 7 上可正常安装的参考包
com.huaxia.chronicle8a7c.hap 与官方产物逐层比对）：

1. 内层 bin 的 config.json 使用 SDK 26 完整新格式 apiVersion（compileSdkType / compatible /
   target / compileSdkVersion / releaseType / ...）。说明手表/调测助手校验需要的正是
   compileSdkVersion 等字段，之前把 apiVersion 改写成 7/7 或旧三字段都是错误方向
   （对应「安装失败 40 配置文件格式错误」的官方排查项 compileSdkVersion 字段格式）。
   因此本脚本不再改动 apiVersion，只把 hvigor 生成的 module.package
   （com.example.myapplication）改成真实 bundleName。

2. 参考包 HAP 外壳是普通 zip：单一 STORED 条目 `signed.bin`，flag=0、extra=0、
   无外层 <hap sign block>。官方 app_packing_tool + 外层 sign-app 的产物则带
   4042 字节零填充 extra、0x800 数据描述符标志和约 12KB 外层签名块。本脚本改为
   按参考包结构直接封装。

3. 官方 assembleHap 生成的 bin 容器缺少 pack.info（参考包 bin 内含 pack.info），
   并且带 *.js.map（参考包无 map，手表运行只需要 .js）。本脚本补入 pack.info、
   去掉 *.js.map。

流程：
  1. 读 entry-default-unsigned.bin，config.json 仅改 module.package，manifest.json 原样；
  2. 在 config.json 后插入 pack.info，剔除 *.js.map；
  3. hap-sign-tool sign-app -inForm bin 对 bin 内层签名（与参考包尾部结构一致）；
  4. 以参考包同款纯 zip 封装（单条目 signed.bin，STORED，无 extra）输出 HAP。

用法（先执行 hvigor assembleHap，再运行本脚本）：
    python tools/repack_lite_hap.py
输出：
    entry/build/default/outputs/default/entry-default-signed.hap
    以及工作区根目录的 函数计算器-signed.hap / 函数计算器-v<版本>.hap
"""
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import time
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKSPACE = os.path.dirname(ROOT)
DEVECO = r'E:\Huawei\DevEco Studio'
JAVA = os.path.join(DEVECO, 'jbr', 'bin', 'java.exe')
SDK_LIB = os.path.join(DEVECO, 'sdk', 'default', 'openharmony', 'toolchains', 'lib')
SIGN = os.path.join(SDK_LIB, 'hap-sign-tool.jar')
CFG_DIR = os.path.join(os.path.expanduser('~'), '.ohos', 'config')
OUT_DIR = os.path.join(ROOT, 'entry', 'build', 'default', 'outputs', 'default')
BIN_DIR = os.path.join(OUT_DIR, 'bin')
STAGE = os.path.join(ROOT, '_repack_tmp')
HAP_ENTRY_NAME = 'signed.bin'   # 参考包 HAP 内的 bin 条目名


def die(msg):
    print('[FAIL] ' + msg)
    sys.exit(1)


def signing_files():
    bp = open(os.path.join(ROOT, 'build-profile.json5'), encoding='utf-8').read()
    m = re.search(r'"storeFile":\s*"([^"]+)"', bp)
    if not m:
        die('build-profile.json5 中没有 storeFile')
    store = m.group(1).replace('\\\\', '\\')
    base = store[:-4]
    p12, cer, p7b = store, base + '.cer', base + '.p7b'
    if not os.path.exists(p12):
        die('缺少签名文件: ' + p12)

    r = subprocess.run(['node', os.path.join(ROOT, 'tools', 'decrypt_pwd.js')],
                       capture_output=True)
    if r.returncode != 0:
        die('解密签名密码失败: ' + (r.stderr or b'').decode('utf-8', 'replace'))
    pws = json.loads((r.stdout or b'').decode('utf-8'))
    return p12, cer, p7b, pws['storePwd'], pws['keyPwd']


def parse_bin(b):
    """解析 0xBE Lite bin 容器为 (bundle, [[name, dir, data], ...])"""
    if not b or b[0] != 0xBE:
        return None, None
    pos = 1
    bl = struct.unpack_from('>I', b, pos)[0]; pos += 4
    bundle = b[pos:pos + bl].decode('utf-8'); pos += bl
    entries = []
    while pos < len(b):
        nl = struct.unpack_from('>I', b, pos)[0]; pos += 4
        name = b[pos:pos + nl].decode('utf-8'); pos += nl
        dl = struct.unpack_from('>I', b, pos)[0]; pos += 4
        d = b[pos:pos + dl].decode('utf-8'); pos += dl
        sz = struct.unpack_from('>Q', b, pos)[0]; pos += 8
        entries.append([name, d, b[pos:pos + sz]]); pos += sz
    if pos != len(b):
        return bundle, None
    return bundle, entries


def patch_unsigned_bin(src_path, dst_path, pack_info_bytes):
    b = open(src_path, 'rb').read()
    bundle, entries = parse_bin(b)
    if entries is None:
        die('不是纯 0xBE container（或尾部有多余字节）: ' + src_path)

    out_entries = []
    dropped = []
    changed = []
    for name, d, data in entries:
        if name == 'config.json':
            t = data.decode('utf-8')
            obj = json.loads(t)
            if obj['module'].get('package') != bundle:
                t2 = re.sub(r'"package":\s*"com\.example\.myapplication"',
                            '"package": "' + bundle + '"', t)
                obj = json.loads(t2)
                if obj['module'].get('package') != bundle:
                    die('module.package 改写失败: %s' % obj['module'].get('package'))
                t = t2
            api = obj['app'].get('apiVersion')
            if not isinstance(api, dict) or 'compileSdkVersion' not in api:
                die('官方 config.json 缺少 compileSdkVersion（新格式字段），请检查 hvigor 输出')
            if obj['app'].get('bundleName') != bundle:
                die('config.json bundleName 与 bin bundle 不一致: %s != %s'
                    % (obj['app'].get('bundleName'), bundle))
            data = t.encode('utf-8')
            changed.append('config.json')
            out_entries.append([name, d, data])
            # 参考包中 pack.info 紧跟在 config.json 之后
            out_entries.append(['pack.info', '', pack_info_bytes])
            continue
        if name == 'pack.info':
            # 官方 bin 若已带 pack.info 则以本次 hvigor 生成的为准，避免重复
            continue
        if name.endswith('.js.map'):
            dropped.append(name)
            continue
        out_entries.append([name, d, data])

    if not changed:
        die('未找到 config.json 条目')
    if not any(e[0] == 'pack.info' for e in out_entries):
        die('pack.info 未插入')
    if not any(e[0] == 'manifest.json' for e in out_entries):
        die('manifest.json 缺失')

    out = bytearray([0xBE]) + struct.pack('>I', len(bundle.encode())) + bundle.encode()
    for name, d, data in out_entries:
        out += struct.pack('>I', len(name.encode())) + name.encode()
        out += struct.pack('>I', len(d.encode())) + d.encode()
        out += struct.pack('>Q', len(data)) + data
    open(dst_path, 'wb').write(bytes(out))
    print('[patch] bundle=%s, entries=%d, added=pack.info, dropped=%s, changed=%s, %d bytes'
          % (bundle, len(out_entries), ','.join(dropped) or '-', ','.join(changed), len(out)))


def run_java(args, label):
    r = subprocess.run([JAVA] + args, capture_output=True)
    out = ((r.stdout or b'') + b'\n' + (r.stderr or b'')).decode('utf-8', 'replace')
    if r.returncode != 0:
        print(out[-1500:])
        die(label + ' 失败 (rc=%d)' % r.returncode)
    print('[ok] ' + label)


def wrap_clean_hap(bin_path, entry_name, out_path):
    """按参考包结构写出纯 zip HAP：单条目、STORED、flag=0、extra=0、无外层签名"""
    data = open(bin_path, 'rb').read()
    dt = tuple(time.localtime(os.path.getmtime(bin_path))[:6])
    zi = zipfile.ZipInfo(entry_name, date_time=dt)
    zi.compress_type = zipfile.ZIP_STORED
    zi.create_system = 3          # Unix，与参考包一致
    zi.external_attr = 0x1800000  # 0600 权限位，与参考包一致
    zi.flag_bits = 0
    zi.extra = b''
    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_STORED) as z:
        z.writestr(zi, data)

    # 校验：单条目、无 extra、无数据描述符标志、内容字节一致
    with zipfile.ZipFile(out_path) as z:
        infos = z.infolist()
        if [i.filename for i in infos] != [entry_name]:
            die('HAP 结构异常: %s' % [i.filename for i in infos])
        info = infos[0]
        if info.extra or info.flag_bits != 0 or info.compress_type != zipfile.ZIP_STORED:
            die('HAP zip 头异常: extra=%d flag=%s method=%d'
                % (len(info.extra), hex(info.flag_bits), info.compress_type))
        if z.read(entry_name) != data:
            die('HAP 内容校验失败')


def main():
    p12, cer, p7b, store_pwd, key_pwd = signing_files()
    unsigned_bin = os.path.join(BIN_DIR, 'entry-default-unsigned.bin')
    pack_info_path = os.path.join(OUT_DIR, 'pack.info')
    if not os.path.exists(unsigned_bin):
        die('找不到 ' + unsigned_bin + '，请先执行 hvigor assembleHap')
    if not os.path.exists(pack_info_path):
        die('找不到 ' + pack_info_path + '，请先执行 hvigor assembleHap')
    pack_info_bytes = open(pack_info_path, 'rb').read()
    json.loads(pack_info_bytes.decode('utf-8'))   # 确保是合法 JSON

    if os.path.isdir(STAGE):
        shutil.rmtree(STAGE)
    os.makedirs(STAGE)

    stage_unsigned = os.path.join(STAGE, 'entry-default-unsigned.bin')
    stage_signed = os.path.join(STAGE, 'entry-default-signed.bin')
    stage_hap = os.path.join(STAGE, 'clean.hap')

    patch_unsigned_bin(unsigned_bin, stage_unsigned, pack_info_bytes)

    run_java(['-jar', SIGN, 'sign-app', '-mode', 'localSign',
              '-keystoreFile', p12, '-keystorePwd', store_pwd,
              '-keyAlias', 'debugKey', '-keyPwd', key_pwd,
              '-signAlg', 'SHA256withECDSA', '-profileFile', p7b, '-appCertFile', cer,
              '-profileSigned', '1', '-inForm', 'bin',
              '-inFile', stage_unsigned, '-outFile', stage_signed], '内层 bin 签名')

    # 校验签名后的 bin：可解析、尾部带签名块、关键条目在
    signed_bytes = open(stage_signed, 'rb').read()
    pos = 1
    bl = struct.unpack_from('>I', signed_bytes, pos)[0]; pos += 4 + bl
    epos = pos
    names = []
    while epos + 4 <= len(signed_bytes):
        save = epos
        try:
            nl = struct.unpack_from('>I', signed_bytes, epos)[0]; epos += 4
            nm = signed_bytes[epos:epos + nl].decode('utf-8'); epos += nl
            dl = struct.unpack_from('>I', signed_bytes, epos)[0]; epos += 4
            epos += dl
            sz = struct.unpack_from('>Q', signed_bytes, epos)[0]; epos += 8
            if sz > len(signed_bytes) - epos:
                raise ValueError('overflow')
            names.append(nm); epos += sz
        except Exception:
            epos = save
            break
    tail = len(signed_bytes) - epos
    if tail < 1000 or b'hw signed app' not in signed_bytes[-64:]:
        die('内层 bin 签名尾部异常: tail=%d' % tail)
    for need in ('config.json', 'pack.info', 'manifest.json', 'resources.index'):
        if need not in names:
            die('签名后 bin 缺少条目: ' + need)
    if any(n.endswith('.js.map') for n in names):
        die('签名后 bin 仍含 .js.map')

    wrap_clean_hap(stage_signed, HAP_ENTRY_NAME, stage_hap)

    # 读版本号
    ver_name = None
    # 从签名 bin 中取 config.json
    p = 1
    bl0 = struct.unpack_from('>I', signed_bytes, p)[0]; p += 4 + bl0
    while p + 4 <= epos:
        nl = struct.unpack_from('>I', signed_bytes, p)[0]; p += 4
        nm = signed_bytes[p:p + nl].decode('utf-8'); p += nl
        dl = struct.unpack_from('>I', signed_bytes, p)[0]; p += 4
        p += dl
        sz = struct.unpack_from('>Q', signed_bytes, p)[0]; p += 8
        if nm == 'config.json':
            cfg = json.loads(signed_bytes[p:p + sz].decode('utf-8'))
            ver_name = cfg['app']['version']['name']
            print('[api] compatible=%s target=%s compileSdkVersion=%s'
                  % (cfg['app']['apiVersion'].get('compatible'),
                     cfg['app']['apiVersion'].get('target'),
                     cfg['app']['apiVersion'].get('compileSdkVersion')))
            break
        p += sz
    if not ver_name:
        die('读取版本号失败')

    # 同步产物
    os.makedirs(BIN_DIR, exist_ok=True)
    shutil.copyfile(stage_signed, os.path.join(BIN_DIR, 'entry-default-signed.bin'))
    shutil.copyfile(stage_hap, os.path.join(OUT_DIR, 'entry-default-signed.hap'))
    final_root = os.path.join(WORKSPACE, '函数计算器-signed.hap')
    final_ver = os.path.join(WORKSPACE, '函数计算器-v%s.hap' % ver_name)
    shutil.copyfile(stage_hap, final_root)
    shutil.copyfile(stage_hap, final_ver)

    size = os.path.getsize(final_root)
    sha = hashlib.sha256(open(final_root, 'rb').read()).hexdigest()
    shutil.rmtree(STAGE, ignore_errors=True)
    print('[done] %s  size=%d  sha256=%s' % (final_root, size, sha))
    print('[done2] %s' % final_ver)


if __name__ == '__main__':
    main()
