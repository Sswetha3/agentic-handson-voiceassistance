/**
 * agents.js — AI-VAOM Custom Agent
 *
 * A REAL agentic loop built from scratch:
 *
 *  1. Agent receives user message
 *  2. Agent thinks and decides which TOOL to call
 *  3. Tool executes locally (searches catalog, places order, etc.)
 *  4. Result fed back to agent
 *  5. Agent loops until it has a final answer
 *
 * TOOLS the agent can call:
 *   - search_product      → search product catalog
 *   - get_order_list      → get user's current orders
 *   - place_order         → place a confirmed order
 *   - modify_order        → update an existing order
 *   - cancel_order        → cancel an order
 *   - ask_clarification   → ask user for more info
 */

// ─── Model ────────────────────────────────────────────────────────────────────
const AGENT_MODEL   = 'claude-sonnet-4-20250514';
const AGENT_TOKENS  = 1024;

// ─── Tool Definitions (what the agent can do) ─────────────────────────────────
const AGENT_TOOLS = [
  {
    name: 'search_product',
    description: 'Search the product and restaurant catalog for any item. Use this first to find what the user wants to order. Returns matching product with price, platform, seller, delivery info.',
    input_schema: {
      type: 'object',
      properties: {
        query:    { type: 'string',  description: 'What the user wants to find, e.g. "masala dosa", "Nike shoes", "Dolo 650"' },
        platform: { type: 'string',  description: 'Optional: specific platform if user mentioned one, e.g. "Swiggy", "Amazon"' },
        qty:      { type: 'number',  description: 'Quantity requested (default 1)' },
        size:     { type: 'string',  description: 'Size if mentioned, e.g. "L", "XL", "9"' },
        color:    { type: 'string',  description: 'Color if mentioned, e.g. "Black", "Navy"' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_order_list',
    description: 'Get the list of current orders. Use this when user wants to modify, cancel, or track an order.',
    input_schema: {
      type: 'object',
      properties: {
        filter: { type: 'string', enum: ['all', 'active', 'delivered'], description: 'Filter orders' },
      },
      required: [],
    },
  },
  {
    name: 'place_order',
    description: 'Place a confirmed order after the user has reviewed it. Only call this after search_product has found the item.',
    input_schema: {
      type: 'object',
      properties: {
        itemClean:    { type: 'string', description: 'Product/item name from catalog' },
        platform:     { type: 'string', description: 'Platform name' },
        platformColor:{ type: 'string', description: 'Platform brand color hex' },
        platformLogo: { type: 'string', description: 'Platform emoji logo' },
        seller:       { type: 'string', description: 'Seller/restaurant name' },
        category:     { type: 'string', description: 'Product category' },
        emoji:        { type: 'string', description: 'Product emoji' },
        qty:          { type: 'number', description: 'Quantity' },
        unit:         { type: 'string', description: 'Unit (piece/pairs/plates/kg etc)' },
        size:         { type: 'string', description: 'Size if applicable' },
        color:        { type: 'string', description: 'Color if applicable' },
        notes:        { type: 'string', description: 'Special instructions' },
        unitPrice:    { type: 'string', description: 'Unit price e.g. ₹299' },
        price:        { type: 'string', description: 'Total price e.g. ₹598' },
        deliveryTime: { type: 'string', description: 'Delivery time e.g. 30-40 min' },
        deliveryFee:  { type: 'string', description: 'Delivery fee' },
        deliveryType: { type: 'string', description: 'express or standard' },
        restaurantName:    { type: 'string' },
        restaurantRating:  { type: 'string' },
        restaurantAddress: { type: 'string' },
        brand:   { type: 'string' },
        rating:  { type: 'string' },
        reviews: { type: 'string' },
      },
      required: ['itemClean', 'platform', 'qty', 'unitPrice', 'price'],
    },
  },
  {
    name: 'modify_order',
    description: 'Modify an existing order — change quantity, size, color, or instructions.',
    input_schema: {
      type: 'object',
      properties: {
        orderId:  { type: 'string', description: 'The order ID to modify' },
        qty:      { type: 'number', description: 'New quantity' },
        size:     { type: 'string', description: 'New size' },
        color:    { type: 'string', description: 'New color' },
        notes:    { type: 'string', description: 'New instructions' },
      },
      required: ['orderId'],
    },
  },
  {
    name: 'cancel_order',
    description: 'Cancel an existing order by ID.',
    input_schema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', description: 'The order ID to cancel' },
        reason:  { type: 'string', description: 'Reason for cancellation' },
      },
      required: ['orderId'],
    },
  },
];

// ─── Tool Executor — runs locally in the browser ──────────────────────────────
function executeTool(toolName, toolInput) {
  console.log(`[Tool] ${toolName}`, toolInput);

  if (toolName === 'search_product') {
    const query    = toolInput.query || '';
    const qty      = toolInput.qty   || 1;
    const size     = toolInput.size  || null;
    const color    = toolInput.color || null;

    // Search metadata catalog
    const { product, platformKey, platformData } = findBestProduct(
      query + (toolInput.platform ? ' from ' + toolInput.platform.toLowerCase() : '')
    );

    if (!product || !platformData) {
      return { found: false, message: `No product found for "${query}". Try a different search term.` };
    }

    const isFood    = product.isFood;
    const unitPrice = formatPrice(product.price);
    const total     = formatPrice(product.price * qty);

    return {
      found: true,
      itemClean:    product.name,
      category:     isFood ? 'food' : (product.category || 'other'),
      emoji:        product.emoji || (isFood ? '🍽️' : '🛒'),
      platform:     platformData.name,
      platformColor:platformData.color,
      platformLogo: platformData.logo,
      seller:       isFood ? product.restaurantName : (product.seller || product.brand),
      restaurantName:    isFood ? product.restaurantName    : null,
      restaurantRating:  isFood ? product.restaurantRating  : null,
      restaurantAddress: isFood ? product.restaurantAddress : null,
      brand:   product.brand  || null,
      rating:  product.rating || null,
      reviews: product.reviews|| null,
      qty, unit: _unitFor(product, query),
      size, color,
      unitPrice, price: total,
      deliveryTime: product.deliveryTime,
      deliveryFee:  product.deliveryFee || (isFood ? '₹30' : 'Free'),
      deliveryType: (isFood || platformKey === 'blinkit' || platformKey === 'zepto') ? 'express' : 'standard',
    };
  }

  if (toolName === 'get_order_list') {
    const filter = toolInput.filter || 'all';
    let list = window._vaomOrders || [];
    if (filter === 'active')    list = list.filter(o => !o.deleted && o.status !== 'delivered');
    if (filter === 'delivered') list = list.filter(o => o.status === 'delivered');
    else                        list = list.filter(o => !o.deleted);
    return {
      orders: list.map(o => ({
        id: o.id, item: o.item, platform: o.platform,
        status: o.status, price: o.price, qty: o.qty,
        size: o.size, color: o.color, createdAt: o.timeStr,
      })),
      count: list.length,
    };
  }

  if (toolName === 'place_order') {
    // Signal to app.js to show the draft slip for confirmation
    window._agentOrderDraft = toolInput;
    return { success: true, action: 'show_draft', message: 'Order details ready. Showing draft slip for user confirmation.' };
  }

  if (toolName === 'modify_order') {
    const o = (window._vaomOrders || []).find(x => x.id === toolInput.orderId);
    if (!o) return { success: false, message: `Order ${toolInput.orderId} not found.` };
    // Signal to app.js to open modify panel
    window._agentModifyTarget = { orderId: toolInput.orderId, changes: toolInput };
    return { success: true, action: 'open_modify', orderId: toolInput.orderId, item: o.item };
  }

  if (toolName === 'cancel_order') {
    const o = (window._vaomOrders || []).find(x => x.id === toolInput.orderId);
    if (!o) return { success: false, message: `Order ${toolInput.orderId} not found.` };
    window._agentCancelTarget = toolInput.orderId;
    return { success: true, action: 'cancel', orderId: toolInput.orderId, item: o.item };
  }

  return { error: `Unknown tool: ${toolName}` };
}

// ─── Unit helper ──────────────────────────────────────────────────────────────
function _unitFor(product, query) {
  const q = query.toLowerCase();
  if (product.isFood) {
    if (/dosa|idli|biryani|burger|pizza/.test(q)||/dosa|idli|biryani|burger|pizza/.test(product.name.toLowerCase())) return 'plates';
    return 'piece';
  }
  if (/shoe|sandal|slipper|sneaker/.test(q)||/shoe|sandal/.test(product.name.toLowerCase())) return 'pairs';
  if (/\bkg\b|kilo/.test(q)) return 'kg';
  if (/pack|packet/.test(q)) return 'packets';
  return 'piece';
}

// ═══════════════════════════════════════════════════════════════════════════════
//  THE AGENT LOOP
//  The core of the custom agent — thinks, calls tools, loops until done
// ═══════════════════════════════════════════════════════════════════════════════
async function runAgent(userMessage, orderHistory = []) {
  const apiKey = localStorage.getItem('vaom_api_key') || '';
  if (!apiKey) throw new Error('NO_API_KEY');

  // Build context about current orders
  const activeOrders = orderHistory.filter(o => !o.deleted);
  const orderContext = activeOrders.length > 0
    ? `\nUser has ${activeOrders.length} order(s): ${activeOrders.slice(0,3).map(o=>`"${o.item}" (ID:${o.id}, Status:${o.status})`).join(', ')}`
    : '\nUser has no current orders.';

  // Agent system prompt
  const SYSTEM = `You are VAOM, an AI ordering assistant for an Indian e-commerce voice app.
You help users order food and products from platforms like Swiggy, Zomato, Amazon, Myntra, Blinkit, 1mg etc.

You have tools to search products, place orders, modify and cancel orders.
${orderContext}

RULES:
- Always search_product first before placing an order
- After finding a product, call place_order to prepare the order for user confirmation
- For modify/cancel: use get_order_list first if you don't know the order ID, then modify_order or cancel_order
- Be concise and friendly in your final response
- Speak naturally like an Indian e-commerce assistant
- Always confirm what action you took`;

  // Conversation history for multi-turn agentic loop
  const messages = [{ role: 'user', content: userMessage }];

  let iterations = 0;
  const MAX_ITERATIONS = 6; // safety limit

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    console.log(`[Agent Loop] Iteration ${iterations}`);

    // Call Claude with tools
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model:      AGENT_MODEL,
        max_tokens: AGENT_TOKENS,
        system:     SYSTEM,
        tools:      AGENT_TOOLS,
        messages,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('[Agent] API error:', errText);
      if (response.status === 400 || errText.includes('credit') || errText.includes('balance')) {
        throw new Error('CREDITS_LOW');
      }
      throw new Error(`API_ERROR_${response.status}`);
    }

    const data = await response.json();
    console.log('[Agent] Response:', data.stop_reason, data.content?.map(c=>c.type));

    // Add assistant response to history
    messages.push({ role: 'assistant', content: data.content });

    // ── Agent decided it's done — return final text ────────────────────────
    if (data.stop_reason === 'end_turn') {
      const textBlock = data.content.find(c => c.type === 'text');
      return {
        done:     true,
        response: textBlock?.text || 'Done!',
        signals:  _collectSignals(),
      };
    }

    // ── Agent wants to use a tool ──────────────────────────────────────────
    if (data.stop_reason === 'tool_use') {
      const toolUseBlocks = data.content.filter(c => c.type === 'tool_use');
      const toolResults   = [];

      for (const toolUse of toolUseBlocks) {
        // Show which tool is running in the UI
        updateAgentToolUI(toolUse.name, toolUse.input);

        // Execute the tool locally
        const result = executeTool(toolUse.name, toolUse.input);
        console.log(`[Tool Result] ${toolUse.name}:`, result);

        toolResults.push({
          type:        'tool_result',
          tool_use_id: toolUse.id,
          content:     JSON.stringify(result),
        });
      }

      // Feed tool results back to agent
      messages.push({ role: 'user', content: toolResults });
      continue; // loop again
    }

    // Unexpected stop reason
    break;
  }

  return {
    done:     true,
    response: 'I processed your request.',
    signals:  _collectSignals(),
  };
}

// ─── Collect signals set by tool executor ─────────────────────────────────────
function _collectSignals() {
  const signals = {};
  if (window._agentOrderDraft)   { signals.orderDraft   = window._agentOrderDraft;   delete window._agentOrderDraft; }
  if (window._agentModifyTarget) { signals.modifyTarget = window._agentModifyTarget; delete window._agentModifyTarget; }
  if (window._agentCancelTarget) { signals.cancelTarget = window._agentCancelTarget; delete window._agentCancelTarget; }
  return signals;
}

// ─── Update the agent tool status UI ─────────────────────────────────────────
function updateAgentToolUI(toolName, input) {
  const labels = {
    search_product: `🔍 Searching catalog for "${input.query}"…`,
    get_order_list: '📋 Getting your orders…',
    place_order:    `🛒 Preparing order for "${input.itemClean}"…`,
    modify_order:   `✏️ Modifying order ${input.orderId}…`,
    cancel_order:   `🗑️ Cancelling order ${input.orderId}…`,
  };
  const el = document.getElementById('agent-status');
  if (el) {
    el.textContent = labels[toolName] || `Running tool: ${toolName}…`;
    el.style.display = 'block';
  }
  // Highlight active node in pipeline
  const nodeMap = { search_product:'ag-order', get_order_list:'ag-order', place_order:'ag-order', modify_order:'ag-modify', cancel_order:'ag-cancel' };
  document.querySelectorAll('.agent-node').forEach(n => n.classList.remove('active'));
  const nodeId = nodeMap[toolName];
  if (nodeId) document.getElementById(nodeId)?.classList.add('active');
}

// ─── Fallback pipeline (no API needed) ───────────────────────────────────────
async function localFallbackPipeline(text, existingOrders) {
  const lower = text.toLowerCase();

  // ── Cancel intent ─────────────────────────────────────────────────────────
  const isCancel = /\b(cancel|delete|remove|stop)\b/.test(lower);
  if (isCancel) {
    const target = _fbFindOrder(lower, existingOrders)
                || existingOrders.find(o => !o.deleted && o.status !== 'delivered');
    if (target) return {
      response: `Cancelling your order of ${target.item}.`,
      signals:  { cancelTarget: target.id },
    };
    return { response: 'No active orders found to cancel.', signals: {} };
  }

  // ── Modify intent ─────────────────────────────────────────────────────────
  const isModify = /\b(modify|edit|change my order|update my order)\b/.test(lower)
                || (/\b(change|update)\b/.test(lower) && /\b(order|quantity|size|color)\b/.test(lower));
  if (isModify) {
    const target = _fbFindOrder(lower, existingOrders)
                || existingOrders.find(o => !o.deleted && o.status !== 'delivered');
    if (target) return {
      response: `Opening modify panel for your ${target.item}.`,
      signals:  { modifyTarget: { orderId: target.id, changes: {} } },
    };
    return { response: 'No active order found to modify.', signals: {} };
  }

  // ── Order intent — find best match in metadata ────────────────────────────
  const { product, platformKey, platformData } = findBestProduct(text);

  if (!product || !platformData) {
    return {
      response: "I couldn't find that item. Try: I want masala dosa, or buy Nike shoes.",
      signals:  {},
    };
  }

  const qty      = _fbQty(lower);
  const size     = _fbSize(lower);
  const color    = _fbColor(lower);
  const isFood   = product.isFood;
  const unitPrice= formatPrice(product.price);
  const total    = formatPrice(product.price * qty);

  const draft = {
    itemClean:    product.name,
    category:     isFood ? 'food' : (product.category || 'other'),
    emoji:        product.emoji || (isFood ? '🍽️' : '🛒'),
    platform:     platformData.name,
    platformColor:platformData.color,
    platformLogo: platformData.logo,
    seller:       isFood ? product.restaurantName : (product.seller || product.brand),
    restaurantName:    isFood ? product.restaurantName    : null,
    restaurantRating:  isFood ? product.restaurantRating  : null,
    restaurantAddress: isFood ? product.restaurantAddress : null,
    brand:   product.brand  || null,
    rating:  product.rating || null,
    reviews: product.reviews|| null,
    qty, unit: _unitFor(product, text),
    size, color, notes: null,
    unitPrice, price: total,
    deliveryTime: product.deliveryTime,
    deliveryFee:  product.deliveryFee || (isFood ? '₹30' : 'Free'),
    deliveryType: (isFood || platformKey === 'blinkit' || platformKey === 'zepto') ? 'express' : 'standard',
  };

  return {
    response: `Found ${product.name} on ${platformData.name} for ${total}. Please review and confirm.`,
    signals:  { orderDraft: draft },
  };
}

function _fbFindOrder(lower, orders) {
  const stripped=lower.replace(/\b(cancel|delete|remove|modify|change|order|my|the|a|an)\b/g,'').trim();
  let best=0,bestO=null;
  for(const o of orders){
    if(o.deleted)continue;
    const il=o.item.toLowerCase(); let score=0;
    if(lower.includes(il)) score+=il.length*3;
    stripped.split(/\s+/).filter(w=>w.length>2).forEach(w=>{if(il.includes(w))score+=w.length;});
    if(score>best){best=score;bestO=o;}
  }
  return best>=3?bestO:null;
}
function _fbQty(t){const m=t.match(/(\d+)/);if(m)return Math.max(1,+m[1]);const w={'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'couple':2,'dozen':12};for(const[k,v]of Object.entries(w))if(new RegExp('\\b'+k+'\\b').test(t))return v;return 1;}
function _fbSize(t){const ex=t.match(/\bsize\s+([a-z0-9]+)/i);if(ex)return ex[1].toUpperCase();if(/\bxxl\b/.test(t))return'XXL';if(/\bxl\b/.test(t))return'XL';if(['shirt','tshirt','t-shirt','jeans','shoe','kurta','dress','jacket'].some(w=>t.includes(w))){if(/\blarge\b/.test(t))return'L';if(/\bmedium\b/.test(t))return'M';if(/\bsmall\b/.test(t))return'S';}return null;}
function _fbColor(t){for(const c of['red','blue','green','black','white','yellow','orange','pink','purple','grey','brown','navy','beige','cream','gold','silver'])if(t.includes(c))return c[0].toUpperCase()+c.slice(1);return null;}
