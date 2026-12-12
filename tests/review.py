"""Usage: git diff --cached --no-ext-diff -U0 | python tests/review.py"""
import re,sys
files=set()
rules={'credential assignment':r'''(?i)\b(?:api_key|secret|password|token|passwd)\s*=\s*['"][^'"]{6,}['"]''',
       'key':r'-----BEGIN (?:OPENSSH |RSA )?PRIVATE KEY|gh[pousr]_[a-zA-Z0-9]{28,}|github_pat_[a-zA-Z0-9_]{35,}',
       'shell':r'os\.system\(|subprocess.*shell\s*=\s*True',
       'execute':r'\b(?:eval|exec)\(|pickle\.loads?\(|execute\(f"|\.format\(.*SELECT',
       'private paths':r'(?i)C:[/\\]+Users[/\\]|[/\\]\.hermes[/\\]|/home/[a-z0-9._-]+/|native[-]inputs|composer[-]pastes'}
flags=[]
for n,line in enumerate(sys.stdin.buffer.read().decode('utf8').splitlines()):
 if line.startswith('+++ b/'):
  f=line[6:].strip();files.add(f)
  assert not any(x in f for x in ('node_modules/','.env','__pycache__','.png','.jpg','.webm','.zip'))
 elif line.startswith('+'):
  for name,r in rules.items():
   if re.search(r,line):
    flags.append((f,n,name))
    if name=='execute':print('Inspect:',re.findall(r'.{0,25}\\?\b(?:exec|eval)\(.{0,28}',line)[:12])
assert files
print('scanned',len(files),'staged paths; findings:',flags)
assert not any(f[2] in ('credential assignment','key','shell','private paths') for f in flags)
