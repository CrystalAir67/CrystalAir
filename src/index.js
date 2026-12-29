require('dotenv').config();
const express = require('express');
const { Client, GatewayIntentBits, Events, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./db');
const client = new Client({intents:[GatewayIntentBits.Guilds]});
const app = express();
app.use(express.json({limit:'32kb'}));
const staffRoles = (process.env.STAFF_ROLE_IDS || '').split(',').map(x=>x.trim()).filter(Boolean);
const isStaff = m => m && (m.permissions?.has('ManageGuild') || staffRoles.some(id=>m.roles?.cache?.has(id)));
const money = n => `${process.env.CURRENCY || 'GBP'} ${Number(n).toFixed(2)}`;
const makeCode = () => String(Math.floor(100000 + Math.random()*900000));

app.post('/api/roblox/verify', (req,res) => {
  if (!process.env.ROBLOX_VERIFY_SECRET || req.get('x-aeromarket-secret') !== process.env.ROBLOX_VERIFY_SECRET)
    return res.status(401).json({ok:false,error:'Unauthorized'});
  const {code,robloxId,robloxUsername} = req.body || {};
  if (!/^\d{6}$/.test(String(code||'')) || !/^\d+$/.test(String(robloxId||'')) || typeof robloxUsername !== 'string' || !robloxUsername.trim())
    return res.status(400).json({ok:false,error:'Invalid request'});
  const pending = db.prepare('SELECT * FROM verification_codes WHERE code=?').get(String(code));
  if (!pending || pending.expires_at < Date.now()) {
    if (pending) db.prepare('DELETE FROM verification_codes WHERE code=?').run(String(code));
    return res.status(404).json({ok:false,error:'Code invalid or expired'});
  }
  const linked = db.prepare('SELECT discord_id FROM users WHERE roblox_id=?').get(String(robloxId));
  if (linked && linked.discord_id !== pending.discord_id) return res.status(409).json({ok:false,error:'Roblox account already linked'});
  try {
    db.prepare(`INSERT INTO users(discord_id,roblox_id,roblox_username,verified_at) VALUES(?,?,?,?)
      ON CONFLICT(discord_id) DO UPDATE SET roblox_id=excluded.roblox_id,roblox_username=excluded.roblox_username,verified_at=excluded.verified_at`)
      .run(pending.discord_id,String(robloxId),robloxUsername.trim(),new Date().toISOString());
    db.prepare('DELETE FROM verification_codes WHERE code=?').run(String(code));
    return res.json({ok:true});
  } catch (e) { console.error(e); return res.status(500).json({ok:false,error:'Database error'}); }
});
app.get('/health',(_req,res)=>res.json({ok:true,service:'AeroMarket'}));

client.once(Events.ClientReady,c=>console.log(`AeroMarket ready as ${c.user.tag}`));
client.on(Events.InteractionCreate,async i=>{
 try {
  if (!i.isChatInputCommand()) return;
  const cmd=i.commandName;
  if (cmd==='verify') {
    const user=db.prepare('SELECT * FROM users WHERE discord_id=?').get(i.user.id);
    if (user) return i.reply({ephemeral:true,content:`Already linked to **${user.roblox_username}**.`});
    const code=makeCode();
    db.prepare('DELETE FROM verification_codes WHERE discord_id=?').run(i.user.id);
    db.prepare('INSERT INTO verification_codes(code,discord_id,expires_at) VALUES(?,?,?)').run(code,i.user.id,Date.now()+600000);
    const e=new EmbedBuilder().setColor(0x5865F2).setTitle('Verify your Roblox account')
      .setDescription('Join the official AeroMarket Roblox experience and enter this one-time code in its verification panel.')
      .addFields({name:'Your code',value:`\`${code}\``},{name:'Expires',value:'10 minutes',inline:true})
      .setFooter({text:'Only enter this code inside the official game.'});
    return i.reply({ephemeral:true,embeds:[e]});
  }
  if (cmd==='profile') {
    const target=i.options.getUser('user')||i.user;
    const u=db.prepare('SELECT * FROM users WHERE discord_id=?').get(target.id);
    const e=new EmbedBuilder().setColor(u?0x57F287:0xED4245).setTitle(`${target.username}'s AeroMarket profile`)
      .setDescription(u?`**Roblox:** [${u.roblox_username}](https://www.roblox.com/users/${u.roblox_id}/profile)\n**Roblox ID:** ${u.roblox_id}\n**Verified:** <t:${Math.floor(new Date(u.verified_at).getTime()/1000)}:R>`:'No Roblox account is linked.');
    return i.reply({ephemeral:true,embeds:[e]});
  }
  if (cmd==='products') {
    const q=i.options.getString('search');
    const rows=q?db.prepare("SELECT * FROM products WHERE status='approved' AND (name LIKE ? OR category LIKE ?) ORDER BY id DESC LIMIT 10").all(`%${q}%`,`%${q}%`)
      :db.prepare("SELECT * FROM products WHERE status='approved' ORDER BY id DESC LIMIT 10").all();
    if (!rows.length) return i.reply({content:'No approved products found.',ephemeral:true});
    const e=new EmbedBuilder().setColor(0x5865F2).setTitle('AeroMarket | Products')
      .setDescription(rows.map(p=>`**#${p.id} · ${p.name}**\n${p.description.slice(0,180)}\n**${money(p.price)}** · ${p.category}`).join('\n\n'))
      .setFooter({text:'Use the buttons below to open product pages on our hub.'});
    const components=[];
    for(let n=0;n<rows.length;n+=5) components.push(new ActionRowBuilder().addComponents(rows.slice(n,n+5).map(p=>
      new ButtonBuilder().setLabel(`Buy #${p.id}`).setStyle(ButtonStyle.Link).setURL(p.hub_url))));
    return i.reply({embeds:[e],components});
  }
  if (cmd==='apply') {
    const about=i.options.getString('about',true);
    const r=db.prepare('INSERT INTO applications(discord_id,message) VALUES(?,?)').run(i.user.id,about);
    const e=new EmbedBuilder().setColor(0xFEE75C).setTitle('Seller application received')
      .setDescription(about).addFields({name:'Applicant',value:`<@${i.user.id}>`},{name:'Application ID',value:String(r.lastInsertRowid)});
    await i.reply({ephemeral:true,content:`Application #${r.lastInsertRowid} submitted for staff review.`});
    return i.channel?.send({embeds:[e]}).catch(()=>{});
  }
  if (cmd==='product-add') {
    const u=db.prepare('SELECT * FROM users WHERE discord_id=?').get(i.user.id);
    if (!u) return i.reply({ephemeral:true,content:'Verify your Roblox account with /verify first.'});
    const url=i.options.getString('hub-url',true);
    if (!/^https:\/\/\S+$/i.test(url)) return i.reply({ephemeral:true,content:'Purchase URL must use HTTPS.'});
    const r=db.prepare('INSERT INTO products(name,description,price,category,seller_discord_id,hub_url) VALUES(?,?,?,?,?,?)')
      .run(i.options.getString('name',true),i.options.getString('description',true),i.options.getNumber('price',true),i.options.getString('category',true),i.user.id,url);
    return i.reply({ephemeral:true,content:`Product #${r.lastInsertRowid} submitted. Staff approval is required before it appears in /products.`});
  }
  if (cmd==='product-review') {
    if (!isStaff(i.member)) return i.reply({ephemeral:true,content:'Staff access required.'});
    const id=i.options.getInteger('product-id',true), decision=i.options.getString('decision',true);
    const r=db.prepare('UPDATE products SET status=? WHERE id=?').run(decision,id);
    return i.reply({ephemeral:true,content:r.changes?`Product #${id} marked ${decision}.`:'Product not found.'});
  }
  if (cmd==='analytics'||cmd==='manage') {
    if (!isStaff(i.member)) return i.reply({ephemeral:true,content:'Staff access required.'});
    const count=sql=>db.prepare(sql).get().n;
    const e=new EmbedBuilder().setColor(0x5865F2).setTitle('AeroMarket | Management & Analytics')
      .addFields(
       {name:'All products',value:String(count('SELECT COUNT(*) n FROM products')),inline:true},
       {name:'Approved',value:String(count("SELECT COUNT(*) n FROM products WHERE status='approved'")),inline:true},
       {name:'Pending',value:String(count("SELECT COUNT(*) n FROM products WHERE status='pending'")),inline:true},
       {name:'Verified users',value:String(count('SELECT COUNT(*) n FROM users')),inline:true},\n       {name:'Approved sellers',value:String(count('SELECT COUNT(*) n FROM sellers')),inline:true},
       {name:'Seller applicants',value:String(count("SELECT COUNT(*) n FROM applications WHERE status='pending'")),inline:true}
      ).setFooter({text:'Sales and revenue require a signed purchase webhook from your hub.'});
    return i.reply({ephemeral:true,embeds:[e]});
  }
 } catch(e) {
  console.error(e);
  const p={ephemeral:true,content:'AeroMarket encountered an error. Please try again or contact staff.'};
  if(i.replied||i.deferred) await i.followUp(p).catch(()=>{}); else await i.reply(p).catch(()=>{});
 }
});
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log(`AeroMarket API listening on ${port}`));
if(!process.env.DISCORD_TOKEN) throw new Error('DISCORD_TOKEN is missing.');
client.login(process.env.DISCORD_TOKEN);
