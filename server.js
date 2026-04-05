require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const app = express();
const PORT = process.env.PORT || 10000;

// --- CONFIGURATION ---
const TINYPESA_API_KEY = process.env.TINYPESA_API_KEY; // from .env
const PROVIDER_API_KEY = process.env.PROVIDER_API_KEY || 'YOUR_SMM_PROVIDER_API_KEY_HERE';
const PROVIDER_API_URL = 'https://smmprovider.com/api/v2';

// Simple in-memory database
let db = { users: {}, orders: {} };

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// --- FRONTEND ---
app.get('/', (req, res) => {
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Mighty Monk SMM</title>
<style>
body{margin:0;background:#000;color:#00FF41;font-family:'Courier New',monospace;overflow-x:hidden;}
canvas{position:fixed;top:0;left:0;z-index:-1;opacity:0.8;}
.app-container{max-width:500px;margin:40px auto;background:rgba(0,0,0,0.9);border:1px solid #00FF41;padding:25px;border-radius:8px;box-shadow:0 0 25px #00FF41;position:relative;z-index:1;}
h1{text-align:center;text-transform:uppercase;letter-spacing:3px;margin-bottom:5px;}
.subtitle{text-align:center;font-size:12px;margin-bottom:25px;color:#fff;}
.section{border-top:1px solid #333;padding-top:15px;margin-top:15px;}
input,select,button{width:100%;padding:12px;margin:8px 0;border:1px solid #00FF41;background:#000;color:#00FF41;border-radius:4px;box-sizing:border-box;font-size:14px;}
button{font-weight:bold;cursor:pointer;transition:0.3s;}
button:hover{background:#00FF41;color:#000;}
#log{font-size:12px;color:#fff;text-align:center;margin-top:10px;}
</style>
</head>
<body>
<canvas id="matrix"></canvas>
<div class="app-container">
<h1>⛩️ MIGHTY MONK ⛩️</h1>
<div class="subtitle">PREMIUM SOCIAL GAINS PLATFORM</div>

<div class="section">
<h3>💰 STEP 1: ADD FUNDS (M-PESA)</h3>
<input type="text" id="userPhone" placeholder="Enter Phone (2547XXXXXXXX)">
<input type="number" id="depositAmt" placeholder="Amount (KES)">
<button onclick="depositFunds()">GET STK PUSH</button>
</div>

<div class="section">
<h3>📈 STEP 2: BOOST PROFILE</h3>
<select id="serviceType">
<optgroup label="INSTAGRAM">
<option value="1">Instagram Followers [High Quality] - 150 KES</option>
<option value="2">Instagram Likes [Instant] - 40 KES</option>
</optgroup>
<optgroup label="TIKTOK">
<option value="3">TikTok Views [Viral] - 15 KES</option>
<option value="4">TikTok Followers - 180 KES</option>
</optgroup>
<optgroup label="TELEGRAM/FB/YT">
<option value="5">Telegram Members - 190 KES</option>
<option value="6">YouTube Views - 450 KES</option>
</optgroup>
</select>
<input type="text" id="targetLink" placeholder="Paste Link (URL)">
<input type="number" id="quantity" placeholder="Quantity (e.g. 1000)">
<button onclick="placeOrder()">LAUNCH GAINS</button>
</div>

<div class="section">
<h3>🔍 CHECK ORDER</h3>
<input type="text" id="orderID" placeholder="Enter Order ID">
<button onclick="checkStatus()">TRACK STATUS</button>
</div>

<div id="log">Welcome, Monk. Ready for growth.</div>
</div>

<script>
const c=document.getElementById('matrix'),ctx=c.getContext('2d');
c.width=window.innerWidth;c.height=window.innerHeight;
const s="MONK⛩️GAINS101010",f=16,col=c.width/f,d=Array(Math.floor(col)).fill(1);
function draw(){ctx.fillStyle='rgba(0,0,0,0.05)';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#00FF41';ctx.font=f+'px monospace';d.forEach((y,i)=>{const t=s[Math.floor(Math.random()*s.length)];ctx.fillText(t,i*f,y*f);if(y*f>c.height&&Math.random()>0.97)d[i]=0;d[i]++;});}
setInterval(draw,35);

async function depositFunds(){
    const phone=document.getElementById('userPhone').value,
          amount=document.getElementById('depositAmt').value;
    document.getElementById('log').innerText="Requesting M-Pesa STK Push...";
    const res = await fetch('/api/deposit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount,phone})});
    const data = await res.json();
    alert(data.message);
}

async function placeOrder(){
    const phone=document.getElementById('userPhone').value;
    const res=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        phone,
        service:document.getElementById('serviceType').value,
        link:document.getElementById('targetLink').value,
        qty:document.getElementById('quantity').value
    })});
    const data=await res.json();
    document.getElementById('log').innerText=data.message;
    if(data.orderID) alert("Your Order ID is: "+data.orderID);
}

async function checkStatus(){
    const id=document.getElementById('orderID').value;
    const res=await fetch('/api/status/'+id);
    const data=await res.json();
    document.getElementById('log').innerText="Order Status: "+data.status;
}
</script>
</body>
</html>`);
});

// --- API LOGIC ---
app.post('/api/deposit', async (req,res)=>{
    const {amount,phone} = req.body;
    try{
        await axios.post('https://tinypesa.com/api/v1/split/checkout',`amount=${amount}&msisdn=${phone}&account_no=MightyMonk`,{
            headers:{
                'ApiKey': TINYPESA_API_KEY,
                'Content-Type':'application/x-www-form-urlencoded'
            }
        });
        res.json({success:true,message:"Check your phone for M-Pesa STK push!"});
    }catch(e){
        console.error(e.message);
        res.status(500).json({error:"TinyPesa Error"});
    }
});

app.post('/api/order', async (req,res)=>{
    const {phone,service,link,qty} = req.body;
    if(!db.users[phone]) db.users[phone] = {balance:0};
    const user = db.users[phone];
    const cost = (150/1000)*qty; // simple cost calc
    if(user.balance<cost) return res.json({message:`❌ Insufficient Balance! Need ${cost} KES`});
    const orderID = "MONK-"+Math.floor(Math.random()*9999);
    user.balance -= cost;
    db.orders[orderID] = {status:"Pending",link};
    res.json({message:"✅ Order Sent Successfully!",orderID});
});

app.post('/webhook', (req,res)=>{
    const {ResultCode,Msisdn,Amount} = req.body;
    if(ResultCode===0){
        if(!db.users[Msisdn]) db.users[Msisdn]={balance:0};
        db.users[Msisdn].balance += parseFloat(Amount);
        console.log(`[PAYMENT] Added ${Amount} KES to ${Msisdn}`);
    }
    res.sendStatus(200);
});

app.get('/api/status/:id', (req,res)=>{
    const order = db.orders[req.params.id] || {status:"Not Found"};
    res.json(order);
});

app.listen(PORT,()=>console.log(`⛩️ Mighty Monk SMM Online on Port ${PORT}`));
