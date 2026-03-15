/**
 * agent-builder.js — In-app Agent Builder
 *
 * Lets the user BUILD, CONFIGURE and RUN their own agent
 * directly inside the website — no external tools needed.
 *
 * Users can:
 *  - Set the agent name, personality, goal
 *  - Add/remove/edit tools the agent can use
 *  - Define what each tool does
 *  - Test the agent live
 *  - Save and deploy the agent to power the Voice Order tab
 */

// ─── Agent Store ──────────────────────────────────────────────────────────────
let builtAgent = JSON.parse(localStorage.getItem('vaom_built_agent') || 'null');

function saveBuiltAgent() {
  localStorage.setItem('vaom_built_agent', JSON.stringify(builtAgent));
}

// ─── Default agent template ───────────────────────────────────────────────────
const DEFAULT_AGENT = {
  name:        'My Order Agent',
  role:        'You are a smart voice ordering assistant for India. You help users order food, products, groceries and medicines from Swiggy, Zomato, Amazon, Flipkart, Myntra, Blinkit, 1mg and more.',
  goal:        'Understand what user wants, find it in the catalog, confirm details, then place the order.',
  tone:        'friendly',
  language:    'en-IN',
  tools: [
    {
      id:          'tool_search',
      name:        'search_product',
      label:       '🔍 Search Product',
      description: 'Search the product catalog for any item the user wants',
      enabled:     true,
      builtin:     true,
    },
    {
      id:          'tool_place',
      name:        'place_order',
      label:       '📦 Place Order',
      description: 'Place a confirmed order and save it to order history',
      enabled:     true,
      builtin:     true,
    },
    {
      id:          'tool_modify',
      name:        'modify_order',
      label:       '✏️ Modify Order',
      description: 'Change quantity, size, color or notes of an existing order',
      enabled:     true,
      builtin:     true,
    },
    {
      id:          'tool_cancel',
      name:        'cancel_order',
      label:       '🗑️ Cancel Order',
      description: 'Cancel or delete an existing order by name or ID',
      enabled:     true,
      builtin:     true,
    },
    {
      id:          'tool_list',
      name:        'list_orders',
      label:       '📋 List Orders',
      description: 'Get all current orders to find order IDs for modify/cancel',
      enabled:     true,
      builtin:     true,
    },
  ],
  maxLoops:    5,
  deployed:    false,
  createdAt:   new Date().toISOString(),
};

// ══════════════════════════════════════════════════════════════════════════════
//  RENDER AGENT BUILDER PAGE
// ══════════════════════════════════════════════════════════════════════════════
function renderAgentBuilder() {
  const agent = builtAgent || { ...DEFAULT_AGENT, tools: DEFAULT_AGENT.tools.map(t=>({...t})) };

  document.getElementById('agent-builder-page').innerHTML = `
    <div class="orders-content">
      <div class="page-header">
        <h2>🤖 Agent Builder</h2>
        <div style="font-size:.8rem;color:var(--muted)">Build and deploy your own AI agent</div>
      </div>

      <!-- Status bar -->
      <div class="ab-status-bar" id="ab-status-bar">
        ${builtAgent?.deployed
          ? `<span class="ab-deployed">✅ Agent "<strong>${builtAgent.name}</strong>" is LIVE — powering Voice Order</span>`
          : `<span class="ab-not-deployed">⚡ No agent deployed yet — Voice Order uses local fallback</span>`}
      </div>

      <!-- STEP 1: Identity -->
      <div class="ab-card">
        <div class="ab-card-header">
          <span class="ab-step-num">1</span>
          <div>
            <div class="ab-card-title">Agent Identity</div>
            <div class="ab-card-sub">Give your agent a name and personality</div>
          </div>
        </div>
        <div class="ab-fields">
          <div class="ab-field">
            <label>Agent Name</label>
            <input type="text" id="ab-name" value="${agent.name}" placeholder="e.g. My Smart Order Bot"
              oninput="abUpdate('name', this.value)"/>
          </div>
          <div class="ab-field">
            <label>Tone</label>
            <select id="ab-tone" onchange="abUpdate('tone', this.value)">
              <option value="friendly"   ${agent.tone==='friendly'  ?'selected':''}>😊 Friendly & casual</option>
              <option value="formal"     ${agent.tone==='formal'    ?'selected':''}>💼 Formal & professional</option>
              <option value="concise"    ${agent.tone==='concise'   ?'selected':''}>⚡ Short & direct</option>
              <option value="enthusiastic" ${agent.tone==='enthusiastic'?'selected':''}>🎉 Enthusiastic</option>
            </select>
          </div>
          <div class="ab-field ab-field-full">
            <label>Agent Role / System Prompt</label>
            <textarea id="ab-role" rows="3" placeholder="Describe what this agent is and who it serves…"
              oninput="abUpdate('role', this.value)">${agent.role}</textarea>
          </div>
          <div class="ab-field ab-field-full">
            <label>Agent Goal</label>
            <textarea id="ab-goal" rows="2" placeholder="What should this agent accomplish?"
              oninput="abUpdate('goal', this.value)">${agent.goal}</textarea>
          </div>
        </div>
      </div>

      <!-- STEP 2: Tools -->
      <div class="ab-card">
        <div class="ab-card-header">
          <span class="ab-step-num">2</span>
          <div>
            <div class="ab-card-title">Agent Tools</div>
            <div class="ab-card-sub">Choose what your agent can do — toggle tools on/off</div>
          </div>
        </div>
        <div class="ab-tools-list" id="ab-tools-list">
          ${agent.tools.map(tool => `
            <div class="ab-tool-row ${tool.enabled?'enabled':''}" id="ab-tool-${tool.id}">
              <div class="ab-tool-left">
                <label class="ab-toggle">
                  <input type="checkbox" ${tool.enabled?'checked':''} onchange="abToggleTool('${tool.id}', this.checked)"/>
                  <span class="ab-toggle-slider"></span>
                </label>
                <div class="ab-tool-info">
                  <div class="ab-tool-label">${tool.label}</div>
                  <div class="ab-tool-desc" id="ab-tool-desc-${tool.id}">${tool.description}</div>
                </div>
              </div>
              ${tool.builtin ? '<span class="ab-builtin-tag">built-in</span>' : `<button class="ab-remove-tool" onclick="abRemoveTool('${tool.id}')">✕</button>`}
            </div>
          `).join('')}
        </div>
        <button class="ab-add-tool-btn" onclick="abShowAddTool()">+ Add Custom Tool</button>

        <!-- Add tool form (hidden by default) -->
        <div class="ab-add-tool-form" id="ab-add-tool-form" style="display:none">
          <div class="ab-fields" style="margin-top:12px">
            <div class="ab-field">
              <label>Tool Name (no spaces)</label>
              <input type="text" id="ab-new-tool-name" placeholder="e.g. get_discount"/>
            </div>
            <div class="ab-field">
              <label>Display Label</label>
              <input type="text" id="ab-new-tool-label" placeholder="e.g. 🏷️ Get Discount"/>
            </div>
            <div class="ab-field ab-field-full">
              <label>What does this tool do?</label>
              <input type="text" id="ab-new-tool-desc" placeholder="e.g. Get available discount codes for an item"/>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px">
            <button class="slip-btn primary" onclick="abAddCustomTool()">Add Tool</button>
            <button class="slip-btn ghost" onclick="document.getElementById('ab-add-tool-form').style.display='none'">Cancel</button>
          </div>
        </div>
      </div>

      <!-- STEP 3: Behaviour -->
      <div class="ab-card">
        <div class="ab-card-header">
          <span class="ab-step-num">3</span>
          <div>
            <div class="ab-card-title">Behaviour Settings</div>
            <div class="ab-card-sub">Fine-tune how the agent thinks and responds</div>
          </div>
        </div>
        <div class="ab-fields">
          <div class="ab-field">
            <label>Max Tool Loops</label>
            <input type="number" id="ab-loops" value="${agent.maxLoops}" min="1" max="10"
              oninput="abUpdate('maxLoops', +this.value)"/>
            <span style="font-size:.7rem;color:var(--muted)">How many tool calls before giving up (1-10)</span>
          </div>
          <div class="ab-field">
            <label>Response Language</label>
            <select id="ab-lang" onchange="abUpdate('language', this.value)">
              <option value="en-IN" ${agent.language==='en-IN'?'selected':''}>🇮🇳 English (India)</option>
              <option value="en-US" ${agent.language==='en-US'?'selected':''}>🇺🇸 English (US)</option>
              <option value="hi"    ${agent.language==='hi'   ?'selected':''}>🇮🇳 Hindi</option>
            </select>
          </div>
        </div>
      </div>

      <!-- STEP 4: Test -->
      <div class="ab-card">
        <div class="ab-card-header">
          <span class="ab-step-num">4</span>
          <div>
            <div class="ab-card-title">Test Your Agent</div>
            <div class="ab-card-sub">Try it before deploying</div>
          </div>
        </div>
        <div class="ab-test-area">
          <div class="ab-test-log" id="ab-test-log">
            <div class="ab-log-placeholder">Agent test output will appear here…</div>
          </div>
          <div class="ab-test-input-row">
            <input type="text" id="ab-test-input" class="manual-input"
              placeholder='e.g. "I want masala dosa from Swiggy"'
              onkeydown="if(event.key==='Enter') abTestAgent()"/>
            <button class="manual-submit" onclick="abTestAgent()">Test ↗</button>
          </div>
          <div class="vep-commands" style="margin-top:8px">
            <span class="vep-cmd" onclick="document.getElementById('ab-test-input').value='I want masala dosa from Swiggy'">"masala dosa"</span>
            <span class="vep-cmd" onclick="document.getElementById('ab-test-input').value='buy Nike shoes size 9 black'">"Nike shoes"</span>
            <span class="vep-cmd" onclick="document.getElementById('ab-test-input').value='cancel my last order'">"cancel order"</span>
            <span class="vep-cmd" onclick="document.getElementById('ab-test-input').value='modify order of dosa quantity 2'">"modify order"</span>
          </div>
        </div>
      </div>

      <!-- Deploy button -->
      <div class="ab-deploy-row">
        <button class="ab-deploy-btn" id="ab-deploy-btn" onclick="abDeployAgent()">
          🚀 Save &amp; Deploy Agent
        </button>
        <button class="slip-btn ghost" onclick="abResetAgent()">↺ Reset to Default</button>
      </div>
    </div>
  `;
}

// ══════════════════════════════════════════════════════════════════════════════
//  BUILDER ACTIONS
// ══════════════════════════════════════════════════════════════════════════════
function abGetDraftAgent() {
  // Build current draft from form values
  const base = builtAgent || { ...DEFAULT_AGENT, tools: DEFAULT_AGENT.tools.map(t=>({...t})) };
  return {
    ...base,
    name:     (document.getElementById('ab-name')?.value  || base.name).trim(),
    role:     (document.getElementById('ab-role')?.value  || base.role).trim(),
    goal:     (document.getElementById('ab-goal')?.value  || base.goal).trim(),
    tone:     document.getElementById('ab-tone')?.value   || base.tone,
    language: document.getElementById('ab-lang')?.value   || base.language,
    maxLoops: +(document.getElementById('ab-loops')?.value|| base.maxLoops),
  };
}

function abUpdate(field, value) {
  // Live update — store in temp draft
  if (!builtAgent) builtAgent = { ...DEFAULT_AGENT, tools: DEFAULT_AGENT.tools.map(t=>({...t})) };
  builtAgent[field] = value;
}

function abToggleTool(toolId, enabled) {
  if (!builtAgent) builtAgent = { ...DEFAULT_AGENT, tools: DEFAULT_AGENT.tools.map(t=>({...t})) };
  const tool = builtAgent.tools.find(t => t.id === toolId);
  if (tool) tool.enabled = enabled;
  const row = document.getElementById('ab-tool-' + toolId);
  if (row) row.classList.toggle('enabled', enabled);
}

function abShowAddTool() {
  const form = document.getElementById('ab-add-tool-form');
  if (form) form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

function abAddCustomTool() {
  const name  = document.getElementById('ab-new-tool-name')?.value.trim().replace(/\s+/g,'_');
  const label = document.getElementById('ab-new-tool-label')?.value.trim();
  const desc  = document.getElementById('ab-new-tool-desc')?.value.trim();

  if (!name || !label || !desc) { showToast('Fill in all tool fields','error'); return; }
  if (!builtAgent) builtAgent = { ...DEFAULT_AGENT, tools: DEFAULT_AGENT.tools.map(t=>({...t})) };

  const newTool = {
    id:          'tool_custom_' + Date.now(),
    name,
    label,
    description: desc,
    enabled:     true,
    builtin:     false,
  };
  builtAgent.tools.push(newTool);
  showToast(`Tool "${label}" added!`);
  renderAgentBuilder();
}

function abRemoveTool(toolId) {
  if (!builtAgent) return;
  builtAgent.tools = builtAgent.tools.filter(t => t.id !== toolId);
  renderAgentBuilder();
}

function abResetAgent() {
  if (!confirm('Reset agent to default? Your customisations will be lost.')) return;
  builtAgent = null;
  localStorage.removeItem('vaom_built_agent');
  renderAgentBuilder();
  showToast('Agent reset to default');
}

// ── Test agent ────────────────────────────────────────────────────────────────
async function abTestAgent() {
  const input = document.getElementById('ab-test-input')?.value.trim();
  if (!input) return;

  const log = document.getElementById('ab-test-log');
  if (!log) return;

  const agent = abGetDraftAgent();

  // Add user message
  log.innerHTML += `<div class="ab-log-user">👤 You: ${input}</div>`;
  log.innerHTML += `<div class="ab-log-thinking" id="ab-thinking">🤖 ${agent.name} is thinking…</div>`;
  log.scrollTop = log.scrollHeight;

  const apiKey = localStorage.getItem('vaom_api_key') || '';
  if (!apiKey) {
    document.getElementById('ab-thinking')?.remove();
    log.innerHTML += `<div class="ab-log-error">❌ No API key. Go to ⚙️ Settings first.</div>`;
    return;
  }

  const enabledTools = agent.tools.filter(t => t.enabled && t.builtin);
  const toolDefs     = AGENT_TOOLS.filter(at => enabledTools.some(et => et.name === at.name));

  try {
    const currentOrders = JSON.parse(localStorage.getItem('vaom_orders') || '[]');
    const result = await runCustomAgent(agent, input, currentOrders, toolDefs, (stepMsg) => {
      const thinking = document.getElementById('ab-thinking');
      if (thinking) thinking.textContent = `🤖 ${stepMsg}`;
    });

    document.getElementById('ab-thinking')?.remove();
    log.innerHTML += `<div class="ab-log-agent">🤖 ${agent.name}: ${result.finalText}</div>`;

    // Show tool calls used
    if (result.toolResults.length > 0) {
      const toolList = result.toolResults.map(t => t.tool).join(' → ');
      log.innerHTML += `<div class="ab-log-tools">🔧 Tools used: ${toolList}</div>`;
    }

  } catch(e) {
    document.getElementById('ab-thinking')?.remove();
    const msg = e.message.includes('LOW_CREDITS') ? 'Low API credits — add credits at console.anthropic.com' : e.message;
    log.innerHTML += `<div class="ab-log-error">❌ Error: ${msg}</div>`;
  }

  log.scrollTop = log.scrollHeight;
}

// ── Deploy agent ──────────────────────────────────────────────────────────────
function abDeployAgent() {
  const agent = abGetDraftAgent();

  if (!agent.name || !agent.role || !agent.goal) {
    showToast('Please fill in Name, Role and Goal first', 'error');
    return;
  }

  agent.deployed  = true;
  agent.deployedAt = new Date().toISOString();
  builtAgent = agent;
  saveBuiltAgent();

  showToast(`🚀 "${agent.name}" is now LIVE!`);
  speak(`Your agent ${agent.name} has been deployed and is now powering the Voice Order tab.`);

  // Re-render to show deployed status
  renderAgentBuilder();

  // Update status bar
  const statusBar = document.getElementById('ab-status-bar');
  if (statusBar) statusBar.innerHTML = `<span class="ab-deployed">✅ Agent "<strong>${agent.name}</strong>" is LIVE — powering Voice Order</span>`;
}

// ══════════════════════════════════════════════════════════════════════════════
//  CUSTOM AGENT RUNNER
//  Same tool-use loop but uses the user's own agent config
// ══════════════════════════════════════════════════════════════════════════════
async function runCustomAgent(agentConfig, userText, currentOrders, toolDefs, onStep) {
  const apiKey = localStorage.getItem('vaom_api_key') || '';
  if (!apiKey) throw new Error('NO_API_KEY');

  const toneMap = {
    friendly:     'Be warm, friendly and conversational.',
    formal:       'Be professional and formal.',
    concise:      'Be very short and direct. Max 1 sentence.',
    enthusiastic: 'Be enthusiastic and exciting! Use exclamation marks.',
  };

  const SYSTEM = `${agentConfig.role}

Goal: ${agentConfig.goal}

${toneMap[agentConfig.tone] || ''}
Respond in natural language. Keep replies to 2-3 sentences.
When you need to find or place an order, use the available tools.`;

  const messages  = [{ role: 'user', content: userText }];
  let finalText   = '';
  let toolResults = [];
  let loops       = 0;

  while (loops < (agentConfig.maxLoops || 5)) {
    loops++;
    if (onStep) onStep(`Loop ${loops} — calling Claude…`);

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type':   'application/json',
        'x-api-key':      apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model:      'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system:     SYSTEM,
        tools:      toolDefs,
        messages,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(()=>({}));
      const msg = err?.error?.message || res.statusText;
      if (res.status === 400 && msg.includes('credit')) throw new Error('LOW_CREDITS: ' + msg);
      throw new Error('API error: ' + msg);
    }

    const data = await res.json();
    messages.push({ role: 'assistant', content: data.content });

    if (data.stop_reason === 'end_turn') {
      finalText = data.content.filter(b=>b.type==='text').map(b=>b.text).join(' ').trim();
      break;
    }

    if (data.stop_reason === 'tool_use') {
      const toolUseBlocks = data.content.filter(b => b.type === 'tool_use');
      const results = [];

      for (const tu of toolUseBlocks) {
        if (onStep) onStep(`Using tool: ${tu.name}…`);
        const result = executeTool(tu.name, tu.input, currentOrders);
        toolResults.push({ tool: tu.name, result });

        // Handle side effects
        if (tu.name === 'place_order'  && result.success) window._agentPlacedOrder   = result;
        if (tu.name === 'cancel_order' && result.success) window._agentCancelledOrder = result;
        if (tu.name === 'modify_order' && result.success) window._agentModifiedOrder  = result;

        results.push({ type:'tool_result', tool_use_id: tu.id, content: JSON.stringify(result) });
      }

      messages.push({ role: 'user', content: results });
      continue;
    }

    break;
  }

  return { finalText, toolResults, messages };
}

// ══════════════════════════════════════════════════════════════════════════════
//  HOOK INTO MAIN APP — replaces agent pipeline if user has deployed their agent
// ══════════════════════════════════════════════════════════════════════════════
async function runAgentPipeline(userText, currentOrders) {
  // If user has built and deployed their own agent, use it
  const saved = JSON.parse(localStorage.getItem('vaom_built_agent') || 'null');
  if (saved && saved.deployed) {
    const enabledTools = saved.tools.filter(t => t.enabled && t.builtin);
    const toolDefs     = AGENT_TOOLS.filter(at => enabledTools.some(et => et.name === at.name));

    const result = await runCustomAgent(saved, userText, currentOrders, toolDefs, (step) => {
      const el = document.getElementById('agent-status');
      if (el) { el.textContent = `🤖 ${saved.name}: ${step}`; el.style.display = 'block'; }
    });

    // Parse result into app-compatible format
    return parseAgentResult(result, userText, currentOrders);
  }

  // No custom agent — fall through to local fallback
  throw new Error('NO_AGENT_DEPLOYED');
}

// ── Parse agent tool results into app format ───────────────────────────────────
function parseAgentResult(result, userText, currentOrders) {
  const { toolResults, finalText } = result;

  // Check what the agent did
  const placed   = window._agentPlacedOrder;
  const cancelled= window._agentCancelledOrder;
  const modified = window._agentModifiedOrder;

  // Clear signals
  delete window._agentPlacedOrder;
  delete window._agentCancelledOrder;
  delete window._agentModifiedOrder;

  if (cancelled) return { intent:'cancel', orderId: cancelled.order_id, voiceResponse: finalText || cancelled.message };
  if (modified)  {
    const ord = currentOrders.find(o=>o.id===modified.order_id);
    return { intent:'modify', targetOrder: ord, voiceResponse: finalText || modified.message, agentDone: true };
  }

  if (placed) {
    // Find the placed order object
    const ord = currentOrders.find(o => o.id === placed.order_id);
    if (ord) {
      return {
        intent:   'order_placed_by_agent',
        order:    ord,
        voiceResponse: finalText || placed.message,
      };
    }
  }

  // Check if a search result was returned (agent searched but didn't place yet)
  const searchResult = toolResults.find(t => t.tool === 'search_product' && t.result.found);
  if (searchResult) {
    const r = searchResult.result;
    const qty = 1;
    return {
      intent:       'order',
      itemClean:    r.item,
      category:     r.category,
      emoji:        r.emoji,
      platform:     r.platform,
      platformColor:r.platform_color,
      platformLogo: r.platform_logo,
      seller:       r.seller,
      restaurantName:    r.restaurant_name,
      restaurantRating:  r.restaurant_rating,
      restaurantAddress: r.restaurant_address,
      brand:        r.brand,
      rating:       r.rating,
      reviews:      r.reviews,
      qty,
      unit:         r.delivery_type === 'express' ? 'piece' : 'piece',
      size:         null, color: null, notes: null,
      unitPrice:    r.unit_price,
      price:        r.unit_price,
      deliveryTime: r.delivery_time,
      deliveryFee:  r.delivery_fee,
      deliveryType: r.delivery_type,
      voiceResponse: finalText || `Found ${r.item} on ${r.platform} for ${r.unit_price}.`,
    };
  }

  return { intent:'unclear', voiceResponse: finalText || "I couldn't process that request." };
}
