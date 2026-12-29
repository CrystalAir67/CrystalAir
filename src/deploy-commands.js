require('dotenv').config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const commands = [
  new SlashCommandBuilder().setName('verify').setDescription('Get a one-time code to link your Roblox account in-game.'),
  new SlashCommandBuilder().setName('profile').setDescription('View a linked Roblox account.')
    .addUserOption(o => o.setName('user').setDescription('Member to look up')),
  new SlashCommandBuilder().setName('products').setDescription('Browse approved marketplace products.')
    .addStringOption(o => o.setName('search').setDescription('Search by product or category')),
  new SlashCommandBuilder().setName('apply').setDescription('Apply to become an approved seller.')
    .addStringOption(o => o.setName('about').setDescription('What do you want to sell?').setRequired(true).setMaxLength(800)),
  new SlashCommandBuilder().setName('product-add').setDescription('Submit a product for staff approval.')
    .addStringOption(o => o.setName('name').setDescription('Product name').setRequired(true).setMaxLength(80))
    .addStringOption(o => o.setName('description').setDescription('Description').setRequired(true).setMaxLength(900))
    .addNumberOption(o => o.setName('price').setDescription('Price').setRequired(true).setMinValue(0))
    .addStringOption(o => o.setName('category').setDescription('Category').setRequired(true))
    .addStringOption(o => o.setName('hub-url').setDescription('HTTPS purchase page on your hub').setRequired(true)),
  new SlashCommandBuilder().setName('seller-review').setDescription('Approve or reject a seller application.')
    .addIntegerOption(o => o.setName('application-id').setDescription('Application ID').setRequired(true))
    .addStringOption(o => o.setName('decision').setDescription('Decision').setRequired(true)
      .addChoices({name:'Approve',value:'approved'},{name:'Reject',value:'rejected'}))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('product-review').setDescription('Approve or reject a product.')
    .addIntegerOption(o => o.setName('product-id').setDescription('Product ID').setRequired(true))
    .addStringOption(o => o.setName('decision').setDescription('Decision').setRequired(true)
      .addChoices({name:'Approve',value:'approved'},{name:'Reject',value:'rejected'}))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('analytics').setDescription('View marketplace management analytics.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('manage').setDescription('Open the staff management overview.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
].map(c => c.toJSON());
(async () => {
  if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID || !process.env.GUILD_ID) throw new Error('Set DISCORD_TOKEN, CLIENT_ID and GUILD_ID.');
  const rest = new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), {body:commands});
  console.log(`Registered ${commands.length} commands.`);
})().catch(e => { console.error(e); process.exit(1); });
