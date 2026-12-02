from pathlib import Path

# find dialog styles
styles = Path('packages/core/src/styles')
hits = []
for p in styles.rglob('*'):
    if p.is_file():
        t = p.read_text(encoding='utf-8')
        if '.rdt-dialog' in t:
            hits.append(p)
            print('FOUND', p)
print('index.less imports:')
idx = Path('packages/core/src/styles/index.less')
print(idx.read_text(encoding='utf-8') if idx.exists() else 'no index')
