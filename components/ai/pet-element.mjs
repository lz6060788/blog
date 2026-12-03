/* Blog-owned, monochrome chat. Models and tools come from the independent Harness service. */
export function registerAiPet() {
  if (customElements.get('blog-ai-pet')) return;
  const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({close:'<path d="m6 6 12 12M6 18 18 6"/>',new:'<path d="M12 5v14M5 12h14"/>',history:'<path d="M3 11a9 9 0 1 1 2.5 7M3 5v6h6M12 7v5l3 2"/>',send:'<path d="M12 19V5m-6 6 6-6 6 6"/>',stop:'<rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor" stroke="none"/>',refresh:'<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M5 15a8 8 0 0 0 13 3"/>'})[name]}</svg>`;
  const sprite = '<span class="sprite" aria-hidden="true"></span>';
  // Reuse generated return poses; no interpolated or repainted frames.
  const playback = [0,1,2,3,2,1,0,4,5,4];
  const keyframes = playback.map((frame,i)=>`${i*100/playback.length}%{background-position:${frame%4*100/3}% ${Math.floor(frame/4)*100/3}%}`).join('');
  const styles = `@keyframes pet-idle{${keyframes}100%{background-position:0% 0%}}`;
  class AiPet extends HTMLElement {
    connectedCallback() {
      if(this.shadowRoot)return;
      this.attachShadow({mode:'open'});this.activeSession=null;this.access=null;this.sending=false;this.stickToBottom=true;
      const inline=this.hasAttribute('inline');
      const content=`<div class="surface"><header><div class="identity"><h2>小栖</h2><span>个人知识助手</span></div><div class="header-actions"><button class="icon-button history-toggle" aria-label="历史对话" title="历史对话" aria-expanded="false">${icon('history')}</button><button class="icon-button new" aria-label="新对话" title="新对话">${icon('new')}</button>${inline?'':`<button class="icon-button close" aria-label="关闭" title="关闭">${icon('close')}</button>`}</div></header><section class="history-menu" aria-label="历史对话" hidden><p>历史对话</p><div class="history-list"></div></section><div class="transcript" role="log" aria-label="对话内容" aria-live="off"></div><div class="composer-wrap"><div class="status" role="status" aria-live="polite"></div><a class="login" hidden>登录后继续 →</a><form class="composer"><textarea aria-label="消息" placeholder="聊点什么，或把一个想法画出来…" maxlength="12000" rows="1"></textarea><div class="composer-bottom"><div class="model-controls"><select class="models" aria-label="选择模型"><option value="">连接中…</option></select><button type="button" class="icon-button reload-models" aria-label="刷新可用模型" title="刷新可用模型">${icon('refresh')}</button></div><button class="submit send" type="submit" aria-label="发送" title="发送">${icon('send')}</button><button class="submit stop" type="button" aria-label="停止生成" title="停止生成" hidden>${icon('stop')}</button></div></form><p class="footnote">Enter 发送 · Shift + Enter 换行</p></div></div>`;
      this.shadowRoot.innerHTML=`<link rel="stylesheet" href="/plugins/ai-pet.css"><style>${styles}</style>${inline?`<section class="embedded">${content}</section>`:`<button class="pet" aria-label="打开小栖 AI 助手" aria-haspopup="dialog">${sprite}</button><dialog aria-label="小栖聊天">${content}</dialog>`}<dialog class="visual-dialog" aria-label="放大可视化"><div class="surface"><header><h2></h2><button class="icon-button visual-close" aria-label="关闭可视化" title="关闭">${icon('close')}</button></header><div class="visual-view"></div><footer>图表根据本次回答生成 · Esc 返回对话</footer></div></dialog>`;
      this.$=selector=>this.shadowRoot.querySelector(selector);
      this.$('.visual-close').onclick=()=>this.$('.visual-dialog').close();
      this.$('.visual-dialog').onclose=()=>{this.$('.visual-view').replaceChildren();this.visualTrigger?.focus()};
      const lang=this.getAttribute('lang')==='en'?'en':'zh';
      this.$('.login').href=`/${lang}/login?callbackUrl=${encodeURIComponent(location.pathname)}`;
      this.welcome();
      if(!inline){this.$('.pet').onclick=()=>{this.$('dialog').showModal();this.initialize();this.$('textarea').focus()};this.$('.close').onclick=()=>this.$('dialog').close();this.$('dialog').onclose=()=>{this.closeHistory();this.$('.pet').focus()};this.$('dialog').addEventListener('cancel',event=>{if(!this.$('.history-menu').hidden){event.preventDefault();this.closeHistory()}})}
      this.$('.history-toggle').onclick=()=>this.toggleHistory();
      this.$('.new').onclick=()=>this.newChat();
      this.$('.models').onchange=()=>this.changeModel();
      this.$('.reload-models').onclick=()=>this.models().catch(error=>this.error(error));
      this.$('.composer').onsubmit=event=>{event.preventDefault();this.send()};
      this.$('textarea').onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();this.send()}};
      this.$('textarea').oninput=()=>this.resizeInput();
      this.$('.stop').onclick=()=>this.stop();
      this.$('.transcript').onscroll=()=>{const area=this.$('.transcript');this.stickToBottom=area.scrollHeight-area.scrollTop-area.clientHeight<80};
      if(inline)this.initialize();
    }
    disconnectedCallback(){this.controller?.abort();clearTimeout(this.streamTimer);this.access=null}
    welcome(){
      this.$('.transcript').innerHTML=`<div class="welcome">${sprite}<h3>让想法，清楚一点。</h3><p>找一篇博文，回顾一次对话。<br>也可以，把复杂的事画出来。</p><div class="suggestions"><button type="button">把博文画成关系图 ↗</button><button type="button">用图表比较数据 ↗</button></div></div>`;
      const prompts=['检索我的博文，找一篇关于 AI 工作流的文章，读原文后用一张关系图梳理核心观点，附原文链接。','我想用图表比较一组数据。请先告诉我需要提供哪些信息。'];
      this.shadowRoot.querySelectorAll('.suggestions button').forEach((button,index)=>button.onclick=()=>{this.$('textarea').value=prompts[index];this.resizeInput();this.$('textarea').focus()});
    }
    async expandVisual(source,title,trigger){
      const {themedVisual}=await import('./visuals.mjs');
      const visual=themedVisual(source);if(!visual)return;
      visual.setAttribute('expanded','');
      this.visualTrigger=trigger;this.$('.visual-dialog h2').textContent=title;
      this.$('.visual-view').replaceChildren(visual);this.$('.visual-dialog').showModal();this.$('.visual-close').focus();
    }
    status(text,error=false){this.$('.status').textContent=text;this.$('.status').classList.toggle('error',error)}
    error(error){this.status(error.message||'连接暂时中断，请稍后重试。',true)}
    resizeInput(){const field=this.$('textarea');field.style.height='auto';field.style.height=`${Math.min(field.scrollHeight,140)}px`}
    async api(path,options={}){
      const response=await fetch('/api/ai'+path,{...options,credentials:'same-origin',headers:{'Content-Type':'application/json'},cache:'no-store'});
      if(!response.ok){this.$('.login').hidden=response.status!==401;const value=await response.json().catch(()=>({}));throw new Error(value.error||'AI 服务连接失败')}
      this.$('.login').hidden=true;
      return response.headers.get('content-type')?.includes('text/event-stream')?response:response.json();
    }
    async initialize(){if(this.initialized||this.initializing)return;this.initializing=true;this.status('正在连接…');try{await Promise.all([this.models(),this.sessions()]);this.initialized=true;this.status('')}catch(error){this.error(error)}finally{this.initializing=false}}
    async models(){
      const catalog=await this.api('/v1/models'),select=this.$('.models'),previous=select.value;select.replaceChildren();
      for(const group of catalog.groups){const parent=document.createElement('optgroup');parent.label=group.name;for(const model of group.models){parent.append(new Option(model.name||model.id,JSON.stringify({provider:group.id,model:model.id})))}select.append(parent)}
      const fallback=JSON.stringify({provider:catalog.default.provider,model:catalog.default.model});
      select.value=[...select.options].some(option=>option.value===previous)?previous:fallback;if(!select.value&&select.options.length)select.selectedIndex=0;
      if(!select.options.length)select.append(new Option('暂无可用模型',''));
      this.modelSelection=select.value;
      if(catalog.failures.length)this.status('部分模型暂不可用。',true);
    }
    async sessions(){const data=await this.api('/v1/sessions');this.history=data.sessions;this.renderHistory()}
    renderHistory(){const root=this.$('.history-list');root.replaceChildren();for(const session of this.history||[]){const button=document.createElement('button');button.textContent=session.title;button.setAttribute('aria-current',String(session.id===this.activeSession));button.onclick=()=>this.loadSession(session.id);root.append(button)}if(!root.children.length){const empty=document.createElement('div');empty.className='empty-history';empty.textContent='还没有历史对话';root.append(empty)}}
    closeHistory(){this.$('.history-menu').hidden=true;this.$('.history-toggle').setAttribute('aria-expanded','false')}
    async toggleHistory(){if(this.sending)return;const menu=this.$('.history-menu');if(!menu.hidden){this.closeHistory();return}menu.hidden=false;this.$('.history-toggle').setAttribute('aria-expanded','true');try{await this.sessions()}catch(error){this.error(error)}}
    newChat(){if(this.sending)return;this.activeSession=null;this.closeHistory();this.welcome();this.status('');this.$('textarea').focus()}
    async loadSession(id){if(this.sending)return;this.closeHistory();try{const value=await this.api(`/v1/sessions/${encodeURIComponent(id)}`);this.activeSession=id;await this.renderMessages(value.messages);if(value.selected){this.$('.models').value=JSON.stringify({provider:value.selected.provider,model:value.selected.model});this.modelSelection=this.$('.models').value}this.status('')}catch(error){this.error(error)}}
    async changeModel(){if(this.sending)return;const select=this.$('.models');try{if(this.activeSession&&select.value)await this.api(`/v1/sessions/${this.activeSession}/model`,{method:'PUT',body:select.value});this.modelSelection=select.value;this.status('')}catch(error){select.value=this.modelSelection||'';this.error(error)}}
    bubble(role,text){const article=document.createElement('article');article.className=`message ${role}`;article.setAttribute('aria-label',role==='user'?'你':'小栖');const content=document.createElement('div');content.className='body';content.textContent=text;article.append(content);this.$('.transcript').append(article);return content}
    inlineText(element,text){
      let cursor=0;
      const pattern=/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|(https?:\/\/[^\s<>"`，。；）)]+)/g;
      for(const match of text.matchAll(pattern)){element.append(document.createTextNode(text.slice(cursor,match.index)));if(match[1]||match[5]){try{const url=new URL(match[2]||match[5]);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error();const link=document.createElement('a');link.textContent=match[1]||'查看原文 ↗';link.title=url.href;link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';element.append(link)}catch{element.append(document.createTextNode(match[0]))}}else{const tag=document.createElement(match[3]?'strong':'code');if(match[3])this.inlineText(tag,match[3]);else tag.textContent=match[4];element.append(tag)}cursor=match.index+match[0].length}element.append(document.createTextNode(text.slice(cursor)));
    }
    textBlocks(element,text){
      for(const block of text.trim().split(/\n\s*\n/)){if(!block)continue;const lines=block.split('\n');if(lines.length>=2&&/^\s*\|?\s*:?-{3,}/.test(lines[1])&&lines[0].includes('|')){const wrap=document.createElement('div');wrap.className='table-wrap';const table=document.createElement('table');for(const [index,line] of lines.entries()){if(index===1)continue;const row=document.createElement('tr');for(const cell of line.trim().replace(/^\||\|$/g,'').split('|')){const node=document.createElement(index===0?'th':'td');this.inlineText(node,cell.trim());row.append(node)}const section=document.createElement(index===0?'thead':'tbody');section.append(row);table.append(section)}wrap.append(table);element.append(wrap)}else if(lines.every(line=>/^\s*(?:[-*]|\d+\.)\s/.test(line))){const list=document.createElement(/^\s*\d+\./.test(lines[0])?'ol':'ul');for(const line of lines){const li=document.createElement('li');this.inlineText(li,line.replace(/^\s*(?:[-*]|\d+\.)\s+/,''));list.append(li)}element.append(list)}else{const heading=/^#{1,6}\s/.test(block),quote=/^>\s/.test(block);const node=document.createElement(heading?'h3':quote?'blockquote':'p');this.inlineText(node,block.replace(heading?/^#{1,6}\s+/:quote?/^>\s?/gm:/(?!)/,''));element.append(node)}}
    }
    async renderContent(element,text,streaming=false){
      const revision=(element.renderRevision||0)+1;element.renderRevision=revision;
      const fragment=document.createDocumentFragment(),pattern=/```([^\n`]*)\n([\s\S]*?)\n```/g;let cursor=0;
      for(const match of text.matchAll(pattern)){
        this.textBlocks(fragment,text.slice(cursor,match.index));let visual;
        if(match[1].trim()==='json'){try{const visuals=await import('./visuals.mjs');visual=visuals.createVisualCard(match[2],(...args)=>this.expandVisual(...args))}catch{}}
        if(visual)fragment.append(visual);
        else if(/"\$dsh"\s*:\s*"vis\//.test(match[2])){
          const fallback=document.createElement('section');fallback.className='visual-unavailable';
          const title=document.createElement('p');title.textContent='这张图暂时未能生成';
          const description=document.createElement('p');description.textContent='回答已保留，可以请小栖重新绘制。';
          const retry=document.createElement('button');retry.type='button';retry.textContent='重新绘制 ↻';
          retry.onclick=()=>{if(this.sending)return;this.$('textarea').value='上一张图表未能显示，请依据同一份内容重新绘制，简化图形并检查可视化格式。只输出一张有效的图和一句说明，不要重复长篇正文。';this.resizeInput();this.send()};
          fallback.append(title,description,retry);fragment.append(fallback);
        }else{const pre=document.createElement('pre');pre.textContent=match[2];fragment.append(pre)}
        cursor=match.index+match[0].length;
      }
      const tail=text.slice(cursor),pending=streaming?tail.indexOf('```'):-1;
      this.textBlocks(fragment,pending<0?tail:tail.slice(0,pending));
      if(pending>=0){const placeholder=document.createElement('div');placeholder.className='visual-pending';placeholder.textContent=tail.slice(pending).includes('vis/v1')?'正在绘制图表…':'正在整理内容…';fragment.append(placeholder)}
      if(element.renderRevision===revision)element.replaceChildren(fragment);
    }
    streamContent(element,text){
      this.streamText=text;if(this.streamTimer)return;
      this.streamTimer=setTimeout(async()=>{this.streamTimer=null;await this.renderContent(element,this.streamText,true);this.bottom()},350);
    }
    async renderMessages(messages){this.$('.transcript').replaceChildren();if(!messages.length){this.welcome();return}for(const message of messages){const element=this.bubble(message.role,message.text);if(message.role==='assistant')await this.renderContent(element,message.text)}this.bottom(true)}
    bottom(force=false){if(force||this.stickToBottom){const area=this.$('.transcript');area.scrollTop=area.scrollHeight}}
    busy(value){this.sending=value;this.$('.send').hidden=value;this.$('.stop').hidden=!value;for(const selector of ['.models','.reload-models','.new','.history-toggle'])this.$(selector).disabled=value}
    async send(){
      if(this.sending)return;const field=this.$('textarea'),text=field.value.trim();if(!text)return;
      this.closeHistory();this.busy(true);this.controller=new AbortController();this.streamText='';let live;
      try{
        if(!this.activeSession){const created=await this.api('/v1/sessions',{method:'POST',body:'{}'});this.activeSession=created.id;if(this.$('.models').value)await this.api(`/v1/sessions/${this.activeSession}/model`,{method:'PUT',body:this.$('.models').value})}
        this.$('.welcome')?.remove();this.bubble('user',text);field.value='';this.resizeInput();live=this.bubble('assistant','');live.classList.add('typing');this.bottom(true);this.status('正在思考…');
        const response=await this.api(`/v1/sessions/${this.activeSession}/messages`,{method:'POST',body:JSON.stringify({text}),signal:this.controller.signal});
        const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',complete=false;this.streamText='';
        while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let boundary;while((boundary=buffer.indexOf('\n\n'))>=0){const packet=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);const kind=packet.match(/^event: (.+)$/m)?.[1],raw=packet.match(/^data: (.+)$/m)?.[1];if(!raw)continue;const data=JSON.parse(raw);if(kind==='delta'){this.streamContent(live,this.streamText+data.text)}if(kind==='done'){clearTimeout(this.streamTimer);this.streamTimer=null;await this.renderMessages(data.messages);complete=true;this.status('')}if(kind==='error')throw new Error(data.error)}}
        if(!complete)throw new Error('连接中断，可从历史对话继续。');await this.sessions();
      }catch(error){clearTimeout(this.streamTimer);this.streamTimer=null;if(error.name==='AbortError')this.status('已停止。');else this.error(error);if(live){live.classList.remove('typing');if(this.streamText){await this.renderContent(live,this.streamText,true);const pending=live.querySelector('.visual-pending');if(pending)pending.textContent='图表尚未生成完整，可继续对话。'}else live.textContent='本次回答未完成。'}}finally{this.busy(false);this.controller=null}
    }
    async stop(){this.controller?.abort();if(this.activeSession)try{await this.api(`/v1/sessions/${this.activeSession}/cancel`,{method:'POST',body:'{}'})}catch{}this.status('已停止。')}
  }
  customElements.define('blog-ai-pet',AiPet);
}
