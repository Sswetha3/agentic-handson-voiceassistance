/**
 * nlp.js — AI-VAOM NLP Engine (metadata-powered)
 * Depends on: metadata.js
 */

function detectIntent(text) {
  const t = text.toLowerCase();
  if (/\b(modify|edit|alter|update my order|change my order|change the order)\b/.test(t)) return 'modify';
  if (/\b(cancel|delete|remove|stop|discard)\b/.test(t)) return 'cancel';
  if (/\b(change|update|edit)\b/.test(t) && /\b(order|quantity|size|color|colour)\b/.test(t)) return 'modify';
  if (/\b(track|where is|status of|check my|where's my)\b/.test(t)) return 'track';
  return 'order';
}

const CLOTHING_WORDS = ['shirt','tshirt','t-shirt','jeans','kurta','dress','top','trouser','pant','jacket','hoodie','sweater','shoe','shoes','sandal','slipper','sneaker','cap','hat','bag','wallet'];

function extractSize(text) {
  const t = text.toLowerCase();
  const hasClothing = CLOTHING_WORDS.some(w => t.includes(w));
  const ex = t.match(/\bsize\s+([a-z0-9]+)/i);
  if (ex) return ex[1].toUpperCase();
  const ua = t.match(/\b(xs|xxl|xxxl|2xl|3xl|extra\s+large|extra\s+small)\b/i);
  if (ua) return ua[1].replace(/extra large/i,'XL').replace(/extra small/i,'XS').toUpperCase();
  if (hasClothing) {
    const amb = t.match(/\b(small|medium|large)\b/i);
    if (amb) return {small:'S',medium:'M',large:'L'}[amb[1].toLowerCase()]||amb[1].toUpperCase();
    const sl = t.match(/\bsize\s+(s|m|l)\b/i);
    if (sl) return sl[1].toUpperCase();
  }
  return null;
}

const COLORS = ['dark blue','light blue','sky blue','royal blue','navy blue','dark green','olive green','forest green','off white','pearl white','red','blue','green','black','white','yellow','orange','pink','purple','grey','gray','brown','navy','beige','cream','maroon','violet','indigo','turquoise','coral','gold','silver','multicolor','printed'];

function extractColor(text) {
  const t = text.toLowerCase();
  let best=null, bestLen=0;
  for (const c of COLORS) {
    if (t.includes(c) && c.length>bestLen) {
      best=c.split(' ').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
      bestLen=c.length;
    }
  }
  return best;
}

const NUM_WORDS = {'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'eleven':11,'twelve':12,'fifteen':15,'twenty':20,'thirty':30,'fifty':50,'a':1,'an':1,'single':1,'double':2,'couple':2,'dozen':12};
const UNITS_MAP = {'pairs':'pairs','pair':'pairs','kg':'kg','kgs':'kg','grams':'grams','gram':'grams','litre':'litres','litres':'litres','liter':'litres','ml':'ml','pieces':'pieces','piece':'piece','pcs':'pieces','packets':'packets','packet':'packets','pack':'packets','boxes':'boxes','box':'boxes','bottles':'bottles','bottle':'bottles','plates':'plates','plate':'plates','sets':'sets','set':'sets','strips':'strips','strip':'strips','tablets':'tablets','tablet':'tablets','units':'units','unit':'unit','dozen':'dozen'};

function extractQuantity(text) {
  const t = text.toLowerCase();
  const up = Object.keys(UNITS_MAP).join('|');
  let m = t.match(new RegExp(`(\\d+)\\s+(${up})\\s+of\\b`));
  if (m) return {qty:+m[1],unit:UNITS_MAP[m[2]]||m[2]};
  m = t.match(new RegExp(`(\\d+)\\s+(${up})\\b`));
  if (m) return {qty:+m[1],unit:UNITS_MAP[m[2]]||m[2]};
  m = t.match(/\b(\d+)\b/);
  if (m) return {qty:+m[1],unit:_guessUnit(t)};
  for (const [w,v] of Object.entries(NUM_WORDS)) {
    if (new RegExp('\\b'+w+'\\b').test(t)) return {qty:v,unit:_guessUnit(t)};
  }
  return {qty:1,unit:_guessUnit(t)};
}

function _guessUnit(t) {
  if (/shoe|pair|sandal|slipper|sneaker/.test(t)) return 'pairs';
  if (/dosa|idli|biryani|plate|burger|pizza/.test(t)) return 'plates';
  if (/\bkg\b|kilo/.test(t)) return 'kg';
  if (/litre|liter/.test(t)) return 'litres';
  if (/tablet|capsule|strip/.test(t)) return 'strips';
  if (/pack|packet/.test(t)) return 'packets';
  return 'piece';
}

function extractAttributes(text) {
  return {size:extractSize(text), color:extractColor(text), price:null};
}

const INTENT_PHRASES = ['i want to buy','i want to order','i want','i need','order me','order','get me','buy me','buy','give me','place order for','i would like','can i get','please get','deliver','add'];

function analyzeOrderWithAI(userText) {
  return new Promise((resolve) => {
    let itemText = userText.toLowerCase().trim();
    for (const p of INTENT_PHRASES) {
      if (itemText.startsWith(p+' ')||itemText===p) { itemText=itemText.slice(p.length).trim(); break; }
    }
    ['from swiggy','from zomato','from dominos','from amazon','from flipkart','from myntra','from ajio','from blinkit','from zepto','from 1mg','from nykaa','from decathlon','from pepperfry','on swiggy','on zomato','on amazon','via swiggy','via amazon'].forEach(pw=>{ itemText=itemText.replace(pw,'').trim(); });
    itemText = itemText.replace(/^(a|an|the|some)\s+/i,'').trim();
    const itemClean = itemText.replace(/\b\w/g,c=>c.toUpperCase()) || userText;

    const {qty,unit}          = extractQuantity(userText);
    const {size,color}        = extractAttributes(userText);
    const {product,platformKey,platformData} = findBestProduct(userText);

    const baseNum   = product ? (typeof product.price==='number' ? product.price : parseFloat(String(product.price).replace(/[^0-9.]/g,''))||0) : 499;
    const unitPrice = formatPrice(baseNum);
    const totalPrice= formatPrice(baseNum*qty);

    if (!product||!platformData) {
      resolve({itemClean,category:'other',emoji:'🛒',platform:'Amazon',platformColor:'#FF9900',platformLogo:'🟡',seller:'Amazon Seller',qty,unit,size,color,unitPrice:'₹499',price:'₹499',deliveryTime:'2-4 days',deliveryFee:'Free',deliveryType:'standard',realProduct:null});
      return;
    }

    const isFood = product.isFood;
    resolve({
      itemClean:         product.name,
      category:          isFood?'food':(product.category||'other'),
      emoji:             product.emoji||(isFood?'🍽️':'🛒'),
      platform:          platformData.name,
      platformColor:     platformData.color,
      platformLogo:      platformData.logo,
      seller:            isFood?product.restaurantName:(product.seller||product.brand),
      restaurantName:    isFood?product.restaurantName:null,
      restaurantRating:  isFood?product.restaurantRating:null,
      restaurantAddress: isFood?product.restaurantAddress:null,
      brand:             product.brand||null,
      rating:            product.rating||null,
      reviews:           product.reviews||null,
      qty, unit, size, color,
      unitPrice, price:totalPrice,
      deliveryTime:  product.deliveryTime,
      deliveryFee:   product.deliveryFee||(isFood?'₹30':'Free'),
      deliveryType:  (isFood||platformKey==='blinkit'||platformKey==='zepto')?'express':'standard',
      realProduct:   product,
    });
  });
}
