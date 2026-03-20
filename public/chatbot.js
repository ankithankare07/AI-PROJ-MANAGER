// AI Chatbot - paste this entire script before </body> in both index.html and landing.html

(function() {
  // ── Inject Styles ──
  const style = document.createElement('style');
  style.textContent = `
    #aibot-bubble {
      position: fixed; bottom: 24px; right: 24px; z-index: 9999;
      width: 54px; height: 54px; border-radius: 50%;
      background: linear-gradient(135deg, #e8731a, #f59a3a);
      box-shadow: 0 4px 20px rgba(232,115,26,0.4);
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      font-size: 24px; transition: transform 0.2s, box-shadow 0.2s;
      border: none; outline: none;
    }
    #aibot-bubble:hover { transform: scale(1.1); box-shadow: 0 6px 28px rgba(232,115,26,0.5); }
    #aibot-bubble .notif {
      position: absolute; top: -2px; right: -2px;
      width: 14px; height: 14px; border-radius: 50%;
      background: #f26c6c; border: 2px solid #080810;
      display: none;
    }
    #aibot-window {
      position: fixed; bottom: 90px; right: 24px; z-index: 9998;
      width: 360px; height: 520px; max-height: 80vh;
      background: #0f0f1a; border: 1px solid rgba(255,255,255,0.11);
      border-radius: 16px; display: none; flex-direction: column;
      box-shadow: 0 20px 60px rgba(0,0,0,0.6);
      animation: botIn 0.25s ease;
      overflow: hidden;
    }
    #aibot-window.open { display: flex; }
    @keyframes botIn { from { opacity:0; transform: translateY(16px) scale(0.97); } to { opacity:1; transform: none; } }
    #aibot-header {
      background: linear-gradient(135deg, #1a1a28, #14141f);
      padding: 14px 16px; display: flex; align-items: center; gap: 10px;
      border-bottom: 1px solid rgba(255,255,255,0.07); flex-shrink: 0;
    }
    #aibot-avatar {
      width: 34px; height: 34px; border-radius: 50%;
      background: linear-gradient(135deg, #e8731a, #f59a3a);
      display: flex; align-items: center; justify-content: center;
      font-size: 16px; flex-shrink: 0;
    }
    #aibot-header-info { flex: 1; }
    #aibot-header-info h4 { font-size: 13px; font-weight: 600; color: #f2f2fa; margin: 0; font-family: 'Outfit', sans-serif; }
    #aibot-header-info p { font-size: 10px; color: #3dd68c; margin: 0; font-family: 'Outfit', sans-serif; }
    #aibot-close {
      width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);
      background: transparent; color: #9090b0; cursor: pointer; font-size: 14px;
      display: flex; align-items: center; justify-content: center; transition: all 0.15s;
    }
    #aibot-close:hover { background: rgba(255,255,255,0.07); color: #f2f2fa; }
    #aibot-messages {
      flex: 1; overflow-y: auto; padding: 14px; display: flex;
      flex-direction: column; gap: 10px; scroll-behavior: smooth;
    }
    #aibot-messages::-webkit-scrollbar { width: 3px; }
    #aibot-messages::-webkit-scrollbar-thumb { background: #1a1a28; border-radius: 2px; }
    .bot-msg, .user-msg {
      max-width: 88%; padding: 10px 13px; border-radius: 12px;
      font-size: 13px; line-height: 1.6; font-family: 'Outfit', sans-serif;
      animation: msgIn 0.2s ease;
    }
    @keyframes msgIn { from { opacity:0; transform: translateY(6px); } to { opacity:1; transform: none; } }
    .bot-msg {
      background: #1a1a28; color: #d0d0e8; border: 1px solid rgba(255,255,255,0.07);
      border-bottom-left-radius: 4px; align-self: flex-start;
    }
    .user-msg {
      background: linear-gradient(135deg, #e8731a, #f59a3a);
      color: #fff; border-bottom-right-radius: 4px; align-self: flex-end;
    }
    .bot-msg.typing { color: #55556a; font-style: italic; }
    .bot-msg strong { color: #f59a3a; }
    .bot-msg code {
      background: #080810; padding: 1px 5px; border-radius: 4px;
      font-family: monospace; font-size: 12px; color: #a99af9;
    }
    .bot-msg pre {
      background: #080810; padding: 8px 10px; border-radius: 8px; margin-top: 6px;
      overflow-x: auto; font-family: monospace; font-size: 11px; color: #9090b0;
      border: 1px solid rgba(255,255,255,0.06);
    }
    .quick-btns {
      display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px;
    }
    .quick-btn {
      font-size: 11px; padding: 4px 10px; border-radius: 16px;
      background: rgba(232,115,26,0.12); border: 1px solid rgba(232,115,26,0.25);
      color: #f59a3a; cursor: pointer; font-family: 'Outfit', sans-serif;
      transition: all 0.15s; white-space: nowrap;
    }
    .quick-btn:hover { background: rgba(232,115,26,0.22); }
    #aibot-input-row {
      padding: 12px; border-top: 1px solid rgba(255,255,255,0.07);
      display: flex; gap: 8px; align-items: flex-end; flex-shrink: 0;
      background: #0f0f1a;
    }
    #aibot-input {
      flex: 1; background: #1a1a28; border: 1px solid rgba(255,255,255,0.11);
      border-radius: 10px; padding: 9px 12px; color: #f2f2fa;
      font-size: 13px; font-family: 'Outfit', sans-serif;
      resize: none; outline: none; max-height: 100px; min-height: 38px;
      transition: border-color 0.15s; line-height: 1.4;
    }
    #aibot-input:focus { border-color: #e8731a; }
    #aibot-input::placeholder { color: #55556a; }
    #aibot-send {
      width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
      background: linear-gradient(135deg, #e8731a, #f59a3a);
      border: none; color: #fff; cursor: pointer; font-size: 16px;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s;
    }
    #aibot-send:hover { transform: scale(1.05); }
    #aibot-send:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
  `;
  document.head.appendChild(style);

  // ── Inject HTML ──
  const html = `
    <button id="aibot-bubble" title="Ask AI Assistant">🤖<div class="notif" id="bot-notif"></div></button>
    <div id="aibot-window">
      <div id="aibot-header">
        <div id="aibot-avatar">🤖</div>
        <div id="aibot-header-info">
          <h4>AI Project Assistant</h4>
          <p>● Online — Ask me anything</p>
        </div>
        <button id="aibot-close">✕</button>
      </div>
      <div id="aibot-messages" id="aibot-msgs"></div>
      <div id="aibot-input-row">
        <textarea id="aibot-input" placeholder="Ask a question or paste an error..." rows="1"></textarea>
        <button id="aibot-send">➤</button>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);

  // ── State ──
  const msgs = document.getElementById('aibot-messages');
  const input = document.getElementById('aibot-input');
  const sendBtn = document.getElementById('aibot-send');
  const win = document.getElementById('aibot-window');
  const bubble = document.getElementById('aibot-bubble');
  const notif = document.getElementById('bot-notif');
  let history = [];
  let opened = false;

  // ── Open/Close ──
  bubble.addEventListener('click', () => {
    opened = !opened;
    win.classList.toggle('open', opened);
    notif.style.display = 'none';
    if (opened && msgs.children.length === 0) showWelcome();
    if (opened) input.focus();
  });
  document.getElementById('aibot-close').addEventListener('click', () => {
    opened = false; win.classList.remove('open');
  });

  // ── Welcome ──
  function showWelcome() {
    const name = getUserName();
    addBotMsg(`👋 Hey${name ? ' ' + name.split(' ')[0] : ''}! I'm your AI Project Assistant.\n\nI can help you with:\n• 🐛 Debug errors from your app\n• 📋 Answer project questions\n• 💡 Give coding advice\n• ⚡ Explain any concept\n\nWhat do you need help with?`, true);
  }

  function getUserName() {
    try { return JSON.parse(localStorage.getItem('aipm_user') || '{}').name || ''; }
    catch(e) { return ''; }
  }

  // ── Add Messages ──
  function addBotMsg(text, showQuick = false) {
    const div = document.createElement('div');
    div.className = 'bot-msg';
    div.innerHTML = formatMsg(text);
    if (showQuick) {
      const qd = document.createElement('div');
      qd.className = 'quick-btns';
      const questions = ['🐛 Fix an error', '📋 Project tips', '⚡ How to use app', '🤖 AI features'];
      questions.forEach(q => {
        const btn = document.createElement('button');
        btn.className = 'quick-btn'; btn.textContent = q;
        btn.onclick = () => { input.value = q; sendMessage(); };
        qd.appendChild(btn);
      });
      div.appendChild(qd);
    }
    msgs.appendChild(div);
    scrollBottom();
    return div;
  }

  function addUserMsg(text) {
    const div = document.createElement('div');
    div.className = 'user-msg';
    div.textContent = text;
    msgs.appendChild(div);
    scrollBottom();
  }

  function addTyping() {
    const div = document.createElement('div');
    div.className = 'bot-msg typing';
    div.id = 'bot-typing';
    div.textContent = '🤖 Thinking...';
    msgs.appendChild(div);
    scrollBottom();
    return div;
  }

  function formatMsg(text) {
    return text
      .replace(/```([\s\S]*?)```/g, '<pre>$1</pre>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br/>');
  }

  function scrollBottom() {
    msgs.scrollTop = msgs.scrollHeight;
  }

  // ── Send Message ──
  async function sendMessage() {
    const text = input.value.trim();
    if (!text) return;
    input.value = ''; input.style.height = 'auto';
    addUserMsg(text);
    sendBtn.disabled = true;
    const typing = addTyping();
    history.push({ role: 'user', content: text });

    try {
  typing.remove();
  const reply = getSmartReply(text);
  history.push({ role: 'assistant', content: reply });
  addBotMsg(reply);
} catch(e) {
  typing.remove();
  addBotMsg('Sorry, something went wrong. Try again!');
}
    sendBtn.disabled = false;
    input.focus();
  }

  // ── Smart Offline Replies ──
  function getSmartReply(text) {
    const t = text.toLowerCase();
    if (t.includes('error') || t.includes('cannot') || t.includes('failed') || t.includes('not working')) {
      if (t.includes('connection refused') || t.includes('localhost')) return '🔧 **Connection Refused Error**\n\nThis means your server is not running!\n\n**Fix:**\n1. Open VS Code terminal\n2. Navigate to your project: `cd "Z:\\NEW PROJECT"`\n3. Run: `node server.js`\n4. Keep terminal open while using the app';
      if (t.includes('module') || t.includes('require')) return '🔧 **Module Not Found Error**\n\nYou need to install dependencies!\n\n**Fix:**\n```\nnpm install\n```\nRun this in your project folder then try `node server.js` again.';
      if (t.includes('port') || t.includes('3000')) return '🔧 **Port Already In Use**\n\nSomething else is using port 3000.\n\n**Fix:**\n```\nnpx kill-port 3000\nnode server.js\n```';
      return '🔧 **Error Detected!**\n\nTo fix this:\n1. Copy the **exact error message** from your terminal\n2. Paste it here and I\'ll give you the exact fix!\n\nCommon fixes:\n• `npm install` — missing packages\n• `node server.js` — server not running\n• Check file is in `public/` folder';
    }
    if (t.includes('group') || t.includes('create')) return '📋 **Creating a Group**\n\n1. Go to `http://localhost:3000`\n2. Type your **Group Name** (e.g. "CS Final Project")\n3. Type your **Subject**\n4. Click **Create Group →**\n\nThen add members and tasks!';
    if (t.includes('task')) return '✅ **Managing Tasks**\n\n• Click **+ Task** button (top right)\n• Assign to a team member\n• Set priority: High 🔥 / Medium / Low\n• Add a deadline\n• Click task to mark it done!\n\nUse the **Analytics tab** to see task charts per member.';
    if (t.includes('member') || t.includes('team')) return '👥 **Adding Team Members**\n\n1. Click **+ Member** button\n2. Enter their name and role\n3. Each member gets a color-coded avatar\n\nThe **Team tab** shows each member\'s progress bar with % completion!';
    if (t.includes('meeting')) return '📅 **Logging Meetings**\n\n1. Click **+ Meeting** button\n2. Add title, date, notes and attendees\n3. Click **📋 Summary** to get an AI-generated meeting summary!\n\nAll past meetings are saved permanently.';
    if (t.includes('decision')) return '💡 **Logging Decisions**\n\nGo to **Decisions tab** → **+ Log decision**\n\nRecord every important group decision with who made it. The AI references these when giving recommendations!';
    if (t.includes('ai') || t.includes('insight') || t.includes('recommend')) return '🤖 **AI Insights Tab**\n\nClick the **🤖 AI Insights** tab in the sidebar!\n\nThe AI will:\n• Detect overloaded members\n• Find idle members with no tasks\n• Alert about overdue tasks\n• Show deadline reminders by urgency\n\nClick **↻ Refresh** to get latest insights.';
    if (t.includes('analytics') || t.includes('chart') || t.includes('graph')) return '📊 **Analytics Tab**\n\nClick **📈 Analytics** in sidebar!\n\nYou get **5 live charts:**\n• Bar chart — completion by member\n• Donut — task status overview\n• Pie — priority breakdown\n• Polar — tasks per member\n• Radar — workload balance';
    if (t.includes('hello') || t.includes('hi') || t.includes('hey')) return '👋 **Hey there!**\n\nI\'m your AI Project Assistant! I can help you:\n\n• 🐛 Fix errors from your terminal\n• 📋 Explain how to use any feature\n• 💡 Give project management tips\n• ⚡ Answer any coding question\n\nWhat do you need help with?';
    return '🤖 **I\'m here to help!**\n\nTry asking me:\n• "How do I add a member?"\n• "How to fix connection refused error"\n• "How do I see analytics?"\n• Or paste any error message from your terminal!\n\nI\'ll give you instant answers! 💪';
  }

  // ── System Prompt ──
  function buildSystemPrompt() {
    const user = getUserName();
    const page = window.location.pathname.includes('landing') ? 'landing page' : 'dashboard';
    return `You are an AI assistant built into the "AI Group Project Manager" app — a Node.js web application for student group projects.

You are currently on the ${page}.
${user ? `The logged in user is: ${user}` : ''}

THE APP HAS THESE FEATURES:
- Dashboard with metrics (members, tasks, progress, overdue, meetings)
- Tasks tab with filters (All, Todo, Done, High priority, Overdue)
- Team tab with member progress bars showing % completion per person
- Analytics tab with 5 Chart.js graphs (bar, donut, pie, polar, radar)
- Meetings tab to log meetings and get AI-generated summaries
- Decisions tab to log group decisions permanently
- AI Insights tab with smart recommendations and deadline reminders
- Google Sign-in on landing page

TECH STACK: Node.js, Express, JSON file database (database.json), vanilla HTML/CSS/JS, Chart.js

YOUR JOB:
1. Help fix errors — give exact terminal commands and code fixes
2. Explain app features clearly with step-by-step instructions
3. Answer project management questions
4. Give coding advice for Node.js/JavaScript
5. Be friendly, concise and helpful

Always use **bold** for important terms, \`code\` for commands/code, and keep responses clear and actionable.
Never say you cannot help — always give the best answer you can.`;
  }

  // ── Auto-resize textarea ──
  input.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 100) + 'px';
  });

  // ── Send on Enter (Shift+Enter for newline) ──
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });
  sendBtn.addEventListener('click', sendMessage);

  // ── Show notif after 3 seconds ──
  setTimeout(() => {
    if (!opened) { notif.style.display = 'block'; }
  }, 3000);

})();
