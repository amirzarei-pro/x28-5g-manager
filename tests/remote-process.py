"""Local-only TLS integration test. Stage an unprivileged loopback copy with
temporary paths, a fake procd service, firewall and RPC dispatcher. The actual
release still requires a public IPv4 on a cellular device and drops privileges.
"""
import tempfile,subprocess,json,stat,os,contextlib,ssl,http.client,socket
from pathlib import Path
if os.geteuid()==0: raise SystemExit("Run this loopback fixture as a non-root user")
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 for source in Path("remote").glob('*'):
  if source.suffix not in ('.js','.html','.go','.mod','.sum') or source.stem.endswith('_test'):continue
  data=source.read_text().replace('/etc/x28-remote',t+'/etc').replace('/tmp/x28-remote',t+'/state').replace('/var/lock/x28-remote.lock',t+'/conf.lock').replace('/etc/init.d/x28-remote',t+'/init').replace('/usr/libexec/x28-manager/remote',t+'/remote').replace('/usr/libexec/rpcd/x28.manager',t+'/rpc')
  data=data.replace('^ccmni[0-9]+$','^lo$').replace('func public(s string) bool {','func public(s string) bool {\n if s=="127.0.0.1"{return true}').replace('Uid != 0','Uid != uint32(os.Geteuid())').replace('Credential: &syscall.Credential{Uid: 65534, Gid: 65534},','')
  assert '"/etc/init.d/' not in data and '"/usr/libexec/' not in data
  (d/source.name).write_text(data)
 subprocess.run(['go','build','-buildvcs=false','-o',t+'/remote','.'],cwd=t,check=True)
 def shell(name,body):
  p=d/name;p.write_text('#!/bin/sh\n'+body);p.chmod(0o700)
 shell("rpc","echo '{\"ok\":true}'")
 shell("remote-guard",'echo "$1" >> '+t+'/calls')
 shell("init",f'''case "$1" in
 start) {t}/remote run </dev/null >/dev/null 2>{t}/error & echo $! > {t}/pid;;
 stop) if [ -s {t}/pid ]; then kill "$(cat {t}/pid)" || exit 1; {t}/remote stopped || exit 1; : > {t}/pid; fi;;
 esac''')
 def ctl(**kw):
  return json.loads(subprocess.check_output([t+'/remote','configure'],input=json.dumps(dict(payload=json.dumps(kw))).encode()))
 assert not ctl(action='status')['active']
 with socket.socket() as s:
  s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 with contextlib.ExitStack() as cleanup:
  cleanup.callback(ctl,action='disable')
  passwd='temporary-local-fixture-123'
  out=ctl(action='save',https=True,mtls=False,ip='127.0.0.1',port=port,user='demo',password=passwd,static=True,attempts=5,history=3,idle=10,block=15)
  assert out.get('active'),(out.get('error'),(d/'error').read_text() if (d/'error').exists() else 'no init')
  assert stat.S_IMODE((d/'etc/settings').stat().st_mode)==0o600
  assert passwd not in (d/'etc/settings').read_text()
  addr='https://127.0.0.1:'+str(port)
  ctx=ssl.create_default_context(cadata=out['ca'])
  client=http.client.HTTPSConnection('127.0.0.1',port,context=ctx,timeout=5)
  headers={'Content-Type':'application/json','Origin':addr,'X-X28':'1'}
  def post(path,**obj):
   client.request('POST',path,json.dumps(obj),headers)
   r=client.getresponse();body=r.read()
   if r.getheader('Set-Cookie'):headers['Cookie']=r.getheader('Set-Cookie').split(';')[0]
   return r.status,body
  assert post('/login',user='demo',password=passwd)[0]==204
  assert post('/rpc',method='status')[0]==200
  for action in ('remote','usb_status','usb'):
   assert post('/rpc',method=action)[0]==403
  assert post('/logout')[0]==204
  for i in range(4):assert post('/login',user='demo',password='test-only')[0]==401
  assert len(ctl(action='status')['events'])==3
  assert passwd not in (d/'state/log').read_text()
  assert not ctl(action='disable')['active']
  assert not (d/'state/ready').exists()
  assert (d/'calls').read_text().split()==['up','down']
  print('Local TLS process, inherited socket, authentication, limited RPC bridge, capped RAM history and clean shutdown passed')
