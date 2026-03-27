import os
path = 'c:/ecospeed-python/static/ecospeed.js'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('\\`', '`').replace('\\${', '${')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Fix applied.")
