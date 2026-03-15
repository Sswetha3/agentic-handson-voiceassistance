/**
 * agent.js — AI-VAOM Custom Agent
 *
 * This is YOUR OWN agent built from scratch.
 * It uses the Anthropic tool_use API — Claude decides which
 * tool to call, we execute it, loop until done.
 *
 * AGENT LOOP:
 *   User input
 *     → Agent thinks: "What tool do I need?"
 *     → Agent calls a tool (search / place / modify / cancel)
 *     → We run the tool, return result
 *     → Agent thinks again with result
 *     → Agent responds in voice + text
 *
 * TOOLS the agent can use:
 *   search_product   — search metadata for best matching item
 *   place_order      — create and save an order
 *   modify_order     — update qty/size/color of existing order
 *   cancel_order     — cancel an existing order
 *   list_orders      — get user's current orders
 *   speak_response   — speak + show text to user
 */

// ══════════════════════════════════════════════════════════════════════════════
//  TOOL DEFINITIONS — what the agent can do
// ══════════════════════════════════════════════════════════════════════════════
const AGENT_TOOLS = [
  {
    name: 'search_product',
    description: 'Search the product catalog for an item. Use this first when user wants to order something. Returns best matching product with price, platform, delivery info.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What the user wants to buy e.g. masala dosa, Nike shoes, Dolo 650' },
        platform_hint: { type: 'string', description: 'Platform user mentioned e.g. Swiggy, Amazon. Leave empty if not mentioned.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'place_order',
    description: 'Place a confirmed order. Call this only after search_product and user confirms. Creates order slip and saves to order history.',
    input_schema: {
      type: 'object',
      properties: {
        item:         { type: 'string',  description: 'Product/item name' },
        platform:     { type: 'string',  description: 'Platform name e.g. Swiggy' },
        seller:       { type: 'string',  description: 'Restaurant or store name' },
        price:        { type: 'string',  description: 'Total price e.g. ₹299' },
        unit_price:   { type: 'string',  description: 'Price per unit' },
        qty:          { type: 'number',  description: 'Quantity' },
        unit:         { type: 'string',  description: 'Unit e.g. piece, pairs, plates' },
        size:         { type: 'string',  description: 'Size if applicable' },
        color:        { type: 'string',  description: 'Color if applicable' },
        delivery_time:{ type: 'string',  description: 'Estimated delivery' },
        category:     { type: 'string',  description: 'Category: food/clothing/electronics/grocery/medicine/etc' },
        emoji:        { type: 'string',  description: 'Single emoji for item' },
      },
      required: ['item', 'platform', 'seller', 'price', 'qty'],
    },
  },
  {
    name: 'modify_order',
    description: 'Modify an existing order. Use when user says modify/change/update an order.',
    input_schema: {
      type: 'object',
      properties: {
        order_id:  { type: 'string', description: 'The order ID to modify. Get from list_orders if needed.' },
        qty:       { type: 'number', description: 'New quantity' },
        size:      { type: 'string', description: 'New size' },
        color:     { type: 'string', description: 'New color' },
        notes:     { type: 'string', description: 'New special instructions' },
      },
      required: ['order_id'],
    },
  },
  {
    name: 'cancel_order',
    description: 'Cancel an existing order. Use when user says cancel/delete/remove an order.',
    input_schema: {
      type: 'object',
      properties: {
        order_id:  { type: 'string', description: 'Order ID to cancel. Get from list_orders if needed.' },
        item_name: { type: 'string', description: 'Item name mentioned by user (used to find order if ID unknown).' },
      },
      required: [],
    },
  },
  {
    name: 'list_orders',
    description: 'Get the user current orders. Use when you need to find an order ID for modify/cancel, or when user asks about their orders.',
    input_schema: {
      type: 'object',
      properties: {
        status_filter: { type: 'string', description: 'Filter: all / active / delivered. Default: all' },
      },
    },
  },
];

// ══════════════════════════════════════════════════════════════════════════════
//  TOOL EXECUTOR — runs the tool the agent chose
// ══════════════════════════════════════════════════════════════════════════════
function executeTool(toolName, toolInput, currentOrders) {
  console.log(`[Tool] ${toolName}`, toolInput);

  switch (toolName) {

    // ── search_product ────────────────────────────────────────────────────
    case 'search_product': {
      const query = toolInput.query || '';
      const hint  = (toolInput.platform_hint || '').toLowerCase();

      // Override text with platform hint if given
      const searchText = hint ? query + ' from ' + hint : query;
      const { product, platformKey, platformData } = findBestProduct(searchText);

      if (!product || !platformData) {
        return { found: false, message: `No product found for "${query}". Try a different item name.` };
      }

      const isFood    = product.isFood;
      const unitPrice = product.price;
      const totalPrice = formatPrice(unitPrice);

      return {
        found:        true,
        item:         product.name,
        category:     isFood ? 'food' : (product.category || 'other'),
        emoji:        product.emoji || (isFood ? '🍽️' : '🛒'),
        platform:     platformData.name,
        platform_color: platformData.color,
        platform_logo:  platformData.logo,
        seller:       isFood ? product.restaurantName : (product.seller || product.brand),
        restaurant_name:    isFood ? product.restaurantName    : null,
        restaurant_rating:  isFood ? product.restaurantRating  : null,
        restaurant_address: isFood ? product.restaurantAddress : null,
        brand:        product.brand  || null,
        rating:       product.rating || null,
        reviews:      product.reviews|| null,
        unit_price:   totalPrice,
        delivery_time: product.deliveryTime,
        delivery_fee:  product.deliveryFee || (isFood ? '₹30' : 'Free'),
        delivery_type: (isFood || platformKey === 'blinkit' || platformKey === 'zepto') ? 'express' : 'standard',
        platformKey,
      };
    }

    // ── place_order ───────────────────────────────────────────────────────
    case 'place_order': {
      const orderId = 'VAOM-' + Math.random().toString(36).substr(2,6).toUpperCase();
      const now     = new Date();

      // Get full metadata for display
      const searchResult = executeTool('search_product', { query: toolInput.item, platform_hint: toolInput.platform }, currentOrders);

      const order = {
        id:           orderId,
        item:         toolInput.item,
        emoji:        toolInput.emoji || searchResult.emoji || '🛒',
        qty:          toolInput.qty   || 1,
        unit:         toolInput.unit  || 'piece',
        size:         toolInput.size  || null,
        color:        toolInput.color || null,
        notes:        toolInput.notes || null,
        unitPrice:    toolInput.unit_price || toolInput.price || '₹299',
        price:        toolInput.price || '₹299',
        seller:       toolInput.seller || searchResult.seller || toolInput.platform,
        platform:     toolInput.platform,
        platformColor:searchResult.platform_color || '#7c6af7',
        platformLogo: searchResult.platform_logo  || '🛒',
        category:     toolInput.category || searchResult.category || 'other',
        deliveryTime: toolInput.delivery_time || searchResult.delivery_time || '2-4 days',
        deliveryFee:  searchResult.delivery_fee  || 'Free',
        deliveryType: searchResult.delivery_type || 'standard',
        brand:              searchResult.brand             || null,
        rating:             searchResult.rating            || null,
        reviews:            searchResult.reviews           || null,
        restaurantName:     searchResult.restaurant_name  || null,
        restaurantRating:   searchResult.restaurant_rating|| null,
        restaurantAddress:  searchResult.restaurant_address||null,
        status:       'placed',
        createdAt:    now.toISOString(),
        timeStr:      now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),
        dateStr:      now.toLocaleDateString(),
        deleted:      false,
      };

      // Save order
      currentOrders.unshift(order);
      localStorage.setItem('vaom_orders', JSON.stringify(currentOrders));

      return {
        success:  true,
        order_id: orderId,
        item:     order.item,
        price:    order.price,
        platform: order.platform,
        delivery: order.deliveryTime,
        message:  `Order placed! ${order.item} via ${order.platform}. Delivery in ${order.deliveryTime}. ID: ${orderId}`,
      };
    }

    // ── modify_order ──────────────────────────────────────────────────────
    case 'modify_order': {
      const { order_id, item_name } = toolInput;

      // Find order by ID or item name
      let order = currentOrders.find(o => o.id === order_id && !o.deleted);
      if (!order && item_name) {
        const ln = item_name.toLowerCase();
        order = currentOrders.find(o => !o.deleted && o.item.toLowerCase().includes(ln));
      }
      if (!order) return { success: false, message: 'Order not found.' };

      // Apply changes
      if (toolInput.qty   !== undefined) order.qty   = toolInput.qty;
      if (toolInput.size  !== undefined) order.size  = toolInput.size;
      if (toolInput.color !== undefined) order.color = toolInput.color;
      if (toolInput.notes !== undefined) order.notes = toolInput.notes;

      // Recalculate price
      const n = parseFloat(String(order.unitPrice).replace(/[^0-9.]/g,'')) || 0;
      order.price = '₹' + (n * (order.qty||1)).toLocaleString('en-IN');

      localStorage.setItem('vaom_orders', JSON.stringify(currentOrders));

      return {
        success:  true,
        order_id: order.id,
        item:     order.item,
        changes:  toolInput,
        new_price: order.price,
        message:  `Modified ${order.item}: new total ${order.price}`,
      };
    }

    // ── cancel_order ──────────────────────────────────────────────────────
    case 'cancel_order': {
      const { order_id, item_name } = toolInput;

      let order = order_id ? currentOrders.find(o => o.id === order_id && !o.deleted) : null;
      if (!order && item_name) {
        const ln = item_name.toLowerCase();
        order = currentOrders.find(o => !o.deleted && o.item.toLowerCase().includes(ln));
      }
      if (!order) {
        // Cancel latest active
        order = currentOrders.find(o => !o.deleted && o.status !== 'delivered');
      }
      if (!order) return { success: false, message: 'No active order found to cancel.' };

      order.deleted = true;
      order.status  = 'cancelled';
      localStorage.setItem('vaom_orders', JSON.stringify(currentOrders));

      return {
        success:  true,
        order_id: order.id,
        item:     order.item,
        message:  `Cancelled order: ${order.item} (${order.id})`,
      };
    }

    // ── list_orders ───────────────────────────────────────────────────────
    case 'list_orders': {
      const filter = toolInput.status_filter || 'all';
      let list = currentOrders.filter(o => !o.deleted);
      if (filter === 'active')    list = list.filter(o => o.status !== 'delivered');
      if (filter === 'delivered') list = list.filter(o => o.status === 'delivered');

      return {
        count: list.length,
        orders: list.map(o => ({
          id:       o.id,
          item:     o.item,
          platform: o.platform,
          price:    o.price,
          status:   o.status,
          qty:      o.qty,
          size:     o.size,
          color:    o.color,
          placed:   o.timeStr + ' ' + o.dateStr,
        })),
      };
    }

    default:
      return { error: 'Unknown tool: ' + toolName };
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  MAIN AGENT LOOP
//  1. Send user message + tools to Claude
//  2. Claude picks a tool → we run it
//  3. Send result back → Claude responds
//  4. Repeat until Claude gives final text response
// ══════════════════════════════════════════════════════════════════════════════
async function runMyAgent(userText, currentOrders) {
  const apiKey = localStorage.getItem('vaom_api_key') || '';
  if (!apiKey) throw new Error('NO_API_KEY');

  // System prompt — defines who the agent is and what it knows
  const SYSTEM = `You are VAOM, an intelligent voice-activated order management assistant for India.
You help users order food, electronics, clothing, medicine, groceries and more.

You have tools to search products, place orders, modify orders, cancel orders, and list orders.

RULES:
- When user wants to order: ALWAYS call search_product first, then place_order
- When user says modify/change: call list_orders to find the order, then modify_order  
- When user says cancel/delete: call cancel_order directly
- Be concise and friendly in your final response
- Mention the price, platform, and delivery time in your response
- Respond in natural Indian English
- Keep responses to 2-3 sentences max`;

  // Conversation history for the agent loop
  const messages = [{ role: 'user', content: userText }];

  let lastToolResults = [];
  let finalText       = '';
  let loopCount       = 0;
  const MAX_LOOPS     = 5; // safety limit

  while (loopCount < MAX_LOOPS) {
    loopCount++;
    console.log(`[Agent Loop ${loopCount}] Calling Claude...`);

    const body = {
      model:      'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system:     SYSTEM,
      tools:      AGENT_TOOLS,
      messages,
    };

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method:  'POST',
      headers: {
        'Content-Type':   'application/json',
        'x-api-key':      apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const msg = err?.error?.message || res.statusText;
      if (res.status === 400 && msg.includes('credit')) throw new Error('LOW_CREDITS: ' + msg);
      throw new Error('API_ERROR: ' + msg);
    }

    const data = await res.json();
    console.log(`[Agent Loop ${loopCount}] Stop reason:`, data.stop_reason, '| Content blocks:', data.content.length);

    // Add assistant response to history
    messages.push({ role: 'assistant', content: data.content });

    // ── Check stop reason ──────────────────────────────────────────────
    if (data.stop_reason === 'end_turn') {
      // Agent is done — extract final text
      finalText = data.content
        .filter(b => b.type === 'text')
        .map(b => b.text)
        .join(' ')
        .trim();
      break;
    }

    if (data.stop_reason === 'tool_use') {
      // Agent wants to use tools — execute each one
      const toolUseBlocks = data.content.filter(b => b.type === 'tool_use');
      const toolResults   = [];

      for (const toolUse of toolUseBlocks) {
        console.log(`[Agent] Tool call: ${toolUse.name}`, toolUse.input);

        // Show which tool is running in UI
        updateAgentToolUI(toolUse.name);

        // Execute the tool
        const result = executeTool(toolUse.name, toolUse.input, currentOrders);
        console.log(`[Agent] Tool result:`, result);
        lastToolResults.push({ tool: toolUse.name, result });

        toolResults.push({
          type:        'tool_result',
          tool_use_id: toolUse.id,
          content:     JSON.stringify(result),
        });

        // If order was placed, trigger UI update immediately
        if (toolUse.name === 'place_order' && result.success) {
          window._agentPlacedOrder = result;
        }
        if (toolUse.name === 'cancel_order' && result.success) {
          window._agentCancelledOrder = result;
        }
        if (toolUse.name === 'modify_order' && result.success) {
          window._agentModifiedOrder = result;
        }
      }

      // Add tool results to history and loop again
      messages.push({ role: 'user', content: toolResults });
      continue;
    }

    // Unexpected stop — break
    break;
  }

  return { finalText, toolResults: lastToolResults, messages };
}

// ── Update UI to show which tool is active ────────────────────────────────────
function updateAgentToolUI(toolName) {
  const labels = {
    search_product: '🔍 Searching product catalog…',
    place_order:    '📦 Placing your order…',
    modify_order:   '✏️ Modifying order…',
    cancel_order:   '🗑️ Cancelling order…',
    list_orders:    '📋 Fetching your orders…',
  };
  const el = document.getElementById('agent-status');
  if (el) { el.textContent = labels[toolName] || toolName; el.style.display = 'block'; }

  // Highlight the relevant step in the pipeline
  document.querySelectorAll('.agent-node').forEach(n => n.classList.remove('active'));
  const map = { search_product:'ag-order', place_order:'ag-order', modify_order:'ag-modify', cancel_order:'ag-cancel', list_orders:'ag-orchestrator' };
  const node = document.getElementById(map[toolName]);
  if (node) node.classList.add('active');
}
