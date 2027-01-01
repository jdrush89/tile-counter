# Tally Me Banana

A React and Capacitor tally counter. Guests keep data on their device. Signed-in users can sync their tallies, tally history, and tally notes across devices.

## Development

```bash
npm install
npm run dev
```

## Production builds

Build the web and mobile assets at the site root:

```bash
npm run build
```

Build for the custom domain:

```bash
VITE_BASE_PATH=/ npm run build
```

Pushes to `main` deploy the Pages build to `https://bananatally.me/`. The deployment workflow reads the active Pages base path from GitHub so asset URLs remain correct if the domain configuration changes.

Guest web data is local to each browser and origin. Use the snapshot export and import features to move data between the retired Spark deployment and GitHub Pages.

In History, search across dates by tile title, individual entry note, or Daily Summary Note. Matching notes show a preview around the match. Select a result to open that day's details.

Edit a tile to set a minimum or maximum goal for a day, week (starting Monday), month, or lifetime. Recurring goals reset on local calendar boundaries and use recorded history entries; the tile's main count stays cumulative. **Graph** shows all tiles by default. Use the **Tiles** dropdown and date range to choose what to compare. The legend labels each tile's solid tally line and matching dotted goal line. In the tile editor, search for an animal by name or select **No animal**.

To move entries, select one or more entries and a destination date, then save the changes. Entry times are preserved; their daily summary note moves with them and is appended to any existing destination note.

The daily challenge is available at `/daily/` relative to the deployed app URL. Its four rounds are generated deterministically from the player's local calendar date. Your first completed game of the day earns 10–100 Garden coins based on your score. Replays are practice.

## Garden

Open **Garden** and choose one of three randomly offered, labeled eggs. Every species has its own egg design. Select **Rub** in the bottom action bar, then hold and move your finger or pointer over the egg for five seconds to hatch it. Rub your animal to see it bounce and show hearts. Select **Tallies** to return to the main page.

With no tool selected, drag the Garden left or right to explore the meadow, fountain, pond, park bench, forest, the lake, and the skate park past the lake at the far right. You can also use the arrow keys while the landscape is focused. Scroll the mouse wheel, or pinch with two fingers on a touch screen, to zoom in or out far enough to see the entire Garden at once. Animals roam the entire Garden, even when they're offscreen. They hop onto the fountain, swim in the pond and lake, and climb onto benches to sit down. Animals wander over to the skate park to ride its half-pipe on their own skateboards, pumping back and forth, tilting with the ramp, and launching airs off the lips. The better an animal is at skateboarding, the more often it skates and the higher it flies; the best spin around and kickflip their boards. Birds, owls, bats, butterflies, bees, parrots, ladybugs, dragons, griffins, and phoenixes take off and fly high over the Garden. Now and then an animal walks over to a neighbor and climbs onto its back. The one underneath walks around carrying it, and stacks can grow up to three animals high. They climb back down from the top, and a stack falls apart if one of its animals goes to sleep, heads for food, or gets picked up.

Animals grow from baby to juvenile to adult on species-specific schedules measured from hatching, even when the app is closed. Garden pets are separate from tile animals and unlocks. Guests save on their device; signed-in gardens sync alongside tallies. If two devices raise different animals before syncing, choose which garden to keep.

After your starter hatches, a wild juvenile waits outside the left gate each day, at the same size it will be once it walks in. The space outside the gate is wide enough for even the biggest visitor. Any animal can visit, from dogs to dragons, and a species already living in your Garden is a tenth as likely to visit as one you don't have yet. The visitor stays the same all day, even if you release an animal or an egg hatches. Select **Let in** to adopt it alongside your other animals. Each visitor can be adopted once, and adopted animals grow to adulthood in the Garden.

Name your hatchling after its egg hatches. Wild visitors arrive with generated names that don't repeat within your Garden. Hover over an animal, focus it with the keyboard, or tap it to see its name.
Each animal also has a saved gender, shown beside its name when you inspect it.

Garden animals alternate between strolling, looking around, sitting, running, and jumping, at a relaxed pace. Sleeping animals lie on the grass with their eyes closed, using the same shapes as their walking sprites. When two animals meet, they can stop and trade species-specific sounds in speech bubbles.

Mouse and Caterpillar are separate choices for tallies and Garden starter eggs. Existing Mouse Pat selections appear as Mouse without losing their tally data or Garden progress. Fox, Frog, Penguin, Owl, Bat, Butterfly, Bee, Turtle, Octopus, Crab, Elephant, Giraffe, Lion, Bear, Pig, Cow, Sloth, Hedgehog, Raccoon, Phoenix, Axolotl, Tardigrade, Kangaroo, Koala, Panda, Zebra, Hippo, Monkey, Duck, Flamingo, Parrot, Peacock, Seal, Dolphin, Jellyfish, Ladybug, Spider, Sheep, Llama, Tiger, Wolf, and Narwhal are also available for tallies and Garden eggs, but they don't appear in the daily counting game.

A Garden with an adult male and female has a chance to lay an egg while open. Hearts appear when it is laid. Select the egg to see its warmness and lay time. It hatches after 24 hours even if you leave the Garden. Select **Rub** and move over the egg to warm it for an hour; keeping it warm speeds up incubation by 12.5%. The hatchling takes its species and base affinities from one parent and its colors from the other, whose affinities may also boost one starting stat.

The Garden follows your device's local time: dawn at 6 a.m., dusk at 5 p.m., and night from 6 p.m. to 6 a.m. Diurnal animals sleep at night and nocturnal animals sleep during the day. Sleeping animals stay in place and ignore food until they wake; rubbing one briefly wakes it.

Select **Feed**, the second hotbar action, then click or tap above the grass inside the garden to drop a food bag. Only animals whose hunger meter reads below 100% will chase food, and only one can eat each bag. Drop as many as you like; uneaten bags disappear eight seconds after being dropped.

With no tool selected, select an animal to see its name, species, sleep schedule, gender, age, growth stage (baby, juvenile, or adult), happiness, and hunger in the top-right stats card. The card also has a **Release** button that, after you confirm, sends the animal back into the wild for good. Your last remaining animal can't be released, and a release made on one device stays released when your devices sync. Rubbing refills happiness, and eating a bag refills the hunger meter (how well fed the animal is). From full, happiness takes 14 real days to empty and hunger takes 7, even while the Garden is closed.

The card also shows power, resilience, stamina, senses, intellect, charm, skateboarding, and three kinds of speed: land, sea, and vertical (flying or climbing). Each ability has a current value and a permanent affinity from 1 to 100. For most species, no base affinity exceeds 90; a few signature abilities reach 95. An individual animal can only reach 100 with an affinity perk. Skateboarding depends on the species: monkeys, raccoons, and squirrels shred, while whales, anglerfish, and snails barely stay on the board. Animals from before skateboarding get their species skill automatically. Higher affinity earns more XP. Every 100 XP permanently adds one point to that ability.

### Shop and daily competitions

The top-right corner of the Garden shows your coin balance with **Shop** and **Compete** buttons. On narrow phones the two buttons show only their icons. Selecting the balance also opens the shop.

The shop fills the screen like a little store. Treats sit in glass jars on the top shelf, decorations on the middle shelf, and today's furniture on the bottom shelf, each with a price tag on the shelf edge. Select anything to see it on the counter at the bottom, where a raccoon shopkeeper stands, then buy it there. Decorations and furniture you already own are tagged **Sold**. Select **Garden** or press Escape to go back.

In the shop you buy treats or permanent decorations without choosing an animal. Each treat type gets its own slot in the bottom action bar with a badge for how many you own. Select a treat slot, then click or tap an animal to give it the treat; you can still drag to scroll while one is selected. A treat adds five points to its listed stats for 30 real minutes, including during competitions, and the same treat cannot stack on one animal. The bench and rose arch appear in the meadow, and the tree house appears in the forest. Animals walk through the arch, and they climb onto the bench and up into the tree house to sit.

The shop also sells 15 one-of-a-kind pieces of furniture, three at a time. Each day offers three different pieces, picked from the date so every device shows the same ones. Each piece has its own spot, from the gnome by the gate to the sun lounger on the lakeshore. Animals climb onto most pieces to sit, from the toadstool to the hammock, and walk past the gnome, lamp post, and fire pit. The lamp post and fire pit glow from dusk until dawn.

The Garden also dresses up for holidays, using your device's local date. Each season strings lights from tree to tree through the forest, adds falling weather, and sets out a free centerpiece at the edge of the forest between the swing and the hammock, and the shop gains a **specials** shelf at the top with two or three pieces that only that season sells:

| Holiday | Dates | Scenery | Shop specials |
| --- | --- | --- | --- |
| Christmas | Dec 1–30 | Snow-covered ground and trees, falling snow, a decorated Christmas tree with presents | Inflatable reindeer, giant candy cane, snowman |
| New Year's | Dec 31 – Jan 2 | Fireworks, confetti, a Happy New Year banner, an enormous Times Square-style ball that drops at midnight Eastern time | Giant clock, party balloons |
| Valentine's Day | Feb 7–15 | Rising hearts, a rose heart topiary | Giant teddy bear, heart balloons |
| St. Patrick's Day | Mar 10–17 | Falling shamrocks, a rainbow, greener grass | Pot of gold, giant clover |
| Easter | The week before Easter Sunday to the day after | Falling petals, pastel eggs hidden in the grass | Easter basket, egg tree |
| Fourth of July | Jun 29 – Jul 5 | Fireworks, small flags in the grass | Flagpole, barbecue grill |
| Halloween | Oct 15 – Nov 1 | Bats, a purple sky and orange moon, glowing jack-o'-lanterns | Witch's cauldron, inflatable ghost |
| Thanksgiving | The week before the fourth Thursday of November to the Sunday after | Falling leaves, autumn trees, a scarecrow | Giant turkey, cornucopia |

On New Year's Eve an enormous crystal ball tops a lattice tower in the middle of the Garden, behind the park bench, with the coming year in dark numerals beneath it. It slides down over the last minute before midnight Eastern Standard Time (wherever you are), counting down the final ten seconds on its face, and the numerals light up when it lands. It stays down until the season ends.

Holiday pieces are bought once like other decorations and stand behind any furniture they share a spot with. They are only out during their own season and are packed away the rest of the year, then come back the next time it rolls around. In debug mode (press the secret n key) a **Holiday** menu under the action bar lets you preview any holiday, or none, along with its shop shelf.

Each day also has its own weather, picked from the local date so every device sees the same sky: sunny, rainy, stormy, snowy, or windy. Sunny days have a glowing sun with turning rays. Rainy days bring gray clouds, slanting rain, and ripples on the ground. Stormy days are darker, with heavier rain and the odd flash of lightning. Snowy days cover the ground and treetops in white. Windy days send leaves and gusts across the Garden and make the trees sway. The odds follow the season, and snow only falls from November to March. Christmas snow gives way when the day brings its own rain or snow. In debug mode a **Weather** menu next to the Holiday menu lets you preview any weather.

Select **Compete** to open the day's arena full screen, with a different backdrop for each sport: a field with hurdles and bees for Racing, an underwater cave for Swimming, a snowy mountain for Climbing, a crowded boxing ring for Fighting, and a city skate park for Skateboarding. Pick a resident from the strip along the bottom to see it standing in front of the arena with its three stats for that sport, its tier, and the tier it will unlock with a win. Then select **Enter** to watch four animals compete on a full-screen view of their own. In debug mode (press the secret n key) five sport buttons also appear, and the backdrop follows whichever sport you choose. Racing runs down four lanes of a field where animals jump hurdles, logs, rocks, and thorn bushes, slide under low beams, and get slowed down by bees and collisions. Swimming and Climbing have no lanes: all four animals share one underwater cave or one mountain face, and each hazard (fish, sharks, whirlpools, rockslides, snowfalls, and snowdrifts) appears once. Animals swim and climb sideways to steer round them, and the ones that run into a hazard are slowed down. Fighting happens in a boxing ring: all four animals are in the ring at once and trade jabs, slams, and haymakers until three have been knocked out over the ropes and one is left standing. Skateboarding is a jam in a half-pipe: the animals take turns dropping in and landing two airs each, with tricks from ollies and grabs up to backflips, 540s, and McTwists, and the judges post a score after every run. Better skaters fly higher and pull harder tricks, while the weakest may bail and slam into the ramp. Select **Skip** to jump to the result. When the contest ends, a podium screen shows the top three animals standing on first, second, and third place blocks in front of that sport's arena (a field, the cave, the mountain, the ring, or the skate park), with confetti falling. Under the podium are your own place and coins, the fourth-place animal, and the XP you earned. **Back to the garden** returns you to the Garden. Selecting **Compete** again later the same day shows the same podium. One random sport is available each local calendar day, always different from yesterday. The entire Garden gets one entry. The result is saved at entry, so leaving early or refreshing shows the same result. Every place pays coins and awards XP for three sport-specific abilities; Skateboarding trains skateboarding, senses, and charm. Every win adds a trophy to a pyramid behind the pond. The pyramid grows as you win more, with the highest tiers on top. Winning also advances just that animal in that sport through Bronze, Silver, Gold, Platinum, and Diamond, with tougher rivals at each tier.

Coins, purchases, boosts and competition results save on the guest device or sync with the signed-in account. If two offline devices play the same day, the first counting reward and first competition entry count. Purchases are applied in time order up to the available balance.

## Accounts and sync

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard). In SQL Editor, run `supabase/migrations/20261120100000_account_tallies.sql`. It creates the account data table with row-level security so each account can access only its own data.
2. Under Authentication, enable email and password sign-in. Set the Site URL to `https://bananatally.me/` and add your local development URL, such as `http://localhost:5173/**`, to the allowed redirect URLs. Configure a custom SMTP provider for production email delivery.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the project's Connect dialog. Use the publishable key, never the secret or service-role key. For native builds, set `VITE_AUTH_REDIRECT_URL` to the public web app URL; users confirm their email in a browser and then return to the app to sign in.
4. In GitHub repository Settings → Secrets and variables → Actions → Variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The Pages workflow includes these public values in the web build. Rebuild native apps with the same environment values.
5. After signing in and syncing once, run `supabase/tests/account_tallies_rls.sql` in SQL Editor to check the access rules.

Guest data is copied into an account when signing in, without deleting the local copy. Edits made offline remain on the device until they can sync. If the same tally changes in two places, choose which version of that tally, including its history and notes, to keep. Snapshots and daily challenge results remain device-local. Browser account data is stored locally for offline use, so sign out and use a trusted device. Safe multi-tab syncing requires the Web Locks API; browsers without it cannot use account sync.
