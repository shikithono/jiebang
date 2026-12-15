"""Build the offline app. Locale strings are substituted only in source, never user data."""
import html,json,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'src'
def read(name):
    return (src/name).read_text(encoding='utf-8')
strings=json.loads(read('en.json'))
def js(value):
    return json.dumps(value,ensure_ascii=False).replace('<','\\u003c')
def translate(source):
    for zh,en in sorted(strings.items(),key=lambda entry:-len(entry[0])):
        if not zh or zh in ['、']:continue
        value=en.replace(r'\n','\n').replace(r'\r','\r')
        source=source.replace("'"+zh+"'", "(english?"+js(value)+":'"+zh+"')")
    return source
page=read('page.html')
static={html.unescape(k):html.unescape(v) for k,v in strings.items() if k in page}
skill=(root/'skills/jiebang/SKILL.md').read_text(encoding='utf-8')
lang="""'use strict';
const bundledSkill = """+js(skill)+""";
const english=typeof location!=='undefined' && (location.hash==='#en' || (location.hash!=='#zh' && !/^zh/i.test(navigator.language||'zh')));
if(english){
 const labels="""+js(static)+""";
 document.documentElement.lang='en';
 document.title='JieBang · AI handoff';
 const walker=document.createTreeWalker(document.body,4);
 while(walker.nextNode()){
   const n=walker.currentNode;
   if(Object.hasOwn(labels,n.data))n.data=labels[n.data];
 }
 for(const node of document.querySelectorAll('[placeholder],[aria-label]')){
   for(const key of ['placeholder','aria-label']){
     const value=node.getAttribute(key);
     if(Object.hasOwn(labels,value))node.setAttribute(key,labels[value]);
   }
 }
 document.getElementById('language').textContent='中文';
 document.querySelector('.brand span').hidden=true;
}
"""
for key,value in [('LANG',lang),('STYLE',read('style.css')),('CORE',translate(read('core.js'))),('ART',read('art.js')),('APP',translate(read('app.js')))]:
    page=page.replace('/*__'+key+'__*/',value)
(root/'index.html').write_text(page,encoding='utf-8')
