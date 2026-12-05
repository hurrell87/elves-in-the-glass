# 🎄 Elves in the Glass

A holiday surprise for your Home Assistant dashboard screen. When someone walks by, three elves pop up "inside" the screen, blow on the glass until it fogs up, press their hands against it, and one of them finger-writes a **live countdown to Christmas morning** that ticks down while you watch. You can also have them write **your own message** for the day, like `Be good today, Ryleigh!`.

![Elves in the Glass preview](docs/preview.gif)

- Works on **any screen that shows a Home Assistant dashboard**: Fire tablets, iPads, Android tablets, wall panels (Shelly Wall Display, Fully Kiosk, etc.), a PC or TV browser.
- **Starts on motion** by default, and can use any motion sensor in your home. You can switch it to a button, a door sensor or anything else.
- A message box card lets anyone type the day's message. It switches back to the countdown at midnight.
- Fits portrait and landscape screens. Tap the screen to send the elves away early.
- Everything is drawn in code, so there are no images or videos to download. The elves are original characters.

> **No Home Assistant?** Open `demo/index.html` (or the GitHub Pages link, if the repo owner turned it on) on any device. Tap to play, or add `?every=30` to the address to play every 30 minutes.

---

## 1. Install the file

### Option A: HACS (easiest)
1. In Home Assistant, open **HACS** → the **⋮** menu (top right) → **Custom repositories**.
2. Paste this repository's address, choose type **Dashboard**, and click **Add**.
3. Search HACS for **Elves in the Glass**, click **Download**, then refresh your browser.

HACS adds the resource for you.

### Option B: Manual
1. Download `elves-in-the-glass.js` from this repository.
2. Copy it into your Home Assistant `config/www/` folder (create `www` if it doesn't exist). You can use the File Editor or Samba add-on.
3. Go to **Settings → Dashboards → ⋮ (top right) → Resources → Add resource**.
   - URL: `/local/elves-in-the-glass.js`
   - Type: **JavaScript module**
4. Refresh your browser (or restart the tablet's app).

> Don't see **Resources**? Turn on **Advanced mode** in your user profile first.

## 2. Create two helpers

Go to **Settings → Devices & services → Helpers → Create helper**:

| Helper type | Name | Becomes | What it does |
|---|---|---|---|
| **Text** | `Elf Message` | `input_text.elf_message` | Holds today's custom message. Set **Maximum length** to 100. |
| **Button** | `Elves Play` | `input_button.elves_play` | Pressing it starts the elves. Handy for automations, voice assistants and testing. |

Use those exact names so the entity IDs match.

## 3. Add the message box to a dashboard (optional)

Edit any dashboard → **Add card** → search **Elf Message**, or add a Manual card:

```yaml
type: custom:elf-message-card
```

Type a message → **Save for today**. **Preview** plays the elves right there. **Back to countdown** clears your message.
Use `|` to choose where the line breaks, like `Ryleigh|be good today!`.

## 4. Reset the message at midnight

Import the blueprint and create an automation from it (it only needs the Elf Message helper):

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fhurrell87%2Felves-in-the-glass%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Felves_midnight_reset.yaml)

Or copy `blueprints/automation/elves_midnight_reset.yaml` into `config/blueprints/automation/elves/`.

## 5. Test it

Open your dashboard with `?elves=1` on the end of the address, for example
`http://homeassistant.local:8123/lovelace/0?elves=1`. You can also press the **Elves Play** helper.

---

## What starts the elves

**By default: motion.** The elves look for a motion sensor in your home on their own:

1. A motion sensor that belongs to a screen: anything with *wall display, tablet, kiosk, panel, screen, dashboard, Fire HD* or *iPad* in its name or entity ID. Examples: the Shelly Wall Display's built-in sensor, Fully Kiosk Browser's camera motion sensor.
2. Otherwise, if you only have **one** motion sensor in your home, they use that one.

To see which sensor they picked, open the browser console on the dashboard and look for the `[elves]` line, or type `elfFog.triggers()`.

After a show ends, the elves wait **60 seconds** before motion can call them again. Motion during a show is ignored.

### Using a different motion sensor, or a button, door, etc.

**Way 1, blueprint (no code):** import the second blueprint, pick any sensors or buttons, and save.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fhurrell87%2Felves-in-the-glass%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Felves_play_on_trigger.yaml)

Motion, occupancy and door sensors start the show when they turn **on**. Buttons and event entities start it on every press.

**Way 2, settings on the resource address:** go to **Settings → Dashboards → Resources**, click the elves resource, and add settings to the end of the URL:

```
/local/elves-in-the-glass.js?trigger=binary_sensor.hallway_motion
```

Separate several settings with `&`:

```
/local/elves-in-the-glass.js?trigger=event.wall_button_1&paths=/wall-dashboard&cooldown=120
```

> HACS users: your resource URL already has `?hacstag=...` on the end. Add yours with `&`, like `...?hacstag=123&trigger=binary_sensor.hallway_motion`. If a HACS update ever removes them, add them again.

| Setting | Default | What it does |
|---|---|---|
| `trigger` | `motion` | What starts the show. `motion` = pick a sensor automatically. Or list entity IDs separated by commas: motion/occupancy/door sensors, `event.` entities (wall buttons, Zigbee remotes), `input_button.`, `button.`. Use `none` to start them only with the Elves Play helper. |
| `paths` | *(every dashboard)* | Only play on these dashboards, e.g. `/wall-dashboard`. **Recommended**, so phones that happen to have Home Assistant open don't play the show too. Separate several with commas. |
| `cooldown` | `60` | Seconds to wait after a show ends before motion can start another. |
| `message` | `input_text.elf_message` | A different Text helper for the message. |
| `button` | `input_button.elves_play` | A different Button helper that always starts the show. |
| `christmas_hour` | `0` | The hour on Dec 25 the countdown runs to (0 = midnight, 7 = 7 AM). |
| `reload` | *(off)* | Refresh the dashboard page once a night, e.g. `03:30`. Helps slow wall tablets that build up memory. |

The message card accepts its own `entity:` option too:

```yaml
type: custom:elf-message-card
entity: input_text.kids_message
```

### Start the elves from any automation or voice assistant

Call the button helper:

```yaml
action: input_button.press
target:
  entity_id: input_button.elves_play
```

Set the message from an automation:

```yaml
action: input_text.set_value
target:
  entity_id: input_text.elf_message
data:
  value: "Happy birthday|Jacob!"
```

---

## Good to know

- **Countdown dates:** the elves always count down to the next Christmas morning, and on Dec 25 they write *Merry Christmas!*. To only allow the motion trigger in the holiday season, use the blueprint with **Only Nov 25 – Dec 25** turned on and set `trigger=none`.
- **Handwriting font:** the letters use the free *Gloria Hallelujah* font from Google Fonts. Without internet access, the screen uses a built-in fallback font.
- **Screens that turn off:** if your screen is fully off (not just dimmed), the show may play before the screen wakes. The elves wait about 1 second after a trigger. Screens that wake on their own motion sensor usually catch it.
- **Slow tablets:** the animation is lightweight but runs at full screen. On very old tablets it may look choppy. The `reload=03:30` setting helps tablets that run all day.

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing happens with `?elves=1` | Check the resource is added as **JavaScript module**, then fully refresh (on tablets, restart the app or clear its cache). |
| Motion doesn't start it | Open the browser console and look for the `[elves]` line. If no sensor was picked, set `trigger=` or use the blueprint. |
| It plays on my phone too | Add `paths=/your-wall-dashboard` to the resource URL. |
| Message box says the helper is missing | Create the **Text** helper named exactly `Elf Message`. |

## License

MIT. Share it, change it, make it yours. If you make something fun with it, open an issue or pull request!
