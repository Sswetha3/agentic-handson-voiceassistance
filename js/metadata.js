/**
 * metadata.js — AI-VAOM Real Platform Metadata
 */

const PLATFORM_METADATA = {
  swiggy: {
    name:'Swiggy', logo:'🟠', color:'#FC8019', categories:['food','grocery'],
    restaurants:[
      { id:'SW001', name:'Behrouz Biryani', rating:'4.3', address:'Madhapur, Hyderabad', deliveryTime:'35-45 min', deliveryFee:'₹30', tags:['Biryani','Mughlai'],
        menu:[{id:'SW001-1',name:'Dum Chicken Biryani',price:299,category:'biryani',emoji:'🍛'},{id:'SW001-2',name:'Dum Mutton Biryani',price:369,category:'biryani',emoji:'🍛'},{id:'SW001-3',name:'Veg Dum Biryani',price:219,category:'biryani',emoji:'🍛'}]},
      { id:'SW002', name:'Paradise Biryani', rating:'4.5', address:'Secunderabad, Hyderabad', deliveryTime:'30-40 min', deliveryFee:'₹25', tags:['Biryani','Hyderabadi'],
        menu:[{id:'SW002-1',name:'Chicken Biryani',price:249,category:'biryani',emoji:'🍛'},{id:'SW002-2',name:'Mutton Biryani',price:329,category:'biryani',emoji:'🍛'},{id:'SW002-3',name:'Veg Biryani',price:179,category:'biryani',emoji:'🍛'},{id:'SW002-4',name:'Egg Biryani',price:199,category:'biryani',emoji:'🍛'}]},
      { id:'SW003', name:'MTR Restaurant', rating:'4.4', address:'Jubilee Hills, Hyderabad', deliveryTime:'20-30 min', deliveryFee:'₹20', tags:['South Indian','Breakfast'],
        menu:[{id:'SW003-1',name:'Masala Dosa',price:89,category:'dosa',emoji:'🥞'},{id:'SW003-2',name:'Plain Dosa',price:69,category:'dosa',emoji:'🥞'},{id:'SW003-3',name:'Rava Idli',price:79,category:'idli',emoji:'🥞'},{id:'SW003-4',name:'Medu Vada',price:69,category:'vada',emoji:'🥞'},{id:'SW003-5',name:'Uttapam',price:99,category:'dosa',emoji:'🥞'},{id:'SW003-6',name:'Filter Coffee',price:49,category:'beverage',emoji:'☕'}]},
      { id:'SW004', name:"Haldiram's", rating:'4.2', address:'Banjara Hills, Hyderabad', deliveryTime:'20-30 min', deliveryFee:'₹20', tags:['Snacks','Sweets'],
        menu:[{id:'SW004-1',name:'Samosa',price:49,category:'snack',emoji:'🥟'},{id:'SW004-2',name:'Aloo Tikki',price:59,category:'snack',emoji:'🥟'},{id:'SW004-3',name:'Dal Makhani',price:179,category:'main',emoji:'🍲'},{id:'SW004-4',name:'Masala Chai',price:39,category:'beverage',emoji:'☕'}]},
      { id:'SW005', name:'Wok On Fire', rating:'4.0', address:'Kondapur, Hyderabad', deliveryTime:'25-35 min', deliveryFee:'₹30', tags:['Chinese','Noodles'],
        menu:[{id:'SW005-1',name:'Veg Hakka Noodles',price:149,category:'noodles',emoji:'🍜'},{id:'SW005-2',name:'Chicken Hakka Noodles',price:179,category:'noodles',emoji:'🍜'},{id:'SW005-3',name:'Chicken Fried Rice',price:169,category:'rice',emoji:'🍚'}]},
      { id:'SW006', name:'Baskin Robbins', rating:'4.3', address:'Kukatpally, Hyderabad', deliveryTime:'15-25 min', deliveryFee:'₹20', tags:['Ice Cream','Dessert'],
        menu:[{id:'SW006-1',name:'Single Scoop Ice Cream',price:99,category:'icecream',emoji:'🍦'},{id:'SW006-2',name:'Double Scoop Ice Cream',price:159,category:'icecream',emoji:'🍦'},{id:'SW006-3',name:'Milkshake',price:179,category:'icecream',emoji:'🥤'}]},
    ]
  },
  zomato: {
    name:'Zomato', logo:'🔴', color:'#E23744', categories:['food'],
    restaurants:[
      { id:'ZO001', name:'Burger King', rating:'4.1', address:'Hitech City, Hyderabad', deliveryTime:'25-35 min', deliveryFee:'₹30', tags:['Burgers','Fast Food'],
        menu:[{id:'ZO001-1',name:'Whopper Chicken Burger',price:199,category:'burger',emoji:'🍔'},{id:'ZO001-2',name:'Crispy Veg Burger',price:139,category:'burger',emoji:'🍔'},{id:'ZO001-3',name:'BK Fries',price:89,category:'sides',emoji:'🍟'}]},
      { id:'ZO002', name:'Subway', rating:'4.0', address:'Madhapur, Hyderabad', deliveryTime:'20-30 min', deliveryFee:'₹25', tags:['Sandwiches','Healthy'],
        menu:[{id:'ZO002-1',name:'Chicken Teriyaki Sub',price:199,category:'sub',emoji:'🥪'},{id:'ZO002-2',name:'Veggie Delite Sub',price:149,category:'sub',emoji:'🥪'}]},
      { id:'ZO003', name:'Al Bake Shawarma', rating:'4.2', address:'Tolichowki, Hyderabad', deliveryTime:'20-30 min', deliveryFee:'₹20', tags:['Shawarma','Arabian'],
        menu:[{id:'ZO003-1',name:'Chicken Shawarma Roll',price:99,category:'shawarma',emoji:'🌯'},{id:'ZO003-2',name:'Chicken Shawarma Plate',price:149,category:'shawarma',emoji:'🌯'}]},
      { id:'ZO004', name:'Punjabi Dhaba', rating:'4.1', address:'SR Nagar, Hyderabad', deliveryTime:'30-40 min', deliveryFee:'₹25', tags:['North Indian'],
        menu:[{id:'ZO004-1',name:'Dal Makhani',price:199,category:'dal',emoji:'🍲'},{id:'ZO004-2',name:'Paneer Butter Masala',price:249,category:'paneer',emoji:'🧀'},{id:'ZO004-3',name:'Butter Chicken',price:269,category:'chicken',emoji:'🍗'}]},
      { id:'ZO005', name:'Italiano Kitchen', rating:'4.2', address:'Banjara Hills, Hyderabad', deliveryTime:'30-40 min', deliveryFee:'₹35', tags:['Italian','Pasta'],
        menu:[{id:'ZO005-1',name:'Spaghetti Aglio Olio',price:229,category:'pasta',emoji:'🍝'},{id:'ZO005-2',name:'Penne Arrabbiata',price:219,category:'pasta',emoji:'🍝'},{id:'ZO005-3',name:'Fettuccine Alfredo',price:249,category:'pasta',emoji:'🍝'}]},
    ]
  },
  dominos: {
    name:"Domino's", logo:'🔵', color:'#006491', categories:['food'],
    restaurants:[
      { id:'DOM001', name:"Domino's Pizza", rating:'4.2', address:'Madhapur, Hyderabad', deliveryTime:'20-30 min', deliveryFee:'Free over ₹199', tags:['Pizza'],
        menu:[{id:'DOM001-1',name:'Margherita Pizza',price:199,category:'pizza',emoji:'🍕'},{id:'DOM001-2',name:'Cheese Pizza',price:299,category:'pizza',emoji:'🍕'},{id:'DOM001-3',name:'Farm House Pizza',price:399,category:'pizza',emoji:'🍕'},{id:'DOM001-4',name:'Chicken Dominator Pizza',price:529,category:'pizza',emoji:'🍕'},{id:'DOM001-5',name:'Peppy Paneer Pizza',price:399,category:'pizza',emoji:'🍕'},{id:'DOM001-6',name:'Garlic Bread',price:129,category:'sides',emoji:'🍞'},{id:'DOM001-7',name:'Choco Lava Cake',price:89,category:'dessert',emoji:'🎂'},{id:'DOM001-8',name:'Chicken Wings',price:169,category:'sides',emoji:'🍗'}]}
    ]
  },
  amazon: {
    name:'Amazon', logo:'🟡', color:'#FF9900', categories:['electronics','books','sports','furniture'],
    products:[
      {id:'AM001',name:'Apple iPhone 15 128GB Black',price:79900,rating:'4.5',reviews:'12,453',brand:'Apple',seller:'Appario Retail',delivery:'1-2 days',category:'electronics',emoji:'📱'},
      {id:'AM002',name:'boAt Rockerz 255 Pro Bluetooth Earphones',price:1299,rating:'4.1',reviews:'45,678',brand:'boAt',seller:'boAt Lifestyle',delivery:'1-3 days',category:'electronics',emoji:'🎧'},
      {id:'AM003',name:'JBL Tune 510BT Wireless Headphones',price:2499,rating:'4.3',reviews:'22,100',brand:'JBL',seller:'JBL India',delivery:'1-3 days',category:'electronics',emoji:'🎧'},
      {id:'AM004',name:'Anker 20W USB-C Fast Charger',price:799,rating:'4.4',reviews:'18,900',brand:'Anker',seller:'AnkerDirect',delivery:'1-3 days',category:'electronics',emoji:'🔌'},
      {id:'AM005',name:'Mi 20000mAh Power Bank Pro',price:1799,rating:'4.3',reviews:'67,000',brand:'Mi',seller:'Mi India',delivery:'1-3 days',category:'electronics',emoji:'🔋'},
      {id:'AM006',name:'Lenovo IdeaPad Slim 3 Laptop i5 16GB 512GB',price:52990,rating:'4.2',reviews:'5,670',brand:'Lenovo',seller:'Lenovo India',delivery:'2-3 days',category:'electronics',emoji:'💻'},
      {id:'AM007',name:'Logitech MK215 Wireless Keyboard Mouse',price:1495,rating:'4.2',reviews:'34,500',brand:'Logitech',seller:'Logitech India',delivery:'1-3 days',category:'electronics',emoji:'⌨️'},
      {id:'AM008',name:'Noise ColorFit Pulse 2 Smartwatch',price:1999,rating:'4.0',reviews:'15,400',brand:'Noise',seller:'Go Noise',delivery:'2-3 days',category:'electronics',emoji:'⌚'},
      {id:'AM009',name:'Atomic Habits James Clear',price:349,rating:'4.7',reviews:'98,000',brand:'Penguin',seller:'Amazon Retail',delivery:'2-4 days',category:'books',emoji:'📚'},
      {id:'AM010',name:'Rich Dad Poor Dad Robert Kiyosaki',price:279,rating:'4.6',reviews:'75,000',brand:'Manjul',seller:'Amazon Retail',delivery:'2-4 days',category:'books',emoji:'📚'},
      {id:'AM011',name:'Wings of Fire APJ Abdul Kalam',price:149,rating:'4.8',reviews:'1,20,000',brand:'Universities Press',seller:'Amazon Retail',delivery:'2-4 days',category:'books',emoji:'📚'},
      {id:'AM012',name:'Dumbbells Hex Rubber 5KG Pair',price:1299,rating:'4.1',reviews:'12,300',brand:'Kore',seller:'Kore Fitness',delivery:'3-5 days',category:'sports',emoji:'🏋️'},
      {id:'AM013',name:'Hero Sprint 26T Mountain Bicycle',price:8999,rating:'4.1',reviews:'5,670',brand:'Hero',seller:'Hero Cycles',delivery:'5-7 days',category:'sports',emoji:'🚲'},
      {id:'AM014',name:'Green Soul Monster Pro Office Chair',price:15999,rating:'4.3',reviews:'9,800',brand:'Green Soul',seller:'Green Soul',delivery:'5-7 days',category:'furniture',emoji:'🪑'},
    ]
  },
  flipkart: {
    name:'Flipkart', logo:'🔷', color:'#2874F0', categories:['electronics'],
    products:[
      {id:'FK001',name:'Samsung 43 inch 4K Smart TV',price:28990,rating:'4.3',reviews:'34,500',brand:'Samsung',seller:'Flipkart Assured',delivery:'3-5 days',category:'electronics',emoji:'📺'},
      {id:'FK002',name:'Redmi Note 13 Pro 5G 256GB Purple',price:26999,rating:'4.4',reviews:'21,000',brand:'Redmi',seller:'Flipkart Assured',delivery:'1-2 days',category:'electronics',emoji:'📱'},
      {id:'FK003',name:'HP Victus Gaming Laptop Ryzen 5',price:54990,rating:'4.3',reviews:'7,890',brand:'HP',seller:'HP India',delivery:'2-3 days',category:'electronics',emoji:'💻'},
      {id:'FK004',name:'Fastrack Reflex Beat Smartwatch',price:3495,rating:'4.0',reviews:'18,200',brand:'Fastrack',seller:'Fastrack Official',delivery:'2-3 days',category:'electronics',emoji:'⌚'},
    ]
  },
  myntra: {
    name:'Myntra', logo:'🩷', color:'#FF3F6C', categories:['clothing'],
    products:[
      {id:'MY001',name:'Nike Air Max 270 Running Shoes Black',price:9995,rating:'4.5',reviews:'12,000',brand:'Nike',seller:'Nike India',delivery:'3-5 days',category:'clothing',emoji:'👟'},
      {id:'MY002',name:'Adidas Ultraboost 22 Running Shoes',price:14999,rating:'4.4',reviews:'8,500',brand:'Adidas',seller:'Adidas India',delivery:'3-5 days',category:'clothing',emoji:'👟'},
      {id:'MY003',name:'H&M Regular Fit Cotton T-Shirt White',price:699,rating:'4.2',reviews:'45,000',brand:'H&M',seller:'H&M India',delivery:'3-5 days',category:'clothing',emoji:'👕'},
      {id:'MY004',name:"Levi's 511 Slim Fit Jeans Dark Indigo",price:3299,rating:'4.4',reviews:'32,000',brand:"Levi's",seller:"Levi's India",delivery:'3-5 days',category:'clothing',emoji:'👖'},
      {id:'MY005',name:'Puma Hoodie Black',price:2999,rating:'4.3',reviews:'14,500',brand:'Puma',seller:'Puma India',delivery:'3-5 days',category:'clothing',emoji:'🧥'},
      {id:'MY006',name:'Wildcraft 30L Hiking Backpack Olive',price:1799,rating:'4.2',reviews:'11,200',brand:'Wildcraft',seller:'Wildcraft India',delivery:'3-5 days',category:'clothing',emoji:'🎒'},
      {id:'MY007',name:'Bata Formal Leather Shoes Black',price:1999,rating:'4.2',reviews:'34,000',brand:'Bata',seller:'Bata India',delivery:'3-5 days',category:'clothing',emoji:'👞'},
    ]
  },
  ajio: {
    name:'Ajio', logo:'🟣', color:'#8B008B', categories:['clothing'],
    products:[
      {id:'AJ001',name:'FabIndia Men Kurta Indigo Cotton',price:1499,rating:'4.4',reviews:'8,900',brand:'FabIndia',seller:'FabIndia',delivery:'3-5 days',category:'clothing',emoji:'👕'},
      {id:'AJ002',name:'Global Desi Women Printed Saree Pink',price:1999,rating:'4.3',reviews:'5,600',brand:'Global Desi',seller:'AJIO',delivery:'3-5 days',category:'clothing',emoji:'👗'},
      {id:'AJ003',name:'Biba Women Salwar Kameez Blue',price:1699,rating:'4.2',reviews:'12,000',brand:'Biba',seller:'AJIO',delivery:'3-5 days',category:'clothing',emoji:'👗'},
    ]
  },
  blinkit: {
    name:'Blinkit', logo:'🟡', color:'#F8CB2E', categories:['grocery'],
    products:[
      {id:'BL001',name:'Amul Taaza Full Cream Milk 1L',price:68,rating:'4.5',reviews:'89,000',brand:'Amul',seller:'Blinkit Dark Store',delivery:'10-20 min',category:'grocery',emoji:'🥛'},
      {id:'BL002',name:'Amul Butter 100g',price:57,rating:'4.6',reviews:'45,000',brand:'Amul',seller:'Blinkit Dark Store',delivery:'10-20 min',category:'grocery',emoji:'🧈'},
      {id:'BL003',name:'India Gate Basmati Rice 1KG',price:129,rating:'4.5',reviews:'56,000',brand:'India Gate',seller:'Blinkit Dark Store',delivery:'10-20 min',category:'grocery',emoji:'🌾'},
      {id:'BL004',name:'Aashirvaad Atta Whole Wheat 5KG',price:269,rating:'4.5',reviews:'78,000',brand:'Aashirvaad',seller:'Blinkit Dark Store',delivery:'10-20 min',category:'grocery',emoji:'🌾'},
      {id:'BL005',name:'Farm Fresh Eggs 12 pcs',price:84,rating:'4.3',reviews:'22,000',brand:'Blinkit Fresh',seller:'Blinkit Fresh',delivery:'10-20 min',category:'grocery',emoji:'🥚'},
      {id:'BL006',name:'Maggi Masala Noodles Pack of 12',price:129,rating:'4.6',reviews:'1,20,000',brand:'Nestle',seller:'Blinkit Dark Store',delivery:'10-20 min',category:'grocery',emoji:'🍜'},
      {id:'BL007',name:'Fresh Onions 1KG',price:39,rating:'4.2',reviews:'12,000',brand:'Blinkit Fresh',seller:'Blinkit Fresh',delivery:'10-20 min',category:'grocery',emoji:'🧅'},
      {id:'BL008',name:'Surf Excel Easy Wash Detergent 1KG',price:169,rating:'4.4',reviews:'45,000',brand:'Surf Excel',seller:'Blinkit Dark Store',delivery:'10-20 min',category:'grocery',emoji:'🧺'},
    ]
  },
  zepto: {
    name:'Zepto', logo:'🟣', color:'#7B2FBE', categories:['grocery'],
    products:[
      {id:'ZP001',name:'Britannia Bread 400g Brown',price:45,rating:'4.4',reviews:'67,000',brand:'Britannia',seller:'Zepto Express',delivery:'10-20 min',category:'grocery',emoji:'🍞'},
      {id:'ZP002',name:'Tata Salt 1KG',price:24,rating:'4.6',reviews:'1,20,000',brand:'Tata',seller:'Zepto Express',delivery:'10-20 min',category:'grocery',emoji:'🧂'},
      {id:'ZP003',name:'Colgate Strong Teeth Toothpaste 200g',price:89,rating:'4.5',reviews:'89,000',brand:'Colgate',seller:'Zepto Express',delivery:'10-20 min',category:'grocery',emoji:'🪥'},
      {id:'ZP004',name:'Dettol Original Soap 75g 4pcs',price:119,rating:'4.5',reviews:'78,000',brand:'Dettol',seller:'Zepto Express',delivery:'10-20 min',category:'grocery',emoji:'🧼'},
      {id:'ZP005',name:'Parle-G Biscuits 800g',price:45,rating:'4.6',reviews:'2,00,000',brand:'Parle',seller:'Zepto Express',delivery:'10-20 min',category:'grocery',emoji:'🍪'},
    ]
  },
  onemg: {
    name:'1mg', logo:'💊', color:'#FF6F61', categories:['medicine'],
    products:[
      {id:'1MG001',name:'Dolo 650 Paracetamol Tablets Strip of 15',price:30,rating:'4.8',reviews:'2,50,000',brand:'Micro Labs',seller:'1mg Pharmacy',delivery:'2-4 hours',category:'medicine',emoji:'💊'},
      {id:'1MG002',name:'Crocin Advance 500mg Paracetamol 10 tabs',price:27,rating:'4.7',reviews:'1,80,000',brand:'GSK',seller:'1mg Pharmacy',delivery:'2-4 hours',category:'medicine',emoji:'💊'},
      {id:'1MG003',name:'Vicks VapoRub 25g',price:69,rating:'4.6',reviews:'98,000',brand:'Vicks',seller:'1mg Pharmacy',delivery:'2-4 hours',category:'medicine',emoji:'🧪'},
      {id:'1MG004',name:'HealthKart Whey Protein 1KG Chocolate',price:1299,rating:'4.3',reviews:'34,000',brand:'HealthKart',seller:'HealthKart',delivery:'1-2 days',category:'medicine',emoji:'💪'},
      {id:'1MG005',name:'Band-Aid Fabric Strips 10 pcs',price:49,rating:'4.5',reviews:'45,000',brand:'Band-Aid',seller:'1mg Pharmacy',delivery:'2-4 hours',category:'medicine',emoji:'🩹'},
    ]
  },
  nykaa: {
    name:'Nykaa', logo:'🌸', color:'#FC2779', categories:['beauty'],
    products:[
      {id:'NK001',name:'Maybelline Fit Me Matte Foundation',price:449,rating:'4.3',reviews:'34,000',brand:'Maybelline',seller:'Nykaa Beauty',delivery:'2-4 days',category:'beauty',emoji:'💄'},
      {id:'NK002',name:"L'Oreal Paris Revitalift Day Cream 50ml",price:599,rating:'4.4',reviews:'28,000',brand:"L'Oreal",seller:'Nykaa Beauty',delivery:'2-4 days',category:'beauty',emoji:'🧴'},
      {id:'NK003',name:'Lakme Eyeconic Kajal Black',price:179,rating:'4.5',reviews:'89,000',brand:'Lakme',seller:'Nykaa Beauty',delivery:'2-4 days',category:'beauty',emoji:'💄'},
      {id:'NK004',name:'Mamaearth Vitamin C Sunscreen SPF 50',price:399,rating:'4.3',reviews:'56,000',brand:'Mamaearth',seller:'Nykaa Beauty',delivery:'2-4 days',category:'beauty',emoji:'🧴'},
    ]
  },
  decathlon: {
    name:'Decathlon', logo:'🏅', color:'#0082C3', categories:['sports'],
    products:[
      {id:'DC001',name:'Domyos Yoga Mat 8mm Purple',price:999,rating:'4.4',reviews:'22,000',brand:'Domyos',seller:'Decathlon India',delivery:'2-4 days',category:'sports',emoji:'🧘'},
      {id:'DC002',name:'Kipsta Football Size 5',price:599,rating:'4.3',reviews:'18,000',brand:'Kipsta',seller:'Decathlon India',delivery:'2-4 days',category:'sports',emoji:'⚽'},
      {id:'DC003',name:'Perfly Badminton Racket Set',price:899,rating:'4.2',reviews:'12,000',brand:'Perfly',seller:'Decathlon India',delivery:'2-4 days',category:'sports',emoji:'🏸'},
      {id:'DC004',name:'Dumbbells Hex Rubber 5KG Pair',price:1299,rating:'4.4',reviews:'15,000',brand:'Domyos',seller:'Decathlon India',delivery:'2-4 days',category:'sports',emoji:'🏋️'},
    ]
  },
  pepperfry: {
    name:'Pepperfry', logo:'🛋️', color:'#F05A22', categories:['furniture'],
    products:[
      {id:'PF001',name:'Nilkamal Chester 3-Seater Sofa Grey',price:24999,rating:'4.2',reviews:'5,600',brand:'Nilkamal',seller:'Pepperfry',delivery:'7-10 days',category:'furniture',emoji:'🛋️'},
      {id:'PF002',name:'Woodness Solid Wood Study Table Teak',price:8999,rating:'4.3',reviews:'4,500',brand:'Woodness',seller:'Pepperfry',delivery:'5-7 days',category:'furniture',emoji:'🪵'},
      {id:'PF003',name:'Mango Wood Dining Table 4 Seater',price:15999,rating:'4.3',reviews:'2,800',brand:'Pepperfry',seller:'Pepperfry',delivery:'5-7 days',category:'furniture',emoji:'🪵'},
    ]
  },
};

const ATTRIBUTE_WORDS = new Set(['small','medium','large','extra','regular','slim','fit','skinny','loose','oversized','xs','xl','xxl','xxxl','2xl','3xl','red','blue','green','black','white','yellow','orange','pink','purple','grey','gray','brown','navy','beige','cream','maroon','violet','indigo','turquoise','coral','gold','silver','multicolor','multi','printed','dark','light','sky','royal','olive','forest','one','two','three','four','five','six','seven','eight','nine','ten','a','an','the','some','pair','pairs','piece','pieces','kg','litre','ml']);
const FOOD_SIGNALS    = ['swiggy','zomato','dominos','restaurant','food','eat','hungry','meal','biryani','pizza','burger','dosa','chai','coffee','cake','noodles','shawarma','sandwich','chicken','mutton','paneer','dal'];
const PRODUCT_SIGNALS = ['amazon','flipkart','myntra','ajio','blinkit','zepto','1mg','nykaa','decathlon','buy','purchase','shirt','tshirt','t-shirt','shoes','jeans','kurta','laptop','phone','earphone','book','medicine','cream','shampoo'];

function findBestProduct(userText) {
  const txt = userText.toLowerCase();
  const looksLikeFood    = FOOD_SIGNALS.some(s=>txt.includes(s));
  const looksLikeProduct = PRODUCT_SIGNALS.some(s=>txt.includes(s));
  const coreWords = txt.split(/\s+/).filter(w=>w.length>1&&!ATTRIBUTE_WORDS.has(w)&&!/^\d+$/.test(w));
  const platformKeywords = {swiggy:'swiggy',zomato:'zomato',dominos:'dominos',amazon:'amazon',flipkart:'flipkart',myntra:'myntra',ajio:'ajio',blinkit:'blinkit',zepto:'zepto',onemg:'1mg',nykaa:'nykaa',decathlon:'decathlon',pepperfry:'pepperfry'};
  let preferredPlatform=null;
  for (const [k,v] of Object.entries(platformKeywords)) { if(txt.includes(v)){preferredPlatform=k;break;} }
  let best={score:0,product:null,platformKey:null,platformData:null};

  const check=(pk,pd)=>{
    if(!pd)return;
    if(looksLikeProduct&&!looksLikeFood&&['swiggy','zomato','dominos'].includes(pk))return;
    if(looksLikeFood&&!looksLikeProduct&&!['swiggy','zomato','dominos'].includes(pk))return;
    for(const r of(pd.restaurants||[])){
      for(const item of(r.menu||[])){
        const s=scoreMatch(coreWords,txt,item.name,r.tags||[]);
        if(s>best.score){best={score:s,platformKey:pk,platformData:pd,product:{...item,restaurantName:r.name,restaurantRating:r.rating,restaurantAddress:r.address,deliveryTime:r.deliveryTime,deliveryFee:r.deliveryFee,isFood:true}};}
      }
    }
    for(const p of(pd.products||[])){
      const s=scoreMatch(coreWords,txt,p.name,[p.brand,p.category]);
      if(s>best.score){best={score:s,platformKey:pk,platformData:pd,product:{...p,isFood:false}};}
    }
  };

  if(preferredPlatform) check(preferredPlatform,PLATFORM_METADATA[preferredPlatform]);
  if(!best.product||best.score<3){ for(const [k,v] of Object.entries(PLATFORM_METADATA)) check(k,v); }
  return {product:best.product,platformKey:best.platformKey,platformData:best.platformData,score:best.score};
}

function scoreMatch(coreWords,fullTxt,productName,tags=[]){
  let score=0;
  const nl=productName.toLowerCase();
  const pw=nl.split(/[\s()\-,]+/).filter(w=>w.length>1&&!ATTRIBUTE_WORDS.has(w)&&!/^\d+$/.test(w));
  if(fullTxt.includes(nl)){return nl.length*4;}
  for(const uw of coreWords){
    if(uw.length<2)continue;
    for(const p of pw){
      if(p===uw){score+=uw.length*3;break;}
      if(p.startsWith(uw)&&uw.length>=4){score+=uw.length*2;break;}
      if(uw.startsWith(p)&&p.length>=4){score+=p.length*2;break;}
    }
  }
  for(const tag of tags){
    if(!tag)continue;
    const tl=tag.toLowerCase();
    if(coreWords.some(w=>tl.includes(w)&&w.length>=4))score+=tl.length;
  }
  const onlyAttr=coreWords.every(w=>ATTRIBUTE_WORDS.has(w)||!nl.includes(w));
  if(onlyAttr&&score>0)score=Math.floor(score*0.2);
  return score;
}

function formatPrice(price){
  if(typeof price==='string')return price;
  return '₹'+price.toLocaleString('en-IN');
}
