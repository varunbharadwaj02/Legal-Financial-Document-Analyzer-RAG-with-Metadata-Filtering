const $ = id => document.getElementById(id);
const paths = {
  file:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h5',
  upload:'M12 16V3m-5 5 5-5 5 5 M4 14v6h16v-6',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  prev:'m15 6-6 6 6 6', next:'m9 6 6 6-6 6',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
  spark:'M10 3Q10 12 2 13q8 1 8 9 1-8 9-9-8-1-9-10Z M19 2v6m-3-3h6',
  send:'M3 3l18 9-18 9 3-9z M6 12h15',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v5m0-9v.5',
  close:'M6 6l12 12M6 18 18 6',
  mountain:'M1 19 10 4l4 7 3-4 6 12H1Zm4 0 5-8 5 8'
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML = '<path stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="'+paths[name]+'"/>';
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(el => el.append(icon(el.dataset.icon)));
function element(tag, text, cls) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}

const samples = [
  ['Northstar Components','Quarterly filing','Q3 2025','northstar-q3.txt',
    ['Business overview','Risk factors','Management response'],
    ['What were the main risk factors?','How did management respond?','What happened to revenue?']],
  ['Northstar Components','Quarterly filing','Q2 2025','northstar-q2.txt',
    ['Risk factors','Management response'],['What were the main risk factors?','What policy did management review?']],
  ['Vela Systems','Service agreement','Q3 2025','vela-contract.txt',
    ['Scope of services','Termination','Confidentiality'],['How can either party terminate the contract?','What survives termination?']],
  ['Vela Systems','Earnings call','Q3 2025','vela-call.txt',
    ['Quarterly results','Customer retention','Outlook'],['What happened to renewal rates?','What costs could rise?']]
];
const docs = [];
let current, page = 0, highlighted;
const stop = new Set('a an as at and are be by can could did do does for from had has have how in is it may of on or that the their this to was were what when where which who with would about main happened tell me'.split(' '));
function tokens(text) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(w => !stop.has(w))
    .map(w => w === 'respond' ? 'response' : w.replace(/(?<=.{3})s$/,'')) || [];
}
function createDoc(name, title, period, filename, pages, headings=[], questions=[]) {
  const lines = pages.map(text => text.replace(/\s+/g,' ').trim().split(/(?<=[.!?。！？])\s+/).filter(Boolean));
  const passages = lines.flatMap((sentences, number) => sentences.map((sentence, i) => ({
    sentence, number, heading:headings[i], words:tokens(sentence+' '+(headings[i]||''))
  })));
  if (!passages.length) throw Error('No readable text. Scanned pages need OCR first.');
  const grouped = pages.map(() => []);
  passages.forEach(hit => grouped[hit.number].push(hit));
  return {name,title,period,filename,grouped,passages,questions,history:[],sample:!!headings.length};
}
function renderLibrary() {
  $('count').textContent = docs.length;
  $('library').replaceChildren();
  for (const sample of [false,true]) {
    const items = docs.filter(d => d.sample===sample);
    if (!items.length) continue;
    $('library').append(element('div',sample?'Sample documents':'Your documents','group'));
    for (const doc of items) {
      const entry = element('div',null,'entry'+(current===doc?' active':''));
      const button = element('button');
      const label = element('span');
      label.append(element('strong',doc.name),element('small',[doc.title,doc.period].filter(Boolean).join(' · ')));
      button.append(icon('file'),label);
      button.setAttribute('aria-pressed',String(current===doc));
      button.title = doc.filename;
      button.onclick = () => select(doc);
      entry.append(button);
      if (!sample) {
        const remove = element('button');
        remove.append(icon('close'));
        remove.setAttribute('aria-label','Remove '+doc.name);
        remove.onclick = () => {
          docs.splice(docs.indexOf(doc),1);
          if (current === doc) select(docs[0]);
          else renderLibrary();
        };
        entry.append(remove);
      }
      $('library').append(entry);
    }
  }
}
function read(number, hit) {
  page = number;
  highlighted = hit;
  $('page').textContent = (page+1)+' / '+current.grouped.length;
  $('prev').disabled = page===0;
  $('next').disabled = page===current.grouped.length-1;
  const paper = $('paper');
  paper.replaceChildren();
  if (current.sample) {
    const byline = element('div',current.name,'byline');
    byline.prepend(icon('mountain'));
    paper.append(byline,element('h1',current.title),element('div',current.period+'   /   '+current.filename,'period'));
  } else {
    paper.append(element('div',current.filename+' · Page '+(page+1),'period'));
  }
  const lines = current.grouped[page];
  if (!lines.length) paper.append(element('p','No extractable text on this page.'));
  let paragraph;
  for (const [index,line] of lines.entries()) {
    if (line.heading) paper.append(element('h3',line.heading));
    if (line.heading || index%4===0) {
      paragraph = element('p');
      paper.append(paragraph);
    }
    paragraph.append(element(line===highlighted?'mark':'span',line.sentence),' ');
  }
  $('scroll').scrollTop = 0;
  const mark = paper.querySelector('mark');
  if (mark && mark.getBoundingClientRect().bottom > $('scroll').getBoundingClientRect().bottom) {
    $('scroll').scrollTop = mark.getBoundingClientRect().top - $('scroll').getBoundingClientRect().top - 70;
  }
}
function select(doc) {
  current = doc;
  $('question').value='';
  $('scope').textContent = $('filename').textContent = doc.filename;
  renderLibrary();
  if (doc.sample && !doc.started) {
    doc.started=true;
    ask(doc.questions[0]);
  } else {
    const last = doc.history.at(-1)?.hits[0];
    read(last?.number || 0,last);
    renderChat();
  }
}
function ask(question) {
  const query = [...new Set(tokens(question))];
  const ranked = [];
  const metrics = query.filter(word => ['revenue','price','cost','income','margin','profit','growth','expense','amount','rate'].includes(word));
  for (const line of current.passages) {
    const matches = query.filter(w => line.words.includes(w)).length;
    if (!matches) continue;
    const words = ' '+line.words.join(' ')+' ';
    const phrases = query.slice(1).filter((w,i) => words.includes(' '+query[i]+' '+w+' '));
    const metricMatch = metrics.some(word => line.words.includes(word));
    const amount = metricMatch && /[$€£₹]\s*\d|\d\s*(%|million|billion|trillion)/i.test(line.sentence);
    const score = (matches + phrases.length * 0.65 + (metricMatch ? 1 : 0) + (amount ? 2 : 0)) / (1 + line.words.length / 100);
    ranked.push({line,score});
  }
  ranked.sort((a,b) => b.score-a.score);
  const hits = ranked.slice(0,1).map(item => item.line);
  current.history.push({question,hits});
  read(hits[0]?.number ?? page,hits[0]);
  renderChat();
}
function renderChat() {
  const messages = $('messages');
  messages.replaceChildren();
  if (!current.history.length) messages.append(element('p','Ask a question using words from the document to find matching passages.'));
  for (const turn of current.history) {
    messages.append(element('p',turn.question,'bubble'));
    const answer = element('div',null,'answer');
    const label = element('strong','Folio');
    label.prepend(icon('spark'));
    answer.append(label);
    if (!turn.hits.length) answer.append(element('p','No matching passage found. Try a specific term or select another document.'));
    for (const hit of turn.hits) {
      answer.append(element('p',hit.sentence));
      const cite = element('button','Page '+(hit.number+1)+(hit.heading?' · '+hit.heading:''),'cite');
      cite.prepend(icon('file'));
      cite.onclick = () => {
        read(hit.number,hit);
        if (matchMedia('(max-width:740px)').matches) $('paper').querySelector('mark').scrollIntoView({block:'center'});
        else $('paper').querySelector('mark').animate([{background:'#ffcd34'},{background:'#ffedac'}],700);
      };
      answer.append(cite);
    }
    messages.append(answer);
  }
  $('ideas').replaceChildren();
  const ideas = current.questions.filter(q=>!current.history.some(t=>t.question===q));
  if (ideas.length) $('ideas').append(element('div','Suggested questions','group'));
  for (const q of ideas) {
    const button=element('button',q);
    button.onclick=()=>ask(q);
    $('ideas').append(button);
  }
  messages.scrollTop=messages.scrollHeight;
}
$('prev').onclick=()=>read(page-1);
$('next').onclick=()=>read(page+1);
$('expand').onclick=()=>document.body.classList.toggle('wide');
$('clear').onclick=()=>{ current.history=[]; read(page); renderChat(); };
$('question').onkeydown=e=>{
  if (e.key==='Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    e.target.form.requestSubmit();
  }
};
document.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  const q=$('question').value.trim();
  if (q) ask(q);
  $('question').value='';
  $('question').focus();
};

async function extract(file) {
  if (file.size>20*1024*1024) throw Error('File exceeds 20 MB.');
  if (/\.txt$/i.test(file.name)) return [await file.text()];
  if (!/\.pdf$/i.test(file.name)) throw Error('Choose PDF or TXT.');
  const pdfjs=await import('./vendor/pdf.min.js');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.js',import.meta.url).href;
  const task=pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false});
  try {
    const pdf=await task.promise;
    if (pdf.numPages>300) throw Error('Choose a PDF with 300 pages or fewer.');
    const pages=[];
    for (let n=1;n<=pdf.numPages;n++) {
      $('status').textContent='Reading page '+n+' of '+pdf.numPages;
      const sheet=await pdf.getPage(n);
      const text=await sheet.getTextContent();
      pages.push(text.items.map(item=>item.str).join(' '));
      sheet.cleanup();
    }
    return pages;
  } finally { await task.destroy(); }
}
async function openFiles(files) {
  if ($('upload').disabled || !files.length) return;
  $('upload').disabled=true;
  $('status').className='';
  const errors=[];
  for (const file of files) {
    try {
      const pages=await extract(file);
      const doc=createDoc(file.name,pages.length+' page'+(pages.length===1?'':'s'),'',file.name,pages);
      docs.unshift(doc);
      select(doc);
    } catch(error) {
      errors.push(file.name+' — '+(error.name==='PasswordException'?'Unlock this PDF first.':error.message));
    }
  }
  $('files').value='';
  $('upload').disabled=false;
  $('status').className=errors.length?'error':'hint';
  $('status').textContent=errors.join(' ') || 'Drop PDF or TXT files here · 20 MB each';
}
$('upload').onclick=()=>$('files').click();
$('files').onchange=e=>openFiles([...e.target.files]);
const aside=document.querySelector('aside');
document.ondragover=e=>{e.preventDefault();aside.classList.add('drag');};
document.ondragleave=e=>{if(!e.relatedTarget) aside.classList.remove('drag');};
document.ondrop=e=>{e.preventDefault();aside.classList.remove('drag');openFiles([...e.dataTransfer.files]);};
$('status').className='hint';
for (const [name,title,period,filename,headings,questions] of samples) {
  const response=await fetch('./samples/'+filename);
  if (response.ok) docs.push(createDoc(name,title,period,filename,[await response.text()],headings,questions));
}
select(docs[0]);
