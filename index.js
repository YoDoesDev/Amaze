// Automated Deploy Active: May 2026.
// Amaze Bot - Optimized for Performance and Scalability

// --- 1. EXTERNAL DEPENDENCIES ---
const {
    Client,
    Collection,
    GatewayIntentBits,
    ActivityType,
    Options,
    Partials
} = require('discord.js');
const express = require('express');
require('dotenv').config();

if (!process.env.TOKEN) {
    throw new Error('TOKEN environment variable is required.');
}

// --- DATABASE & MANAGERS ---
const { initDb, db } = require('./utils/database.js');
initDb();

// --- 3. CUSTOM UTILITIES ---
const { loadCommands, loadSlashCommands } = require('./utils/handlers/cmdLoader.js');
const { startHttpServer, setupIntegrations } = require('./utils/handlers/integrations.js');
const {
  reputation, 
  vouch_history, 
  amash, 
  investments, 
  inventory, 
  portfolio, 
  clearCache
} = require("./utils/cache.js");

// --- 4. EVENT HANDLERS ---
const { greetings } = require("./utils/events/guildCreate.js");
const { execPrefix } = require("./utils/events/messageCreate.js");
const { execSlash } = require("./utils/events/interactionCreate.js");

// --- 5. INITIALIZATION ---
const app = express();
app.use(express.json());
const httpServer = startHttpServer(app);

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.GuildMembers
    ],
    partials: [
        Partials.Channel
    ],
    // Extreme memory optimization for 256MB RAM
    makeCache: Options.cacheWithLimits({
        MessageManager: 10,
        PresenceManager: 0,
        ReactionManager: 0,
        GuildMemberManager: 50,
        UserManager: 50,
        ThreadManager: 0,
        ThreadMemberManager: 0
    })
});

client.commands = new Collection();
client.slashCommands = new Collection();
client.aliases = new Map();

// Fire up the systems
loadCommands(client);
loadSlashCommands(client);

// Fire up cache clearing command

const cacheClearInterval = setInterval(() => {
  clearCache([reputation, vouch_history, amash, investments, inventory, portfolio]);
}, 1000 * 60 * 10);

// --- 6. CLIENT READY EVENT ---
client.once("clientReady", () => {
    console.log(`>>> [SYSTEM] Amaze Live: ${client.guilds.cache.size} servers.`);
    
    // Launch Webhooks and Top.gg Sync
    setupIntegrations(client, app, db);
    
    client.user.setActivity(`!help | Circulating Amash in ${client.guilds.cache.size} servers`, {
        type: ActivityType.Watching
    });
});

// --- 7. INTERACTION LISTENER ---
client.on("interactionCreate", async interaction => {
    await execSlash(interaction, client);
});

// --- 8. MESSAGE LISTENER ---
client.on('messageCreate', async (message) => {
    await execPrefix(message, client);
});

client.on("guildCreate", async guild => {
    await greetings(guild);
});

let isShuttingDown = false;
function shutdown(exitCode = 0) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    clearInterval(cacheClearInterval);
    client.destroy();

    const closeDatabase = () => {
        if (db.open) db.close();
        process.exitCode = exitCode;
    };

    if (httpServer.listening) {
        httpServer.close(closeDatabase);
    } else {
        closeDatabase();
    }
}

process.on('unhandledRejection', (error) => {
    console.error('Promise rejection:', error);
});

process.on('uncaughtException', (error) => {
    console.error('Exception:', error);
    shutdown(1);
});

process.once('SIGINT', () => shutdown());
process.once('SIGTERM', () => shutdown());

// --- 9. START BOT ---
client.login(process.env.TOKEN).catch(error => {
    console.error('>>> [ERROR] Discord login failed:', error);
    shutdown(1);
});