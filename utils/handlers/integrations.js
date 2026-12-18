const { AutoPoster } = require('topgg-autoposter');

function startHttpServer(app) {
  const healthCheck = (req, res) => res.status(200).send('OK');
  app.get('/', healthCheck);
  app.get('/health', healthCheck);

  const port = process.env.PORT || 2186;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`>>> [SERVER] HTTP listener live on port ${port}`);
  });
  return server;
}

module.exports = {
  startHttpServer,
  setupIntegrations: (client, app, db) => {
    if (process.env.TOPGG_TOKEN) {
      // 1. Top.gg Autoposter
      const ap = AutoPoster(process.env.TOPGG_TOKEN, client);

      ap.on("error", err => {
  console.error("TopGG error:", err);
});
      try{
        ap.on('posted', () => {
        console.log('>>> [TOP.GG] Stats synced successfully!');
        });
      }catch (err) {
         console.log("Top.gg is acting up again, skipping this update...");
      }
      
      // 2. Vote Webhook Route
      app.post('/votereward', (req, res) => {
        res.status(200).send("OK");
        const { userId } = req.body;
        if (!userId) return;

        try {
          db.prepare(`
            INSERT INTO amash (userid, bucks) 
            VALUES(?, 150) 
            ON CONFLICT(userid) 
            DO UPDATE SET bucks = bucks + 150
          `).run(userId);

          console.log(`>>> [VOTE] Reward +150 to ${userId}`);
          
          client.users.fetch(userId)
            .then(user => user.send("Thanks for voting! You've received **150 bucks**. 🚀"))
            .catch(() => {}); 
        } catch (err) {
          console.error(">>> [ERROR] Vote Reward DB Fail:", err.message);
        }
      });

      // 3. Webhook route /votereward mounted on shared Express server
    }
  }
};
