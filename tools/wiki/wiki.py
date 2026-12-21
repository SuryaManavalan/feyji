#!/usr/bin/env python3
"""Wiki maintenance (docs/wiki). Conventions: docs/wiki/README.md.

  python3 tools/wiki/wiki.py index    regenerate docs/wiki/index.md from page frontmatter (title + summary)
  python3 tools/wiki/wiki.py lint     mechanical checks; exit 1 on errors (warnings don't fail)

lint: frontmatter (required fields, type), code:/tests: paths exist, relative links resolve, every page is in
the index, orphans (no inbound link besides the index), pages > 200 lines, and staleness: a page whose code:
paths have commits (or uncommitted edits) newer than its `updated` date.
"""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WIKI = os.path.join(ROOT, 'docs', 'wiki')
SPECIAL = {'index.md', 'log.md', 'README.md'}
TYPES = {'concept': 'concepts', 'pipeline': 'pipelines', 'runbook': 'runbooks', 'gotcha': 'gotchas',
         'decision': 'decisions', 'reference': 'reference', 'source': 'sources'}
SECTIONS = [('concepts', 'Concepts', 'how a subsystem works'), ('pipelines', 'Pipelines', 'multi-stage asset flows'),
            ('runbooks', 'Runbooks', 'step-by-step tasks with a verify step'),
            ('gotchas', 'Gotchas', 'one trap each: symptom, cause, fix, guard'),
            ('decisions', 'Decisions', 'ADRs, immutable once accepted'), ('reference', 'Reference', 'facts and tables'),
            ('sources', 'Sources', 'pointers to raw research, never rewritten')]
REQUIRED = ['title', 'type', 'summary', 'status', 'updated']


def parse(path):
    text = open(path, encoding='utf8').read()
    m = re.match(r'---\n(.*?)\n---\n', text, re.S)
    fm = {}
    if m:
        for line in m.group(1).splitlines():
            k, _, v = line.partition(':')
            v = v.strip()
            if v.startswith('[') and v.endswith(']'):
                v = [x.strip() for x in v[1:-1].split(',') if x.strip()]
            fm[k.strip()] = v
    return fm, text


def pages():
    for d, _, _ in SECTIONS:
        for f in sorted(os.listdir(os.path.join(WIKI, d))) if os.path.isdir(os.path.join(WIKI, d)) else []:
            if f.endswith('.md'):
                yield f'{d}/{f}'


def cmd_index():
    out = ['# Feyji wiki', '',
           '> Project knowledge for agents and humans: how the game and its asset pipeline work, how to do common tasks,',
           '> and the traps we already fell into. Generated from page frontmatter by `python3 tools/wiki/wiki.py index`;',
           '> conventions in [README.md](README.md), history in [log.md](log.md).', '']
    for d, name, note in SECTIONS:
        rows = [(p, parse(os.path.join(WIKI, p))[0]) for p in pages() if p.startswith(d + '/')]
        if not rows:
            continue
        out += [f'## {name}', '', f'_{note}_', '']
        out += [f"- [{fm.get('title', p)}]({p}): {fm.get('summary', '')}" for p, fm in rows]
        out.append('')
    open(os.path.join(WIKI, 'index.md'), 'w', encoding='utf8').write('\n'.join(out))
    print(f'index.md: {sum(1 for _ in pages())} pages')


def last_change(paths):
    """newest date any of the paths changed: commit date, or today if it has uncommitted edits"""
    best = ''
    for p in paths:
        r = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', p], cwd=ROOT, capture_output=True, text=True)
        best = max(best, r.stdout.strip())
        if subprocess.run(['git', 'status', '--porcelain', '--', p], cwd=ROOT, capture_output=True, text=True).stdout.strip():
            best = max(best, 'uncommitted')   # sorts after any date
    return best


def cmd_lint():
    errs, warns = [], []
    index = open(os.path.join(WIKI, 'index.md'), encoding='utf8').read() if os.path.exists(os.path.join(WIKI, 'index.md')) else ''
    inbound = {p: 0 for p in pages()}
    for p in pages():
        fm, text = parse(os.path.join(WIKI, p))
        here = os.path.dirname(os.path.join(WIKI, p))
        for k in REQUIRED:
            if not fm.get(k):
                errs.append(f'{p}: frontmatter missing {k}')
        if fm.get('type') and TYPES.get(fm['type']) != p.split('/')[0]:
            errs.append(f"{p}: type {fm['type']} doesn't match its folder")
        if fm.get('type') not in ('source', 'decision', None) and not fm.get('code'):
            warns.append(f'{p}: no code: paths')
        for k in ('code', 'tests'):
            for c in fm.get(k) or []:
                if not os.path.exists(os.path.join(ROOT, c)):
                    errs.append(f'{p}: {k} path missing: {c}')
        for link in re.findall(r'\]\(([^)#\s]+)(?:#[^)]*)?\)', text):
            if re.match(r'[a-z]+:', link):
                continue
            t = os.path.normpath(os.path.join(here, link.replace('%20', ' ')))
            if not os.path.exists(t):
                errs.append(f'{p}: broken link {link}')
            rel = os.path.relpath(t, WIKI)
            if rel in inbound and rel != p:
                inbound[rel] += 1
        for r in fm.get('related') or []:
            rel = os.path.relpath(os.path.normpath(os.path.join(here, r)), WIKI)
            if rel in inbound and rel != p:
                inbound[rel] += 1
        if f']({p})' not in index:
            errs.append(f'{p}: not in index.md (run: python3 tools/wiki/wiki.py index)')
        n = text.count('\n')
        if n > 200:
            warns.append(f'{p}: {n} lines (split it)')
        if fm.get('code') and fm.get('updated'):
            lc = last_change(fm['code'])
            if lc > fm['updated']:
                warns.append(f"{p}: possibly stale: code changed ({lc}) after updated {fm['updated']}")
    for special in ('README.md', 'log.md'):           # hub pages count as inbound links (the index doesn't)
        sp = os.path.join(WIKI, special)
        if os.path.exists(sp):
            for link in re.findall(r'\]\(([^)#\s]+)', open(sp, encoding='utf8').read()):
                rel = os.path.relpath(os.path.normpath(os.path.join(WIKI, link)), WIKI)
                if rel in inbound:
                    inbound[rel] += 1
    for p, n in inbound.items():
        if n == 0:
            warns.append(f'{p}: orphan (no links from other pages)')
    for e in errs:
        print('ERROR', e)
    for w in warns:
        print('WARN ', w)
    print(f'{len(errs)} errors, {len(warns)} warnings, {len(inbound)} pages')
    return 1 if errs else 0


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'index':
        cmd_index()
    elif cmd == 'lint':
        sys.exit(cmd_lint())
    else:
        print(__doc__)
        sys.exit(1)
